/* Data export — adds JSON / CSV export buttons to the Settings page.
   Everything is computed locally; nothing leaves the machine. */

const L = {
  "zh-CN": { label: "数据导出", json: "导出 JSON", csv: "导出 CSV", done: "已导出 {f}", fail: "导出失败：{e}" },
  "zh-HK": { label: "數據匯出", json: "匯出 JSON", csv: "匯出 CSV", done: "已匯出 {f}", fail: "匯出失敗：{e}" },
  "en": { label: "Data export", json: "Export JSON", csv: "Export CSV", done: "Exported {f}", fail: "Export failed: {e}" },
};

let otd = null;
let row = null;
let btnJson = null;
let btnCsv = null;
let offLang = null;

function t(key, vars) {
  const s = (L[otd.lang] || L["zh-CN"])[key] || key;
  return vars ? s.replace(/\{(\w+)\}/g, (_, n) => (vars[n] != null ? vars[n] : "")) : s;
}

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate());
}

function download(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function csvCell(v) {
  const s = String(v == null ? "" : v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

async function exportJson() {
  const res = await otd.api("/api/stats");
  const stats = await res.json();
  const name = "opencode-token-daily-" + stamp() + ".json";
  download(name, JSON.stringify(stats, null, 2), "application/json");
  otd.toast(t("done", { f: name }));
}

async function exportCsv() {
  const res = await otd.api("/api/stats");
  const stats = await res.json();
  const lines = ["section,key,tokens,cost_usd,messages"];
  for (const [day, b] of Object.entries(stats.daily || {})) {
    lines.push(["daily", day, b.tokens, b.cost, b.messages].map(csvCell).join(","));
  }
  for (const p of stats.projects || []) {
    lines.push(["project", p.name, p.tokens, p.cost, p.messages].map(csvCell).join(","));
  }
  const models = stats.models || {};
  const seen = new Set();
  for (const rows of Object.values(models)) {
    for (const m of rows || []) {
      const key = m.provider + "/" + m.model;
      if (seen.has(key)) continue;
      seen.add(key);
      lines.push(["model", key, m.tokens, m.cost, m.messages].map(csvCell).join(","));
    }
  }
  lines.push(["total", "all", stats.total.tokens, stats.total.cost, stats.messageCount].map(csvCell).join(","));
  const name = "opencode-token-daily-" + stamp() + ".csv";
  download(name, String.fromCharCode(0xFEFF) + lines.join("\r\n"), "text/csv");
  otd.toast(t("done", { f: name }));
}

function renderRow() {
  if (!row) return;
  row.innerHTML = "";
  row.appendChild(otd.el("span", "set-label", t("label")));
  btnJson.textContent = t("json");
  btnCsv.textContent = t("csv");
  const wrap = otd.el("span", "de-export-actions");
  wrap.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";
  wrap.appendChild(btnJson);
  wrap.appendChild(btnCsv);
  row.appendChild(wrap);
}

export function activate(otdApi) {
  otd = otdApi;
  const about = document.querySelector("#page-settings .about-rows");
  if (!about) return {};

  row = otd.el("div", "set-row");
  btnJson = otd.el("button", "button button-ghost");
  btnJson.type = "button";
  btnCsv = otd.el("button", "button button-ghost");
  btnCsv.type = "button";
  about.appendChild(row);
  renderRow();

  const safe = (fn) => (e) => {
    e.preventDefault();
    fn().catch((err) => otd.toast(t("fail", { e: err.message })));
  };
  btnJson.addEventListener("click", safe(exportJson));
  btnCsv.addEventListener("click", safe(exportCsv));
  offLang = otd.on("lang:changed", renderRow);

  return {
    deactivate() {
      if (offLang) offLang();
      if (row) row.remove();
      row = btnJson = btnCsv = null;
      otd = null;
    },
  };
}
