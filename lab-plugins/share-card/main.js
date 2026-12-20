/* Share card — renders an 880×440 PNG card from local stats and downloads it.
   Canvas only; no data leaves the machine. */

const L = {
  "zh-CN": { label: "分享卡片", btn: "生成卡片", done: "卡片已导出", fail: "生成失败：{e}", title: "我的 Token 之旅", days: "活跃天数", sessions: "会话", cost: "累计消费", top: "最常用模型" },
  "zh-HK": { label: "分享卡片", btn: "生成卡片", done: "卡片已匯出", fail: "生成失敗：{e}", title: "我的 Token 之旅", days: "活躍天數", sessions: "會話", cost: "累計消費", top: "最常用模型" },
  "en": { label: "Share card", btn: "Create card", done: "Card exported", fail: "Failed: {e}", title: "My Token Journey", days: "Active days", sessions: "Sessions", cost: "Total spend", top: "Top model" },
};

let otd = null;
let row = null;
let btn = null;
let offLang = null;

function t(key, vars) {
  const s = (L[otd.lang] || L["zh-CN"])[key] || key;
  return vars ? s.replace(/\{(\w+)\}/g, (_, n) => (vars[n] != null ? vars[n] : "")) : s;
}

function fmtNum(n) {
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

async function makeCard() {
  const [statsRes, profileRes] = await Promise.all([
    otd.api("/api/stats"),
    otd.api("/api/profile"),
  ]);
  const stats = await statsRes.json();
  const profile = await profileRes.json();

  const W = 880, H = 440;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const accent = getComputedStyle(document.body).getPropertyValue("--primary").trim() || "#8F4C38";
  const surface = getComputedStyle(document.body).getPropertyValue("--surface").trim() || "#FFF8F6";
  const onVar = getComputedStyle(document.body).getPropertyValue("--on-surface").trim() || "#1C1917";

  // background
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, surface);
  grad.addColorStop(1, accent + "22");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  roundRect(ctx, 8, 8, W - 16, H - 16, 28);
  ctx.stroke();

  // header
  ctx.fillStyle = accent;
  ctx.font = "700 30px Manrope, 'Segoe UI', sans-serif";
  ctx.fillText("OpenCode Token Daily", 44, 74);
  ctx.fillStyle = onVar;
  ctx.font = "600 22px Manrope, 'Segoe UI', sans-serif";
  ctx.fillText((profile.username || "—") + " · " + t("title"), 44, 112);

  // headline number
  ctx.font = "800 74px Manrope, 'Segoe UI', sans-serif";
  ctx.fillStyle = accent;
  ctx.fillText(fmtNum((stats.total || {}).tokens), 44, 212);
  ctx.font = "600 20px Manrope, 'Segoe UI', sans-serif";
  ctx.fillStyle = onVar;
  ctx.fillText("TOKENS", 320, 212);

  // top model
  const modelRows = Object.values(stats.models || {}).flat();
  const top = modelRows.length ? (modelRows[0].provider + "/" + modelRows[0].model) : "—";

  const facts = [
    [t("days"), String(stats.activeDays || 0)],
    [t("sessions"), String(stats.sessionCount || 0)],
    [t("cost"), "$" + ((stats.total || {}).cost || 0).toFixed(2)],
    [t("top"), top],
  ];

  let x = 44;
  const y = 268;
  for (const [label, value] of facts) {
    const w = 186;
    ctx.fillStyle = accent + "18";
    roundRect(ctx, x, y, w, 118, 18);
    ctx.fill();
    ctx.fillStyle = onVar;
    ctx.font = "600 15px Manrope, 'Segoe UI', sans-serif";
    ctx.fillText(label, x + 18, y + 38);
    ctx.fillStyle = accent;
    ctx.font = "700 26px Manrope, 'Segoe UI', sans-serif";
    const text = value.length > 15 ? value.slice(0, 14) + "…" : value;
    ctx.fillText(text, x + 18, y + 82);
    x += w + 14;
  }

  // footer
  ctx.fillStyle = onVar;
  ctx.globalAlpha = 0.55;
  ctx.font = "500 14px Manrope, 'Segoe UI', sans-serif";
  ctx.fillText("computed locally · " + (stats.generatedAt ? new Date(stats.generatedAt).toLocaleDateString() : ""), 44, H - 34);
  ctx.globalAlpha = 1;

  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  const name = "octd-share-" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + ".png";
  const url = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = url;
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
