/* Budget alert — a cumulative-cost guard rail.
   Budget lives in localStorage; the banner is injected into the Overview page
   and re-evaluated on every stats:updated event. */

const KEY = "octd-budget-usd";
const WARN_RATIO = 0.8; // start warning at 80% of the budget

const L = {
  "zh-CN": {
    label: "预算警戒线", unset: "未设置", set: "设置", clear: "清除",
    prompt: "输入累计预算（美元，留空清除）：",
    bad: "请输入有效数字",
    setToast: "预算警戒线已设为 ${v}",
    clearToast: "预算警戒线已清除",
    near: "接近预算警戒线：已用 {cur} / {max}",
    over: "已超出预算警戒线：已用 {cur} / {max}",
  },
  "zh-HK": {
    label: "預算警戒線", unset: "未設定", set: "設定", clear: "清除",
    prompt: "輸入累計預算（美元，留空清除）：",
    bad: "請輸入有效數字",
    setToast: "預算警戒線已設為 ${v}",
    clearToast: "預算警戒線已清除",
    near: "接近預算警戒線：已用 {cur} / {max}",
    over: "已超出預算警戒線：已用 {cur} / {max}",
  },
  "en": {
    label: "Budget alert", unset: "Not set", set: "Set", clear: "Clear",
    prompt: "Enter cumulative budget in USD (leave empty to clear):",
    bad: "Please enter a valid number",
    setToast: "Budget alert set to $${v}",
    clearToast: "Budget alert cleared",
    near: "Near budget: {cur} of {max}",
    over: "Over budget: {cur} of {max}",
  },
};

let otd = null;
let row = null;
let labelEl = null;
let valueEl = null;
let btn = null;
let banner = null;
let offStats = null;
let offLang = null;

function t(key, vars) {
  const s = (L[otd.lang] || L["zh-CN"])[key] || key;
  return vars ? s.replace(/\{(\w+)\}/g, (_, n) => (vars[n] != null ? vars[n] : "")) : s;
}

function readBudget() {
  try {
    const v = parseFloat(localStorage.getItem(KEY));
    return isFinite(v) && v > 0 ? v : 0;
  } catch (e) { return 0; }
}

function money(v) {
  return "$" + (Math.round(v * 100) / 100).toLocaleString(otd.lang === "en" ? "en-US" : "zh-CN");
}

function renderRow() {
  if (!row) return;
  labelEl.textContent = t("label");
  const b = readBudget();
  valueEl.textContent = b ? money(b) : t("unset");
  btn.textContent = b ? t("clear") : t("set");
}

function renderBanner(stats) {
  const b = readBudget();
  const cost = ((stats && stats.total) || {}).cost || 0;
  if (!b || cost < b * WARN_RATIO) {
    if (banner) banner.style.display = "none";
    return;
  }
  if (!banner) {
    banner = otd.el("div", "ba-banner");
    const overview = document.getElementById("page-overview");
    overview.insertBefore(banner, overview.firstChild);
  }
  banner.textContent = cost >= b
    ? t("over", { cur: money(cost), max: money(b) })
    : t("near", { cur: money(cost), max: money(b) });
  banner.classList.toggle("over", cost >= b);
  banner.style.display = "flex";
}

function onSet() {
  const cur = readBudget();
  const input = window.prompt(t("prompt"), cur ? String(cur) : "");
  if (input == null) return;
  const trimmed = input.trim();
  if (!trimmed) {
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    otd.toast(t("clearToast"));
  } else {
    const v = parseFloat(trimmed);
    if (!isFinite(v) || v <= 0) { otd.toast(t("bad")); return; }
    try { localStorage.setItem(KEY, String(v)); } catch (e) { /* ignore */ }
    otd.toast(t("setToast", { v: money(v) }));
  }
  renderRow();
  renderBanner(otd.latestStats);
}

export function activate(otdApi) {
  otd = otdApi;
  const about = document.querySelector("#page-settings .about-rows");
  if (about) {
    row = otd.el("div", "set-row");
    labelEl = otd.el("span", "set-label");
    valueEl = otd.el("span", "ba-value");
    btn = otd.el("button", "button button-ghost");
    btn.type = "button";
    row.appendChild(labelEl);
    row.appendChild(valueEl);
    row.appendChild(btn);
    about.appendChild(row);
    btn.addEventListener("click", onSet);
    renderRow();
  }

  offStats = otd.on("stats:updated", (stats) => renderBanner(stats));
  offLang = otd.on("lang:changed", () => { renderRow(); renderBanner(otd.latestStats); });
  renderBanner(otd.latestStats);

  return {
    deactivate() {
      if (offStats) offStats();
      if (offLang) offLang();
      if (row) row.remove();
      if (banner) banner.remove();
      row = banner = null;
      otd = null;
    },
  };
}
