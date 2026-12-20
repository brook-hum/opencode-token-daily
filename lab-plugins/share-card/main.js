/* Share card — renders a polished 2x PNG card from local stats.
   Canvas only; no data leaves the machine. */

const L = {
  "zh-CN": {
    label: "分享卡片", btn: "生成卡片", done: "卡片已导出", fail: "生成失败：{e}",
    eyebrow: "累计 TOKENS", since: "首次使用以来", days: "活跃天数", sessions: "会话",
    cost: "累计消费", top: "最常用模型", trend: "最近 30 天", input: "输入", output: "输出",
    reasoning: "推理", cacheRead: "缓存读", cacheWrite: "缓存写",
  },
  "zh-HK": {
    label: "分享卡片", btn: "生成卡片", done: "卡片已匯出", fail: "生成失敗：{e}",
    eyebrow: "累計 TOKENS", since: "首次使用以來", days: "活躍天數", sessions: "會話",
    cost: "累計消費", top: "最常用模型", trend: "最近 30 天", input: "輸入", output: "輸出",
    reasoning: "推理", cacheRead: "緩存讀", cacheWrite: "緩存寫",
  },
  "en": {
    label: "Share card", btn: "Create card", done: "Card exported", fail: "Failed: {e}",
    eyebrow: "TOTAL TOKENS", since: "since first use", days: "Active days", sessions: "Sessions",
    cost: "Total spend", top: "Top model", trend: "Last 30 days", input: "Input", output: "Output",
    reasoning: "Reasoning", cacheRead: "Cache read", cacheWrite: "Cache write",
  },
};

let otd = null;
let row = null;
let btn = null;
let offLang = null;

function t(key, vars) {
  const s = (L[otd.lang] || L["zh-CN"])[key] || key;
  return vars ? s.replace(/\{(\w+)\}/g, (_, n) => (vars[n] != null ? vars[n] : "")) : s;
}

/* ---------- color helpers ---------- */
function hexToHsl(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) return [16, 45, 40];
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  const d = max - min;
  if (d) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return [h * 360, s * 100, l * 100];
}
function hsl(h, s, l, a) {
  h = ((h % 360) + 360) % 360;
  return `hsla(${h.toFixed(1)}, ${Math.max(0, Math.min(100, s)).toFixed(1)}%, ${Math.max(0, Math.min(100, l)).toFixed(1)}%, ${a == null ? 1 : a})`;
}
function cssVar(name, fallback) {
  const v = getComputedStyle(document.body).getPropertyValue(name).trim();
  return v || fallback;
}

function fmtNum(n) {
  return Math.round(Number(n) || 0).toLocaleString("en-US");
}
function fmtCompact(n) {
  const v = Number(n) || 0;
  if (v >= 1e9) return (v / 1e9).toFixed(2) + "B";
  if (v >= 1e6) return (v / 1e6).toFixed(2) + "M";
  if (v >= 1e3) return (v / 1e3).toFixed(1) + "K";
  return String(Math.round(v));
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => resolve(null), 1500);
    img.onload = () => { clearTimeout(timer); resolve(img); };
    img.onerror = () => { clearTimeout(timer); resolve(null); };
    img.src = src;
  });
}

async function makeCard() {
  const [statsRes, profileRes] = await Promise.all([otd.api("/api/stats"), otd.api("/api/profile")]);
  const stats = await statsRes.json();
  const profile = await profileRes.json();
  const total = stats.total || {};

  /* ---- theme-derived palette ---- */
  const [h, s, l] = hexToHsl(cssVar("--primary", "#8F4C38"));
  const surface = cssVar("--surface", "#FFF8F6");
  const onSurface = cssVar("--on-surface", "#1C1917");
  const onVar = cssVar("--on-surface-variant", "#53433E");
  const isDark = (() => {
    const m = /^#?([0-9a-f]{6})$/i.exec(surface.trim());
    if (!m) return false;
    const n = parseInt(m[1], 16);
    return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 < 128;
  })();
  const tones = [0, 42, 82, -38, -76].map((dh, i) => hsl(h + dh, Math.max(38, s - i * 6), isDark ? Math.min(72, l + i * 5) : Math.max(34, l - i * 2)));

  /* ---- canvas: 2x for crisp output ---- */
  const W = 880, H = 440, SCALE = 2;
  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);

  /* ---- background ---- */
  ctx.fillStyle = surface;
  ctx.fillRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, hsl(h, s, isDark ? 16 : 96, 0.9));
  bg.addColorStop(0.55, surface);
  bg.addColorStop(1, hsl(h + 30, s, isDark ? 20 : 93, 0.9));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  // soft blobs
  for (const [bx, by, br, a] of [[W - 60, -40, 220, 0.10], [-80, H + 60, 260, 0.08], [W - 220, H - 30, 140, 0.06]]) {
    const g = ctx.createRadialGradient(bx, by, 0, bx, by, br);
    g.addColorStop(0, hsl(h, s, l, a));
    g.addColorStop(1, hsl(h, s, l, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
  // dot grid
  ctx.fillStyle = hsl(h, s, isDark ? 70 : 40, 0.05);
  for (let gx = 24; gx < W; gx += 26) {
    for (let gy = 24; gy < H; gy += 26) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const font = (w, size) => `${w} ${size}px Manrope, 'Segoe UI', 'Microsoft YaHei', sans-serif`;

  /* ---- header ---- */
  // logo tile
  roundRect(ctx, 36, 30, 38, 38, 12);
  ctx.fillStyle = tones[0];
  ctx.fill();
  ctx.fillStyle = isDark ? "#0E0C0B" : "#FFFFFF";
  ctx.font = font(800, 15);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("{ }", 55, 50);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  // app name
  ctx.fillStyle = onSurface;
  ctx.font = font(700, 17);
  ctx.fillText("OpenCode Token Daily", 86, 47);
  ctx.fillStyle = onVar;
  ctx.font = font(500, 12);
  ctx.fillText((profile.version || "") + " · " + (profile.edition || "standard"), 86, 63);

  // user chip (avatar or initial)
  const uname = profile.username || "user";
  ctx.font = font(600, 13);
  const nameW = ctx.measureText(uname).width;
  const chipW = nameW + 46;
  const chipX = W - 36 - chipW;
  roundRect(ctx, chipX, 32, chipW, 34, 17);
  ctx.fillStyle = hsl(h, s, isDark ? 26 : 94);
  ctx.fill();
  const avatar = profile.avatar ? await loadImage(profile.avatar) : null;
  ctx.save();
  ctx.beginPath();
  ctx.arc(chipX + 17, 49, 11, 0, Math.PI * 2);
  ctx.clip();
  if (avatar) {
    ctx.drawImage(avatar, chipX + 6, 38, 22, 22);
  } else {
    ctx.fillStyle = tones[0];
    ctx.fillRect(chipX + 6, 38, 22, 22);
    ctx.fillStyle = "#FFF";
    ctx.font = font(700, 12);
    ctx.textAlign = "center";
    ctx.fillText(uname.slice(0, 1).toUpperCase(), chipX + 17, 53);
    ctx.textAlign = "left";
  }
  ctx.restore();
  ctx.fillStyle = onSurface;
  ctx.font = font(600, 13);
  ctx.fillText(uname, chipX + 34, 54);

  /* ---- hero: total tokens ---- */
  const heroX = 40;
  ctx.fillStyle = tones[0];
  ctx.font = font(700, 11);
  ctx.save();
  ctx.letterSpacing = "2px";
  ctx.fillText(t("eyebrow"), heroX, 105);
  ctx.restore();
  ctx.fillStyle = onSurface;
  ctx.font = font(800, 58);
  ctx.fillText(fmtNum(total.tokens), heroX, 168);
  // since line
  const sinceTxt = stats.firstUse
    ? t("since") + " · " + new Date(stats.firstUse).toLocaleDateString()
    : t("since");
  ctx.fillStyle = onVar;
  ctx.font = font(500, 12.5);
  ctx.fillText(sinceTxt, heroX + 2, 190);

  /* ---- composition donut (right of hero) ---- */
  const parts = [
    ["input", total.input || 0, tones[0]],
    ["output", total.output || 0, tones[1]],
    ["reasoning", total.reasoning || 0, tones[2]],
    ["cacheRead", total.cacheRead || 0, tones[3]],
    ["cacheWrite", total.cacheWrite || 0, tones[4]],
  ].filter((p) => p[1] > 0);
  const sum = parts.reduce((a, p) => a + p[1], 0) || 1;
  const dcx = 640, dcy = 138, dro = 62, dri = 42;
  let ang = -Math.PI / 2;
  const gap = 0.02;
  for (const [, v, col] of parts) {
    const sweep = (v / sum) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(dcx, dcy, dro, ang + gap / 2, ang + sweep - gap / 2);
    ctx.arc(dcx, dcy, dri, ang + sweep - gap / 2, ang + gap / 2, true);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ang += sweep;
  }
  // donut center
  ctx.fillStyle = onSurface;
  ctx.font = font(800, 17);
  ctx.textAlign = "center";
  ctx.fillText(fmtCompact(total.tokens), dcx, dcy + 2);
  ctx.font = font(500, 9.5);
  ctx.fillStyle = onVar;
  ctx.fillText("TOKENS", dcx, dcy + 17);
  ctx.textAlign = "left";
  // legend (2 columns under donut)
  ctx.font = font(500, 10.5);
  let lx = dcx - 96, ly = 226;
  for (const [key, v, col] of parts) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(lx + 4, ly - 4, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = onVar;
    const label = t(key) + " " + Math.round((v / sum) * 100) + "%";
    ctx.fillText(label, lx + 12, ly);
    lx += 100;
    if (lx > dcx + 50) { lx = dcx - 96; ly += 17; }
  }

  /* ---- 30-day trend sparkline ---- */
  const days = Object.keys(stats.daily || {}).sort().slice(-30);
  const vals = days.map((d) => (stats.daily[d] || {}).tokens || 0);
  const sx = 40, sy = 214, sw = 470, sh = 58;
  if (vals.length > 1) {
    const maxV = Math.max(...vals, 1);
    const px = (i) => sx + (i / (vals.length - 1)) * sw;
    const py = (v) => sy + sh - (v / maxV) * (sh - 6);
    // area
    const area = ctx.createLinearGradient(0, sy, 0, sy + sh);
    area.addColorStop(0, hsl(h, s, l, 0.28));
    area.addColorStop(1, hsl(h, s, l, 0.02));
    ctx.beginPath();
    ctx.moveTo(px(0), sy + sh);
    vals.forEach((v, i) => ctx.lineTo(px(i), py(v)));
    ctx.lineTo(px(vals.length - 1), sy + sh);
    ctx.closePath();
    ctx.fillStyle = area;
    ctx.fill();
    // line
    ctx.beginPath();
    vals.forEach((v, i) => (i ? ctx.lineTo(px(i), py(v)) : ctx.moveTo(px(i), py(v))));
    ctx.strokeStyle = tones[0];
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.stroke();
    // last point
    ctx.beginPath();
    ctx.arc(px(vals.length - 1), py(vals[vals.length - 1]), 3.5, 0, Math.PI * 2);
    ctx.fillStyle = tones[0];
    ctx.fill();
    // label
    ctx.fillStyle = onVar;
    ctx.font = font(500, 10.5);
    ctx.fillText(t("trend"), sx, sy - 8);
  }

  /* ---- stat pills ---- */
  const modelRows = Object.values(stats.models || {}).flat();
  modelRows.sort((a, b) => (b.tokens || 0) - (a.tokens || 0));
  const topModel = modelRows.length ? modelRows[0].model : "—";
  const pills = [
    [t("days"), String(stats.activeDays || 0)],
    [t("sessions"), String(stats.sessionCount || 0)],
    [t("cost"), "$" + (total.cost || 0).toFixed(2)],
    [t("top"), topModel],
  ];
  const pw = (W - 80 - 3 * 12) / 4;
  pills.forEach(([label, value], i) => {
    const x = 40 + i * (pw + 12);
    const y = 296;
    roundRect(ctx, x, y, pw, 74, 16);
    ctx.fillStyle = hsl(h, s, isDark ? 24 : 95, isDark ? 0.75 : 1);
    ctx.fill();
    ctx.strokeStyle = hsl(h, s, isDark ? 40 : 80, 0.35);
    ctx.lineWidth = 1;
    ctx.stroke();
    // accent tick
    roundRect(ctx, x + 16, y + 16, 4, 16, 2);
    ctx.fillStyle = tones[i % tones.length];
    ctx.fill();
    ctx.fillStyle = onVar;
    ctx.font = font(600, 10.5);
    ctx.fillText(label, x + 28, y + 29);
    ctx.fillStyle = onSurface;
    ctx.font = font(700, 17);
    const v = value.length > 14 ? value.slice(0, 13) + "…" : value;
    ctx.fillText(v, x + 16, y + 58);
  });

  /* ---- footer ---- */
  ctx.fillStyle = onVar;
  ctx.globalAlpha = 0.6;
  ctx.font = font(500, 10.5);
  ctx.fillText("computed locally · " + new Date().toLocaleDateString() + " · github.com/brook-hum/opencode-token-daily", 40, H - 18);
  ctx.globalAlpha = 1;

  /* ---- export ---- */
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  const name = "octd-share-" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + ".png";
  const a = document.createElement("a");
  a.href = canvas.toDataURL("image/png");
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  otd.toast(t("done") + " · " + name);
}

function renderRow() {
  if (!row) return;
  row.innerHTML = "";
  row.appendChild(otd.el("span", "set-label", t("label")));
  btn.textContent = t("btn");
  row.appendChild(btn);
}

export function activate(otdApi) {
  otd = otdApi;
  const about = document.querySelector("#page-settings .about-rows");
  if (!about) return {};

  row = otd.el("div", "set-row");
  btn = otd.el("button", "button button-ghost");
  btn.type = "button";
  about.appendChild(row);
  renderRow();
  btn.addEventListener("click", () => {
    makeCard().catch((e) => otd.toast(t("fail", { e: e.message })));
  });
  offLang = otd.on("lang:changed", renderRow);

  return {
    deactivate() {
      if (offLang) offLang();
      if (row) row.remove();
      row = btn = null;
      otd = null;
    },
  };
}
