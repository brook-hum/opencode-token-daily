/* Model price table — renders list prices under the Models page and can
   refresh itself from the repo's data/model-prices.json (GitHub raw, with a
   Gitee raw fallback for mainland networks). */

const REMOTE_SOURCES = [
  "https://raw.githubusercontent.com/brook-hum/opencode-token-daily/main/data/model-prices.json",
];
const CACHE_KEY = "octd-model-prices";

const L = {
  "zh-CN": { title: "模型牌价", unit: "美元 / 百万 Token", refresh: "检查价格更新", updated: "价格表已更新至 {d}", same: "价格表已是最新（{d}）", fail: "价格更新失败：{e}" },
  "zh-HK": { title: "模型牌價", unit: "美元 / 百萬 Token", refresh: "檢查價格更新", updated: "價格表已更新至 {d}", same: "價格表已是最新（{d}）", fail: "價格更新失敗：{e}" },
  "en": { title: "Model list prices", unit: "USD / 1M tokens", refresh: "Check for price updates", updated: "Price table updated to {d}", same: "Price table already current ({d})", fail: "Price update failed: {e}" },
};

let otd = null;
let table = null;
let panel = null;
let settingsRow = null;
let refreshBtn = null;
let offLang = null;

function t(key, vars) {
  const s = (L[otd.lang] || L["zh-CN"])[key] || key;
  return vars ? s.replace(/\{(\w+)\}/g, (_, n) => (vars[n] != null ? vars[n] : "")) : s;
}

function loadCached() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* ignore */ }
  return null;
}

async function fetchRemote() {
  let lastErr = null;
  for (const url of REMOTE_SOURCES) {
    try {
      const r = await fetch(url, { cache: "no-store" });
      if (!r.ok) { lastErr = new Error("HTTP " + r.status); continue; }
      const data = await r.json();
      if (!data || !Array.isArray(data.prices)) { lastErr = new Error("bad payload"); continue; }
      return data;
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error("unreachable");
}

async function loadTable() {
  // Always prefer the live table; localStorage is only an offline fallback.
  try {
    table = await fetchRemote();
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(table)); } catch (e) { /* ignore */ }
    return;
  } catch (e) { /* offline: fall through */ }
  table = loadCached();
  if (table) return;
  const res = await otd.api("/lab/model-prices/prices.json");
  table = await res.json(); // bundled snapshot always ships with the plugin
}

function fmt(n) {
  const v = Number(n) || 0;
  return v < 1 ? v.toFixed(2) : String(v);
}

function renderPanel() {
  if (!panel) return;
  panel.innerHTML = "";
  const head = otd.el("div", "mp-head");
  head.appendChild(otd.el("span", "mp-title", t("title")));
  head.appendChild(otd.el("span", "mp-date", (table && table.updatedAt) || ""));
  panel.appendChild(head);
  panel.appendChild(otd.el("div", "mp-unit", t("unit")));
  const grid = otd.el("div", "mp-grid");
  for (const p of ((table && table.prices) || [])) {
    const cell = otd.el("div", "mp-cell");
    cell.appendChild(otd.el("span", "mp-model", p.model));
    cell.appendChild(otd.el("span", "mp-price", "$" + fmt(p.input) + " / $" + fmt(p.output)));
    grid.appendChild(cell);
  }
  panel.appendChild(grid);
}

function renderSettingsRow() {
  if (!settingsRow) return;
  settingsRow.innerHTML = "";
  settingsRow.appendChild(otd.el("span", "set-label", t("title")));
  if (refreshBtn) {
    refreshBtn.textContent = t("refresh");
    settingsRow.appendChild(refreshBtn);
  }
}

async function refreshPrices() {
  if (!refreshBtn) return;
  refreshBtn.disabled = true;
  try {
    const remote = await fetchRemote();
    const prev = table && table.updatedAt;
    table = remote;
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(remote)); } catch (e) { /* ignore */ }
    renderPanel();
    otd.toast(remote.updatedAt !== prev
      ? t("updated", { d: remote.updatedAt })
      : t("same", { d: remote.updatedAt }));
  } catch (e) {
    otd.toast(t("fail", { e: e.message }));
  } finally {
    refreshBtn.disabled = false;
  }
}

export async function activate(otdApi) {
  otd = otdApi;
  await loadTable();

  panel = otd.el("section", "panel mp-panel");
  document.getElementById("page-models").appendChild(panel);
  renderPanel();

  const about = document.querySelector("#page-settings .about-rows");
  if (about) {
    settingsRow = otd.el("div", "set-row");
    refreshBtn = otd.el("button", "button button-ghost");
    refreshBtn.type = "button";
    about.appendChild(settingsRow);
    renderSettingsRow();
    refreshBtn.addEventListener("click", refreshPrices);
  }

  offLang = otd.on("lang:changed", () => { renderPanel(); renderSettingsRow(); });
  return {
    deactivate() {
      if (offLang) offLang();
      if (panel) panel.remove();
      if (settingsRow) settingsRow.remove();
      panel = settingsRow = refreshBtn = null;
      otd = null;
    },
  };
}
