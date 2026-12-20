#!/usr/bin/env node
/* octd_check.js — cross-file consistency checks for OpenCode Token Daily.
   Run: node octd_check.js        (exit code 1 = any failure)
   Covers: version parity, de-beta hygiene, i18n key parity, edition gating,
   lab wiring, plugin manifest sanity. */

const fs = require("fs");
const path = require("path");

const root = __dirname;
let failures = 0;
let passes = 0;

const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const ok = (cond, msg) => {
  if (cond) { passes++; console.log("  ok  " + msg); }
  else { failures++; console.error("  FAIL " + msg); }
};

console.log("== version parity ==");
const serverPy = read("server.py");
const version = (serverPy.match(/^VERSION = "(.+?)"/m) || [])[1];
ok(!!version, "server.py VERSION = " + version);
const indexHtml = read("web/index.html");
ok(indexHtml.includes(`id="footerVersion">${version}<`), "index.html footerVersion matches VERSION");
ok(read("README.md").includes(version), "README mentions VERSION");
ok(serverPy.includes(`OpenCode Token Daily  ${version}`), "server.py header matches VERSION");

console.log("== de-beta hygiene (user-facing) ==");
ok(!indexHtml.includes("preview-chip"), "index.html has no PREVIEW chip");
ok(!read("web/style.css").includes("preview-chip"), "style.css has no preview-chip rules");
const appJs = read("web/app.js");
const betaStrings = [...appJs.matchAll(/"[^"\n]*Beta4[^"\n]*"/g)].map((m) => m[0]);
ok(betaStrings.length === 0, "app.js has no Beta4 string literals" +
  (betaStrings.length ? " — found: " + betaStrings.join(", ") : ""));
ok(!serverPy.includes("beta4"), "server.py has no beta4");

console.log("== i18n parity ==");
function extractLangBlocks(src) {
  const start = src.indexOf("const I18N = {");
  if (start < 0) return null;
  let i = src.indexOf("{", start);
  let depth = 0;
  let end = -1;
  for (let j = i; j < src.length; j++) {
    if (src[j] === "{") depth++;
    else if (src[j] === "}") { depth--; if (depth === 0) { end = j; break; } }
  }
  if (end < 0) return null;
  const body = src.slice(i + 1, end);
  const blocks = {};
  const langRe = /(?:^|\n)([ \t]*)"?((?:zh-CN)|(?:zh-HK)|en)"?:\s*\{/g;
  const marks = [];
  let m;
  while ((m = langRe.exec(body))) marks.push({ lang: m[2], at: m.index + m[0].length - 1 });
  for (let k = 0; k < marks.length; k++) {
    const from = marks[k].at;
    let d = 0;
    let stop = body.length;
    for (let j = from; j < body.length; j++) {
      if (body[j] === "{") d++;
      else if (body[j] === "}") { d--; if (d === 0) { stop = j; break; } }
    }
    const block = body.slice(from + 1, stop);
    // strip string literals first so "Save failed: " doesn't fake a key
    const stripped = block.replace(/"(?:[^"\\]|\\.)*"/g, '""');
    const keys = new Set();
    for (const km of stripped.matchAll(/([A-Za-z_$][\w$]*)\s*:\s*""/g)) keys.add(km[1]);
    blocks[marks[k].lang] = keys;
  }
  return blocks;
}
const i18n = extractLangBlocks(appJs);
ok(!!i18n && !!i18n["zh-CN"] && !!i18n["zh-HK"] && !!i18n["en"],
  "I18N has all three languages");
if (i18n) {
  const zh = i18n["zh-CN"] || new Set();
  const hk = i18n["zh-HK"] || new Set();
  const en = i18n["en"] || new Set();
  const diff = (a, b, la, lb) => {
    const onlyA = [...a].filter((k) => !b.has(k));
    const onlyB = [...b].filter((k) => !a.has(k));
    ok(onlyA.length === 0 && onlyB.length === 0,
      `${la} == ${lb} keys` + (onlyA.length || onlyB.length
        ? ` — only ${la}: [${onlyA}] only ${lb}: [${onlyB}]` : ""));
  };
  diff(zh, hk, "zh-CN", "zh-HK");
  diff(zh, en, "zh-CN", "en");
  console.log(`       (${zh.size} keys × 3 languages)`);
}

console.log("== edition gating ==");
const styleCss = read("web/style.css");
const pageKeysBlock = (appJs.match(/PAGE_KEYS\s*=\s*\{[\s\S]*?\n\};/) || [""])[0];
const pageKeys = new Set([...pageKeysBlock.matchAll(/([a-z]+)\s*:\s*\[/g)].map((m) => m[1]));
ok(/EDITION\s*=\s*"standard"/.test(read("edition.py")), "edition.py defaults to standard");
ok(appJs.includes("EDITION_PAGES") && appJs.includes("function allowedPage"),
  "app.js has EDITION_PAGES/allowedPage guard");
ok(pageKeys.has("lab"), "PAGE_KEYS includes lab");
ok(indexHtml.includes('data-page="lab"'), "index.html has lab nav button");
ok(styleCss.includes('[data-edition="lite"]'), "style.css gates lite edition");
ok(styleCss.includes(':not([data-edition="ultra"])'), "style.css hides lab from non-ultra");
ok(serverPy.includes('"edition": EDITION'), "/api/profile returns edition");
ok(serverPy.includes("https://gitee.com https://raw.githubusercontent.com"),
  "ultra CSP allows gitee + raw.githubusercontent");

console.log("== nav / PAGE_KEYS coverage ==");
const navPages = new Set([...indexHtml.matchAll(/data-page="([a-z]+)"/g)].map((m) => m[1]));
const sectionIds = new Set([...indexHtml.matchAll(/id="page-([a-z]+)"/g)].map((m) => m[1]));
for (const p of navPages) ok(pageKeys.has(p), `nav page "${p}" has PAGE_KEYS entry`);
for (const p of pageKeys) ok(sectionIds.has(p), `PAGE_KEYS "${p}" has #page-${p} section`);

console.log("== lab wiring ==");
for (const id of ["page-lab", "labGrid", "labModal", "labStatus"]) {
  ok(indexHtml.includes(`id="${id}"`), `index.html has #${id}`);
}
for (const sym of ["function loadLab", "registerUpdateSource", "unregisterUpdateSource",
  "activatePlugin", "initLabRuntime", "updateSources"]) {
  ok(appJs.includes(sym), `app.js has ${sym}`);
}
for (const sym of ['LAB_OWNER = "brook-hum"', 'LAB_REPO = "opencode-token-daily-lab"',
  '"/api/lab"', "_serve_lab_file", "lab_verify_files", "zip-slip" ]) {
  // "zip-slip" appears in a comment; others are code
  ok(serverPy.includes(sym), `server.py has ${sym}`);
}

console.log("== plugin manifests ==");
const plugRoot = path.join(root, "lab-plugins");
if (fs.existsSync(plugRoot)) {
  for (const dir of fs.readdirSync(plugRoot)) {
    const mp = path.join(plugRoot, dir, "manifest.json");
    if (!fs.existsSync(mp)) continue;
    let man = null;
    try { man = JSON.parse(fs.readFileSync(mp, "utf8")); } catch (e) { /* handled below */ }
    ok(!!man, `${dir}/manifest.json parses`);
    if (man) {
      ok(man.id === dir, `${dir}: manifest.id matches folder`);
      ok(/^\d+\.\d+\.\d+/.test(man.version || ""), `${dir}: version semver-ish`);
      ok(man.type === "frontend" || man.type === "both", `${dir}: type frontend/both`);
      ok(!!man.entry && !!man.entry.js, `${dir}: entry.js present`);
      ok(fs.existsSync(path.join(plugRoot, dir, man.entry.js)), `${dir}: entry file exists`);
      ok(!!man.name && !!man.description, `${dir}: name/description present`);
    }
  }
} else {
  ok(false, "lab-plugins/ directory exists");
}

console.log("");
console.log(`${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
