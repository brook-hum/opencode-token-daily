# -*- coding: utf-8 -*-
"""
OpenCode Token Daily  v1.0.1-20270101
-------------------------------------
A fully local statistics dashboard for OpenCode token usage.
Reads OpenCode's local SQLite database read-only, computes everything on
this machine, and serves a small web UI on 127.0.0.1 only. No cloud, no
external Python packages required.
"""

import base64
import datetime
import getpass
import hashlib
import json
import mimetypes
import os
import re
import secrets
import shutil
import sqlite3
import sys
import threading
import time
import urllib.request
import webbrowser
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlparse

APP_DIR = os.path.dirname(os.path.abspath(__file__))


def resource_dir():
    """web/ lives next to the script in dev, inside the bundle when frozen."""
    if getattr(sys, "frozen", False):
        return os.path.join(sys._MEIPASS, "web")
    return os.path.join(APP_DIR, "web")


WEB_DIR = resource_dir()
DATA_DIR = os.path.join(os.path.expanduser("~"), ".opencode-token-daily")
DB_PATH = os.path.join(os.path.expanduser("~"), ".local", "share", "opencode", "opencode.db")
VERSION = "v1.0.1-20270101"

# Edition: lite | standard | ultra. Build-time value comes from edition.py
# (rewritten by build.ps1); OCTD_EDITION env var overrides for development.
try:
    from edition import EDITION as _BUILD_EDITION
except Exception:
    _BUILD_EDITION = "standard"
EDITION = (os.environ.get("OCTD_EDITION") or _BUILD_EDITION).strip().lower()
if EDITION not in ("lite", "standard", "ultra"):
    EDITION = "standard"
CACHE_TTL = 15  # seconds

os.makedirs(DATA_DIR, exist_ok=True)

TOKEN_FILE = os.path.join(DATA_DIR, "token")


def load_or_create_token():
    """Per-machine bearer token. Injected into the served HTML so only a
    same-origin page that came from this local server can call the API."""
    try:
        with open(TOKEN_FILE, "r", encoding="ascii") as f:
            token = f.read().strip()
        if token:
            return token
    except Exception:
        pass
    token = secrets.token_urlsafe(32)
    with open(TOKEN_FILE, "w", encoding="ascii") as f:
        f.write(token)
    try:
        os.chmod(TOKEN_FILE, 0o600)
    except Exception:
        pass
    return token


AUTH_TOKEN = load_or_create_token()

_cache = {"at": 0.0, "data": None}
_last_forced = 0.0


# --------------------------------------------------------------------------- #
#  Data access                                                                 #
# --------------------------------------------------------------------------- #
def open_db():
    uri = "file:" + DB_PATH.replace("\\", "/") + "?mode=ro"
    con = sqlite3.connect(uri, uri=True, timeout=10)
    con.row_factory = sqlite3.Row
    return con


def parse_tokens(obj):
    """Return (input, output, reasoning, cache_read, cache_write) from a
    message `tokens` object. Handles both V2 and V1 shapes."""
    t = obj.get("tokens") or {}
    if not isinstance(t, dict):
        return 0, 0, 0, 0, 0
    cache = t.get("cache") or {}
    if isinstance(cache, dict):
        cr = cache.get("read", 0) or 0
        cw = cache.get("write", 0) or 0
    else:
        cr = cw = 0
    return (
        int(t.get("input", 0) or 0),
        int(t.get("output", 0) or 0),
        int(t.get("reasoning", 0) or 0),
        int(cr),
        int(cw),
    )


def model_identity(obj, v1=False):
    """Return (provider, model id, variant) from a message object."""
    if v1:
        provider = obj.get("providerID") or "unknown"
        model = obj.get("modelID") or obj.get("model") or "unknown"
        variant = obj.get("variant") or ""
    else:
        m = obj.get("model") or {}
        if not isinstance(m, dict):
            m = {}
        provider = m.get("providerID") or "unknown"
        model = m.get("id") or "unknown"
        variant = m.get("variant") or ""
    if not isinstance(model, str):
        model = str(model)
    return provider, model, variant


def empty_bucket():
    return {
        "tokens": 0,
        "input": 0,
        "output": 0,
        "reasoning": 0,
        "cacheRead": 0,
        "cacheWrite": 0,
        "cost": 0.0,
        "messages": 0,
    }


def add_bucket(bucket, parts, cost):
    inp, out, rea, cr, cw = parts
    bucket["input"] += inp
    bucket["output"] += out
    bucket["reasoning"] += rea
    bucket["cacheRead"] += cr
    bucket["cacheWrite"] += cw
    bucket["tokens"] += inp + out + rea + cr + cw
    bucket["cost"] += float(cost or 0)
    bucket["messages"] += 1


def project_display_name(project_id, worktree, name):
    if name:
        return name
    wt = (worktree or "").replace("\\", "/").rstrip("/")
    if wt in ("", "/"):
        return "全局"
    return wt.split("/")[-1] or wt


def compute_stats():
    now_ms = int(time.time() * 1000)
    con = open_db()

    # session id -> (project id, created)
    sess_proj = {}
    v2_ids = set()
    for row in con.execute("SELECT id, project_id, time_created FROM session_v2"):
        sess_proj[row["id"]] = (row["project_id"], row["time_created"])
        v2_ids.add(row["id"])
    # V1-only sessions (not migrated into session_v2)
    for row in con.execute("SELECT id, project_id, time_created FROM session"):
        if row["id"] not in v2_ids:
            sess_proj[row["id"]] = (row["project_id"], row["time_created"])

    # project id -> display info
    projects = {}
    for row in con.execute("SELECT id, worktree, name FROM project"):
        projects[row["id"]] = {
            "id": row["id"],
            "name": project_display_name(row["id"], row["worktree"], row["name"]),
            "path": row["worktree"] or "",
        }

    # Collect per-message token events. Prefer V2 session_message; use V1
    # `message` table only for sessions that were never migrated, to avoid
    # double counting.
    events = []
    for sid, data in con.execute(
        "SELECT session_id, data FROM session_message WHERE type = 'assistant'"
    ):
        try:
            obj = json.loads(data)
        except Exception:
            continue
        tm = (obj.get("time") or {}).get("created") or 0
        if not tm:
            continue
        events.append((tm, sid, parse_tokens(obj), obj.get("cost", 0), model_identity(obj)))

    for sid, data in con.execute("SELECT session_id, data FROM message"):
        if sid in v2_ids:
            continue
        try:
            obj = json.loads(data)
        except Exception:
            continue
        if obj.get("role") != "assistant" or "tokens" not in obj:
            continue
        tm = (obj.get("time") or {}).get("created") or 0
        if not tm:
            continue
        events.append((tm, sid, parse_tokens(obj), obj.get("cost", 0), model_identity(obj, v1=True)))

    con.close()
    events.sort(key=lambda e: e[0])

    total = empty_bucket()
    daily = {}
    proj_agg = {}
    ranges = {"24h": empty_bucket(), "7d": empty_bucket(), "30d": empty_bucket(), "1y": empty_bucket()}
    cutoffs = {
        "24h": now_ms - 24 * 3600 * 1000,
        "7d": now_ms - 7 * 24 * 3600 * 1000,
        "30d": now_ms - 30 * 24 * 3600 * 1000,
        "1y": now_ms - 365 * 24 * 3600 * 1000,
    }

    # Per-model aggregates for four windows used by the ranking table.
    model_windows = ("30d", "180d", "1y", "all")
    model_cutoffs = {
        "30d": now_ms - 30 * 24 * 3600 * 1000,
        "180d": now_ms - 180 * 24 * 3600 * 1000,
        "1y": now_ms - 365 * 24 * 3600 * 1000,
    }
    model_agg = {key: {} for key in model_windows}

    for tm, sid, parts, cost, model in events:
        add_bucket(total, parts, cost)
        for key, cutoff in cutoffs.items():
            if tm >= cutoff:
                add_bucket(ranges[key], parts, cost)
        for key in model_windows:
            if key == "all" or tm >= model_cutoffs[key]:
                bucket = model_agg[key].setdefault(model, empty_bucket())
                add_bucket(bucket, parts, cost)
        day = datetime.datetime.fromtimestamp(tm / 1000).strftime("%Y-%m-%d")
        d = daily.setdefault(day, empty_bucket())
        add_bucket(d, parts, cost)
        pid = sess_proj.get(sid, ("unknown", 0))[0]
        p = proj_agg.setdefault(pid, empty_bucket())
        p["name"] = projects.get(pid, {}).get("name", "未知项目")
        p["path"] = projects.get(pid, {}).get("path", "")
        add_bucket(p, parts, cost)

    project_list = []
    for pid, p in sorted(proj_agg.items(), key=lambda kv: kv[1]["tokens"], reverse=True):
        project_list.append({
            "id": pid,
            "name": p["name"],
            "path": p["path"],
            "tokens": p["tokens"],
            "input": p["input"],
            "output": p["output"],
            "reasoning": p["reasoning"],
            "cacheRead": p["cacheRead"],
            "cacheWrite": p["cacheWrite"],
            "cost": round(p["cost"], 6),
            "messages": p["messages"],
        })

    model_lists = {}
    for key in model_windows:
        rows = []
        for (provider, model, variant), b in sorted(
            model_agg[key].items(), key=lambda kv: kv[1]["tokens"], reverse=True
        ):
            rows.append({
                "provider": provider,
                "model": model,
                "variant": variant,
                "tokens": b["tokens"],
                "input": b["input"],
                "output": b["output"],
                "reasoning": b["reasoning"],
                "cacheRead": b["cacheRead"],
                "cacheWrite": b["cacheWrite"],
                "cost": round(b["cost"], 6),
                "messages": b["messages"],
            })
        model_lists[key] = rows

    first_use = events[0][0] if events else 0

    return {
        "generatedAt": now_ms,
        "version": VERSION,
        "firstUse": first_use,
        "total": total,
        "ranges": ranges,
        "projects": project_list,
        "models": model_lists,
        "daily": daily,
        "sessionCount": len(sess_proj),
        "messageCount": len(events),
        "activeDays": len(daily),
        "dbPath": DB_PATH,
    }


def get_stats(force=False):
    global _last_forced
    now = time.time()
    if force:
        # A forced recompute scans the whole local database; throttle it so a
        # local caller cannot spin the CPU by hammering ?refresh=1.
        if now - _last_forced < 2 and _cache["data"] is not None:
            return _cache["data"]
        _last_forced = now
    if force or _cache["data"] is None or now - _cache["at"] > CACHE_TTL:
        try:
            _cache["data"] = compute_stats()
            _cache["at"] = now
        except Exception as exc:
            if _cache["data"] is not None:
                return _cache["data"]
            return {"error": str(exc), "version": VERSION}
    return _cache["data"]


# --------------------------------------------------------------------------- #
#  Local profile (username + avatar)                                           #
# --------------------------------------------------------------------------- #
def profile_file():
    return os.path.join(DATA_DIR, "profile.json")


def load_profile():
    profile = {"username": getpass.getuser() or "OpenCode 用户", "avatarFile": ""}
    try:
        with open(profile_file(), "r", encoding="utf-8") as f:
            saved = json.load(f)
        if isinstance(saved, dict):
            if isinstance(saved.get("username"), str) and saved["username"].strip():
                profile["username"] = saved["username"].strip()
            if isinstance(saved.get("avatarFile"), str):
                profile["avatarFile"] = saved["avatarFile"]
    except Exception:
        pass
    return profile


def avatar_data_url(filename):
    if not filename:
        return ""
    path = os.path.join(DATA_DIR, filename)
    if not os.path.isfile(path):
        return ""
    ext = os.path.splitext(filename)[1].lower()
    mime = "image/png"
    if ext in (".jpg", ".jpeg"):
        mime = "image/jpeg"
    elif ext == ".gif":
        mime = "image/gif"
    elif ext == ".webp":
        mime = "image/webp"
    with open(path, "rb") as f:
        b64 = base64.b64encode(f.read()).decode("ascii")
    return "data:%s;base64,%s" % (mime, b64)


def save_profile(username, avatar_data_url_str):
    profile = load_profile()
    if username is not None:
        username = str(username).strip()[:32]
        if username:
            profile["username"] = username

    if avatar_data_url_str is not None:
        if avatar_data_url_str == "":
            # remove avatar
            old = profile.get("avatarFile")
            if old:
                try:
                    os.remove(os.path.join(DATA_DIR, old))
                except Exception:
                    pass
            profile["avatarFile"] = ""
        else:
            m = re.match(r"^data:image/(png|jpeg|jpg|gif|webp);base64,(.+)$", avatar_data_url_str, re.S)
            if not m:
                raise ValueError("Unsupported avatar format")
            subtype = m.group(1)
            raw = base64.b64decode(m.group(2))
            if len(raw) > 4 * 1024 * 1024:
                raise ValueError("Avatar too large (max 4MB)")
            ext = {"jpeg": "jpg"}.get(subtype, subtype)
            filename = "avatar." + ext
            with open(os.path.join(DATA_DIR, filename), "wb") as f:
                f.write(raw)
            old = profile.get("avatarFile")
            if old and old != filename:
                try:
                    os.remove(os.path.join(DATA_DIR, old))
                except Exception:
                    pass
            profile["avatarFile"] = filename

    with open(profile_file(), "w", encoding="utf-8") as f:
        json.dump(profile, f, ensure_ascii=False, indent=2)
    return profile


# --------------------------------------------------------------------------- #
#  Cloud OTD Lab (Ultra) — plugin list / install / enable / disable / uninstall #
# --------------------------------------------------------------------------- #
# Only this allowlisted repo may supply plugins (see LAB-DESIGN.md).
LAB_OWNER = "brook-hum"
LAB_REPO = "opencode-token-daily-lab"
LAB_RELEASES_API = "https://api.github.com/repos/%s/%s/releases" % (LAB_OWNER, LAB_REPO)
# Release tag convention: <plugin-id>-v<version>  (e.g. gitee-update-v0.1.0)
LAB_TAG_RE = re.compile(r"^(?P<id>[a-z][a-z0-9-]{1,32})-v(?P<ver>\d+(?:\.\d+)+.*)$")
LAB_ID_RE = re.compile(r"^[a-z][a-z0-9-]{1,32}$")
LAB_MAX_ASSET = 50 * 1024 * 1024  # 50 MB per plugin zip
LAB_CACHE_TTL = 600  # seconds; GitHub Releases are rate-limited when unauthenticated
LAB_DIR = os.path.join(DATA_DIR, "lab")
_lab_cache = {"at": 0.0, "data": None}


def lab_registry_file():
    return os.path.join(LAB_DIR, "registry.json")


def load_lab_registry():
    try:
        with open(lab_registry_file(), "r", encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def save_lab_registry(registry):
    os.makedirs(LAB_DIR, exist_ok=True)
    tmp = lab_registry_file() + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(registry, f, ensure_ascii=False, indent=2)
    os.replace(tmp, lab_registry_file())


def fetch_lab_releases(force=False):
    """Cached GitHub Releases list for the allowlisted lab repo (read-only)."""
    now = time.time()
    if (not force and _lab_cache["data"] is not None
            and now - _lab_cache["at"] < LAB_CACHE_TTL):
        return _lab_cache["data"]
    req = urllib.request.Request(
        LAB_RELEASES_API,
        headers={"User-Agent": "OpenCodeTokenDaily/" + VERSION,
                 "Accept": "application/vnd.github+json"},
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    if not isinstance(data, list):
        raise ValueError("unexpected lab releases payload")
    _lab_cache["at"] = now
    _lab_cache["data"] = data
    return data


def lab_release_view(rel, registry):
    tag = str(rel.get("tag_name") or "")
    m = LAB_TAG_RE.match(tag)
    plugin_id = m.group("id") if m else ""
    version = m.group("ver") if m else ""
    entry = registry.get(plugin_id) if plugin_id else None
    assets = [{
        "name": a.get("name") or "",
        "size": int(a.get("size") or 0),
        "url": a.get("browser_download_url") or "",
    } for a in (rel.get("assets") or [])
        if str(a.get("name") or "").lower().endswith(".zip")]
    return {
        "id": plugin_id,
        "version": version,
        "tag": tag,
        "name": str(rel.get("name") or tag),
        "description": str(rel.get("body") or ""),
        "prerelease": bool(rel.get("prerelease")),
        "publishedAt": str(rel.get("published_at") or ""),
        "assets": assets,
        "installed": bool(entry),
        "enabled": bool(entry and entry.get("enabled")),
        "localVersion": (entry or {}).get("version"),
        "installedAt": (entry or {}).get("installedAt"),
        "hasUpdate": bool(entry and version and entry.get("version") != version),
        "manifest": (entry or {}).get("manifest"),
    }


def lab_list():
    registry = load_lab_registry()
    installed = [{
        "id": pid,
        "version": (entry or {}).get("version"),
        "enabled": bool(entry and entry.get("enabled")),
        "installedAt": (entry or {}).get("installedAt"),
        "manifest": (entry or {}).get("manifest"),
    } for pid, entry in registry.items()]
    try:
        releases = fetch_lab_releases()
    except Exception as exc:
        # Still return installed plugins so local activation works offline.
        return {"ok": False, "error": str(exc), "releases": [], "installed": installed}
    seen = set()
    out = []
    for rel in releases:  # GitHub returns newest first; first entry per id wins
        view = lab_release_view(rel, registry)
        if not view["id"] or view["id"] in seen:
            continue
        seen.add(view["id"])
        out.append(view)
    return {"ok": True, "error": "", "releases": out, "installed": installed}


def lab_install(plugin_id, version):
    """Download a release zip, verify manifest, extract into LAB_DIR/<id>.

    The plugin lands in the registry as installed-but-disabled; enabling is a
    separate confirmed step in the UI (download = install, enable = confirm)."""
    if not LAB_ID_RE.match(plugin_id) or not version:
        raise ValueError("invalid plugin id/version")
    tag = "%s-v%s" % (plugin_id, version)
    rel = None
    for r in fetch_lab_releases(force=True):
        if str(r.get("tag_name") or "") == tag:
            rel = r
            break
    if rel is None:
        raise ValueError("release not found: " + tag)
    assets = [a for a in (rel.get("assets") or [])
              if str(a.get("name") or "").lower().endswith(".zip")]
    if not assets:
        raise ValueError("release has no .zip asset")
    url = assets[0].get("browser_download_url") or ""
    if not url:
        raise ValueError("asset has no download url")

    os.makedirs(LAB_DIR, exist_ok=True)
    tmp_dir = os.path.join(LAB_DIR, ".tmp-" + secrets.token_hex(6))
    os.makedirs(tmp_dir, exist_ok=True)
    try:
        # ---- download (size-capped, streamed) ----
        zip_path = os.path.join(tmp_dir, "asset.zip")
        req = urllib.request.Request(
            url, headers={"User-Agent": "OpenCodeTokenDaily/" + VERSION})
        sha = hashlib.sha256()
        total = 0
        with urllib.request.urlopen(req, timeout=30) as resp, open(zip_path, "wb") as f:
            while True:
                chunk = resp.read(64 * 1024)
                if not chunk:
                    break
                total += len(chunk)
                if total > LAB_MAX_ASSET:
                    raise ValueError("asset too large (max 50MB)")
                sha.update(chunk)
                f.write(chunk)

        # ---- extract with zip-slip guard ----
        extract_dir = os.path.join(tmp_dir, "x")
        os.makedirs(extract_dir, exist_ok=True)
        with zipfile.ZipFile(zip_path) as zf:
            for member in zf.infolist():
                name = (member.filename or "").replace("\\", "/")
                if not name or name.startswith("/") or ".." in name.split("/"):
                    raise ValueError("unsafe path in zip: " + name)
                target = os.path.normpath(os.path.join(extract_dir, name))
                try:
                    inside = os.path.commonpath(
                        [os.path.normcase(extract_dir), os.path.normcase(target)]
                    ) == os.path.normcase(extract_dir)
                except ValueError:
                    inside = False
                if not inside:
                    raise ValueError("unsafe path in zip: " + name)
            zf.extractall(extract_dir)

        # ---- validate manifest ----
        with open(os.path.join(extract_dir, "manifest.json"), "r", encoding="utf-8") as f:
            manifest = json.load(f)
        if str(manifest.get("id") or "") != plugin_id:
            raise ValueError("manifest id mismatch")
        if str(manifest.get("version") or "") != version:
            raise ValueError("manifest version mismatch")
        if str(manifest.get("type") or "") not in ("frontend", "both"):
            raise ValueError("backend plugins are not supported in this build")
        entry_js = str((manifest.get("entry") or {}).get("js") or "")
        if not entry_js or not os.path.isfile(os.path.join(extract_dir, entry_js)):
            raise ValueError("entry js missing")

        # ---- publish into place (atomic-ish replace) ----
        dest = os.path.normpath(os.path.join(LAB_DIR, plugin_id))
        if os.path.isdir(dest):
            shutil.rmtree(dest, ignore_errors=True)
        shutil.move(extract_dir, dest)

        # per-file hashes: re-verified every time the plugin is enabled
        file_hashes = {}
        for root, _dirs, files in os.walk(dest):
            for fn in files:
                fp = os.path.join(root, fn)
                rel = os.path.relpath(fp, dest).replace("\\", "/")
                fh = hashlib.sha256()
                with open(fp, "rb") as f:
                    for chunk in iter(lambda: f.read(65536), b""):
                        fh.update(chunk)
                file_hashes[rel] = fh.hexdigest()

        registry = load_lab_registry()
        prev = registry.get(plugin_id) or {}
        registry[plugin_id] = {
            "version": version,
            "sha256": sha.hexdigest(),
            "fileHashes": file_hashes,
            "enabled": bool(prev.get("enabled")),  # re-install keeps state
            "installedAt": int(time.time()),
            "tag": tag,
            "assetName": assets[0].get("name") or "",
            "sourceUrl": url,
            "manifest": manifest,
        }
        save_lab_registry(registry)
        return registry[plugin_id]
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def lab_verify_files(plugin_id, entry):
    """Re-hash installed files against the values recorded at install time.
    Guards against on-disk tampering between install and enable."""
    expected = entry.get("fileHashes") or {}
    if not expected:
        return  # legacy entry without per-file hashes: zip sha still recorded
    root = os.path.normpath(os.path.join(LAB_DIR, plugin_id))
    for rel, want in expected.items():
        path = os.path.normpath(os.path.join(root, rel.replace("/", os.sep)))
        try:
            inside = os.path.commonpath(
                [os.path.normcase(root), os.path.normcase(path)]
            ) == os.path.normcase(root)
        except ValueError:
            inside = False
        if not inside or not os.path.isfile(path):
            raise ValueError("integrity check failed (missing): " + rel)
        fh = hashlib.sha256()
        with open(path, "rb") as f:
            for chunk in iter(lambda: f.read(65536), b""):
                fh.update(chunk)
        if fh.hexdigest() != want:
            raise ValueError("integrity check failed (modified): " + rel)


def lab_set_enabled(plugin_id, enabled):
    registry = load_lab_registry()
    entry = registry.get(plugin_id)
    if not entry:
        raise ValueError("plugin not installed")
    if enabled:
        lab_verify_files(plugin_id, entry)
    entry["enabled"] = bool(enabled)
    registry[plugin_id] = entry
    save_lab_registry(registry)
    return entry


def lab_uninstall(plugin_id):
    registry = load_lab_registry()
    if plugin_id not in registry:
        raise ValueError("plugin not installed")
    del registry[plugin_id]
    save_lab_registry(registry)
    dest = os.path.normpath(os.path.join(LAB_DIR, plugin_id))
    try:
        inside = os.path.commonpath(
            [os.path.normcase(LAB_DIR), os.path.normcase(dest)]
        ) == os.path.normcase(LAB_DIR)
    except ValueError:
        inside = False
    if inside and os.path.isdir(dest):
        shutil.rmtree(dest, ignore_errors=True)


# --------------------------------------------------------------------------- #
#  HTTP handler                                                                #
# --------------------------------------------------------------------------- #
class Handler(BaseHTTPRequestHandler):
    server_version = "OpenCodeTokenDaily/" + VERSION

    def log_message(self, fmt, *args):
        pass  # keep console clean

    def _send(self, status, body, content_type):
        connect_src = "connect-src 'self' https://api.github.com"
        if EDITION == "ultra":
            # Lab plugins: Gitee update source + model-price table refresh.
            connect_src += " https://gitee.com https://raw.githubusercontent.com"
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; " + connect_src + "; "
            "img-src 'self' data:; style-src 'self' 'unsafe-inline'; "
            "script-src 'self'; object-src 'none'; frame-ancestors 'none'",
        )
        self.end_headers()
        self.wfile.write(body)

    def _trusted_request(self):
        """Only allow requests whose Host/Origin point at this machine."""
        host = (self.headers.get("Host") or "").lower()
        host_only = host.rsplit(":", 1)[0].strip("[]") if ":" in host else host
        if host_only not in ("127.0.0.1", "localhost", "::1"):
            return False
        origin = self.headers.get("Origin")
        if origin:
            origin_host = (urlparse(origin).hostname or "").lower()
            if origin_host not in ("127.0.0.1", "localhost", "::1"):
                return False
        return True

    def _authorized(self):
        if self.headers.get("X-OCTD-Token", "") != AUTH_TOKEN:
            self._json({"error": "unauthorized"}, 401)
            return False
        return True

    def _json(self, obj, status=200):
        self._send(status, json.dumps(obj, ensure_ascii=False).encode("utf-8"),
                   "application/json; charset=utf-8")

    def _serve_file(self, rel):
        rel = unquote(rel).lstrip("/")
        if rel in ("", "index.html"):
            rel = "index.html"
        path = os.path.normpath(os.path.join(WEB_DIR, rel))
        try:
            inside = os.path.commonpath([WEB_DIR, path]) == WEB_DIR
        except ValueError:
            inside = False
        if not inside:
            self._json({"error": "forbidden"}, 403)
            return
        if not os.path.isfile(path):
            self._json({"error": "not found"}, 404)
            return
        with open(path, "rb") as f:
            body = f.read()
        if rel == "index.html":
            # Inject this machine's one-time token into the page. Only a page
            # actually served by this local process can then call the API.
            body = body.replace(b"__OCTD_TOKEN__", AUTH_TOKEN.encode("ascii"))
        ctype = mimetypes.guess_type(path)[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype += "; charset=utf-8"
        self._send(200, body, ctype)

    def _serve_lab_file(self, rel):
        """Serve installed plugin files: /lab/<id>/<file...> (same-origin only).

        Token auth is not possible for <script>/<link> tags, so this relies on
        the Host/Origin check plus the registry: only installed plugins exist."""
        rel = unquote(rel).replace("\\", "/")
        plugin_id = rel.split("/", 1)[0] if "/" in rel else ""
        if not LAB_ID_RE.match(plugin_id) or plugin_id not in load_lab_registry():
            self._json({"error": "not found"}, 404)
            return
        file_rel = rel.split("/", 1)[1] if "/" in rel else ""
        root = os.path.normpath(os.path.join(LAB_DIR, plugin_id))
        path = os.path.normpath(os.path.join(root, file_rel))
        try:
            inside = (file_rel and os.path.commonpath(
                [os.path.normcase(root), os.path.normcase(path)]
            ) == os.path.normcase(root))
        except ValueError:
            inside = False
        if not inside or not os.path.isfile(path):
            self._json({"error": "not found"}, 404)
            return
        with open(path, "rb") as f:
            body = f.read()
        ctype = mimetypes.guess_type(path)[0] or "application/octet-stream"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype += "; charset=utf-8"
        self._send(200, body, ctype)

    def do_GET(self):
        if not self._trusted_request():
            self._json({"error": "forbidden"}, 403)
            return
        path = urlparse(self.path).path
        query = urlparse(self.path).query
        if path.startswith("/api/") and not self._authorized():
            return
        if path == "/api/stats":
            self._json(get_stats(force="refresh=1" in query))
        elif path == "/api/profile":
            p = load_profile()
            self._json({
                "username": p["username"],
                "avatar": avatar_data_url(p.get("avatarFile")),
                "version": VERSION,
                "edition": EDITION,
            })
        elif path == "/api/lab":
            self._json(lab_list())
        elif path.startswith("/lab/"):
            self._serve_lab_file(path[len("/lab/"):])
        else:
            self._serve_file(path)

    def do_POST(self):
        if not self._trusted_request():
            self._json({"error": "forbidden"}, 403)
            return
        if not self._authorized():
            return
        path = urlparse(self.path).path
        try:
            length = int(self.headers.get("Content-Length", 0))
        except ValueError:
            length = 0
        if length > 6 * 1024 * 1024:
            self._json({"error": "payload too large"}, 413)
            return
        payload = {}
        if length:
            try:
                payload = json.loads(self.rfile.read(length).decode("utf-8"))
            except Exception:
                self._json({"error": "bad json"}, 400)
                return

        if path in ("/api/profile", "/api/profile/"):
            try:
                p = save_profile(payload.get("username"), payload.get("avatar"))
                self._json({"ok": True, "username": p["username"],
                            "avatar": avatar_data_url(p.get("avatarFile"))})
            except Exception as exc:
                self._json({"ok": False, "error": str(exc)}, 400)
            return

        if path in ("/api/lab/install", "/api/lab/enable",
                    "/api/lab/disable", "/api/lab/uninstall"):
            plugin_id = str(payload.get("id") or "")
            if not LAB_ID_RE.match(plugin_id):
                self._json({"ok": False, "error": "invalid plugin id"}, 400)
                return
            try:
                if path == "/api/lab/install":
                    version = str(payload.get("version") or "")
                    if not version:
                        raise ValueError("missing version")
                    entry = lab_install(plugin_id, version)
                    self._json({"ok": True, "plugin": entry})
                elif path == "/api/lab/uninstall":
                    lab_uninstall(plugin_id)
                    self._json({"ok": True})
                else:
                    entry = lab_set_enabled(plugin_id, path.endswith("/enable"))
                    self._json({"ok": True, "plugin": entry})
            except Exception as exc:
                self._json({"ok": False, "error": str(exc)}, 400)
            return

        self._json({"error": "not found"}, 404)


def main():
    port = int(os.environ.get("OCTD_PORT", "8765"))
    server = None
    for candidate in range(port, port + 20):
        try:
            server = ThreadingHTTPServer(("127.0.0.1", candidate), Handler)
            port = candidate
            break
        except OSError:
            continue
    if server is None:
        print("无法启动：没有可用端口")
        return

    url = "http://127.0.0.1:%d" % port
    print("=" * 52)
    print("  OpenCode Token Daily  " + VERSION)
    print("  本地地址: " + url)
    print("  数据库:   " + DB_PATH)
    print("  按 Ctrl+C 退出")
    print("=" * 52)

    if "--no-browser" not in sys.argv:
        threading.Timer(0.9, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n已退出。")


if __name__ == "__main__":
    main()
