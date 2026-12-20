/* OpenCode Token Daily — frontend. All data comes from the local server. */

const $ = (id) => document.getElementById(id);
const AUTH_TOKEN = document.querySelector('meta[name="octd-token"]')?.content || "";

async function apiFetch(url, opts = {}) {
  const headers = Object.assign({}, opts.headers || {});
  if (AUTH_TOKEN) headers["X-OCTD-Token"] = AUTH_TOKEN;
  return fetch(url, Object.assign({}, opts, { headers }));
}

/* Plugin-facing runtime namespace (Cloud OTD Lab, Ultra edition).
   Plugins get this object as the argument of their activate() export. */
const OTD = (() => {
  const listeners = new Map();
  return {
    get version() { return profile.version || ""; },
    get edition() { return currentEdition(); },
    get lang() { return lang; },
    get latestStats() { return stats; },
    t, tf,
    toast,
    api(path, opts) { return apiFetch(path, opts); },
    el(tag, cls, text) {
      const node = document.createElement(tag);
      if (cls) node.className = cls;
      if (text != null) node.textContent = text;
      return node;
    },
    on(evt, fn) {
      if (!listeners.has(evt)) listeners.set(evt, []);
      listeners.get(evt).push(fn);
      return () => OTD.off(evt, fn);
    },
    off(evt, fn) {
      const list = listeners.get(evt);
      if (list) { const i = list.indexOf(fn); if (i >= 0) list.splice(i, 1); }
    },
    emit(evt, data) {
      const list = listeners.get(evt);
      if (list) list.slice().forEach((fn) => {
        try { fn(data); } catch (e) { console.error("OTD listener error:", evt, e); }
      });
    },
    registerUpdateSource(src) {
      if (src && src.id && typeof src.fetchLatest === "function") {
        updateSources = updateSources.filter((s) => s.id !== src.id);
        updateSources.push(src);
      }
    },
    unregisterUpdateSource(id) {
      updateSources = updateSources.filter((s) => s.id !== id);
    },
  };
})();

const I18N = {
  "zh-CN": {
    localOnly: "仅本地", refreshTitle: "刷新数据", settingsTitle: "本地设置",
    appearance: "外观", themeLabel: "主题", themeLight: "浅色", themeDark: "深色",
    accentLabel: "主题色",
    accountSection: "本地账户", aboutSection: "关于与更新",
    currentVersion: "当前版本", updateLabel: "检查更新", checkUpdate: "检查更新",
    checkingUpdate: "正在检查更新…",
    updateFound: "发现新版本 {v}：",
    updateDownload: "前往 GitHub 下载",
    updateNone: "已是最新版本（{v}）",
    updateError: "检查更新失败：{e}",
    navOverview: "概览", navProjects: "项目", navModels: "模型", navCalendar: "日历",
    pageOverviewTitle: "概览", pageOverviewSub: "自首次使用以来的 Token 总览",
    pageProjectsTitle: "项目", pageProjectsSub: "按项目查看 Token 消耗排行",
    pageModelsTitle: "模型", pageModelsSub: "查看哪个模型消耗的 Token 最多",
    pageCalendarTitle: "日历", pageCalendarSub: "每日 Token 消耗的贡献日历",
    navSettings: "设置", pageSettingsTitle: "设置", pageSettingsSub: "外观、语言、成就与本地账户",
    langLabel: "语言",
    achSection: "成就系统", achIntro: "根据使用时间与 Token 消耗逐级点亮",
    achUnlocked: "已解锁 {n} / 20",
    achReqTokens: "累计 {v} Tokens", achReqDays: "活跃 {n} 天",
    achReqStreak: "连续 {n} 天", achReqPeak: "单日 {v} Tokens",
    achDone: "已达成 · {d}", achNext: "下一个",
    announceTitle: "正式版发布公告",
    announceLead: "v1.0.1-20270101 正式版现已发布 —— 首次提供三个版本",
    announce1: "三个版本怎么选：Lite 只看用量，标准版功能完整，Ultra 内置「云 OTD 实验室」插件商店",
    announce2: "设置页就绪：主题、语言、成就与本地账户一站式管理",
    announce3: "成就系统：20 档四字成语成就，记录你的 Token 之旅",
    announce4: "UI 与动画全面强化：Material Design 3 风格，流畅自然",
    announceOk: "知道了",
    updatedPrefix: "更新于 {t}",
    overviewEyebrow: "累计消耗",
    factFirst: "首次使用", factSessions: "会话", factMessages: "消息", factActiveDays: "活跃天数",
    panelRanges: "时间范围", rangesHint: "滚动窗口 · 本机时间",
    range24h: "24 小时", range7d: "7 天", range30d: "30 天", range1y: "1 年",
    detailIn: "输入", detailOut: "输出",
    panelComposition: "Token 构成", costPrefix: "费用 $",
    compInput: "输入 Input", compOutput: "输出 Output", compReasoning: "推理 Reasoning",
    compCacheRead: "缓存读取 Cache Read", compCacheWrite: "缓存写入 Cache Write",
    panelProjects: "项目", thProject: "项目", thPath: "路径", thMessages: "消息",
    projectCount: "{n} 个项目", noProjects: "暂无项目数据",
    panelModels: "模型用量排名", thModel: "模型", thProvider: "提供方",
    modelHint: "{n} 个模型 · 费用 ${v}", noModels: "暂无模型数据",
    seg30d: "30 天", seg6mo: "6 个月", seg1y: "1 年", segAll: "全部",
    panelHeatmap: "贡献日历", heatmapHint: "每日 Token 消耗 · 颜色越深用量越高",
    heatmapTotal: "区间 {v}", legendLess: "少", legendMore: "多",
    panelTrend: "用量趋势", trendHintLabel: "每日 / 每周 Token 用量",
    trendDaily: "按日 · {n} 个数据点", trendWeekly: "按周汇总 · {n} 个数据点", peak: "峰值 {v}",
    modalTitle: "本地设置", chooseImage: "选择本地图片", removeAvatar: "移除头像",
    avatarHint: "仅保存在本机 · PNG / JPG / GIF / WebP · 最大 4 MB",
    usernameLabel: "本地用户名", usernamePlaceholder: "输入用户名",
    cancel: "取消", save: "保存",
    toastUsername: "请输入用户名", toastSaved: "已保存到本机",
    toastFail: "保存失败：", toastImageTooLarge: "图片不能超过 4MB",
    loadError: "读取本地数据失败：{e}。请确认 OpenCode 已安装且数据库存在。",
    defaultUser: "OpenCode 用户",
    tipIn: "入", tipOut: "出", tipReason: "推", tipCache: "缓存",
    weekdays: ["一", "", "三", "", "五", "", "日"],
    loading: "加载中…",
    footerSource: "数据源 ~/.local/share/opencode/opencode.db · 只读 · 本地计算",
    navLab: "实验室",
    labTitle: "可用插件",
    pageLabTitle: "云 OTD 实验室", pageLabSub: "下载并管理社区插件",
    labHint: "从 GitHub 拉取 · 本地安装",
    labIntro: "插件在你的机器上运行，启用前请确认来源可信。",
    labLoading: "正在加载插件列表…",
    labEmpty: "暂无可用插件",
    labError: "加载失败：{e}",
    labOffline: "GitHub 不可达，以下为本地已安装插件",
    labBeta: "内测", labInstalled: "已安装", labUpdateBadge: "有新版本",
    labTypeFront: "前端插件",
    labInstall: "下载", labUpdating: "更新", labEnable: "启用", labDisable: "停用", labUninstall: "卸载",
    labConfirmTitle: "启用插件？",
    labConfirmLead: "「{name}」将在你的机器上执行代码。",
    labConfirmWarn: "插件与主程序权限相同，可访问统计数据。请只启用你信任的插件。",
    labConfirmOk: "启用",
    labRemoveTitle: "卸载插件？",
    labRemoveLead: "将删除「{name}」的本地文件与设置。",
    labRemoveOk: "卸载",
    labCancel: "取消",
    toastInstalled: "已下载安装（停用状态）",
    toastEnabled: "插件已启用",
    toastDisabled: "插件已停用",
    toastUninstalled: "插件已卸载",
    labErr: "操作失败：{e}",
  },
  "zh-HK": {
    localOnly: "僅限本機", refreshTitle: "重新整理資料", settingsTitle: "本機設定",
    appearance: "外觀", themeLabel: "主題", themeLight: "淺色", themeDark: "深色",
    accentLabel: "主題色",
    accountSection: "本機帳戶", aboutSection: "關於與更新",
    currentVersion: "目前版本", updateLabel: "檢查更新", checkUpdate: "檢查更新",
    checkingUpdate: "正在檢查更新…",
    updateFound: "發現新版本 {v}：",
    updateDownload: "前往 GitHub 下載",
    updateNone: "已是最新版本（{v}）",
    updateError: "檢查更新失敗：{e}",
    navOverview: "概覽", navProjects: "項目", navModels: "模型", navCalendar: "日曆",
    pageOverviewTitle: "概覽", pageOverviewSub: "自首次使用以來的 Token 總覽",
    pageProjectsTitle: "項目", pageProjectsSub: "按項目查看 Token 消耗排行",
    pageModelsTitle: "模型", pageModelsSub: "查看哪個模型消耗的 Token 最多",
    pageCalendarTitle: "日曆", pageCalendarSub: "每日 Token 消耗的貢獻日曆",
    navSettings: "設定", pageSettingsTitle: "設定", pageSettingsSub: "外觀、語言、成就與本機帳戶",
    langLabel: "語言",
    achSection: "成就系統", achIntro: "根據使用時間與 Token 消耗逐級點亮",
    achUnlocked: "已解鎖 {n} / 20",
    achReqTokens: "累計 {v} Tokens", achReqDays: "活躍 {n} 天",
    achReqStreak: "連續 {n} 天", achReqPeak: "單日 {v} Tokens",
    achDone: "已達成 · {d}", achNext: "下一個",
    announceTitle: "正式版發佈公告",
    announceLead: "v1.0.1-20270101 正式版現已發佈 —— 首次提供三個版本",
    announce1: "三個版本怎麼選：Lite 只看用量，標準版功能完整，Ultra 內置「雲 OTD 實驗室」外掛商店",
    announce2: "設定頁就緒：主題、語言、成就與本機帳戶一站式管理",
    announce3: "成就系統：20 檔四字成語成就，記錄你的 Token 之旅",
    announce4: "UI 與動畫全面強化：Material Design 3 風格，流暢自然",
    announceOk: "知道了",
    updatedPrefix: "更新於 {t}",
    overviewEyebrow: "累計消耗",
    factFirst: "首次使用", factSessions: "工作階段", factMessages: "訊息", factActiveDays: "活躍天數",
    panelRanges: "時間範圍", rangesHint: "滾動窗口 · 本機時間",
    range24h: "24 小時", range7d: "7 天", range30d: "30 天", range1y: "1 年",
    detailIn: "輸入", detailOut: "輸出",
    panelComposition: "Token 構成", costPrefix: "費用 $",
    compInput: "輸入 Input", compOutput: "輸出 Output", compReasoning: "推理 Reasoning",
    compCacheRead: "快取讀取 Cache Read", compCacheWrite: "快取寫入 Cache Write",
    panelProjects: "項目", thProject: "項目", thPath: "路徑", thMessages: "訊息",
    projectCount: "{n} 個項目", noProjects: "暫無項目資料",
    panelModels: "模型用量排名", thModel: "模型", thProvider: "提供方",
    modelHint: "{n} 個模型 · 費用 ${v}", noModels: "暫無模型資料",
    seg30d: "30 天", seg6mo: "6 個月", seg1y: "1 年", segAll: "全部",
    panelHeatmap: "貢獻日曆", heatmapHint: "每日 Token 消耗 · 顏色越深用量越高",
    heatmapTotal: "區間 {v}", legendLess: "少", legendMore: "多",
    panelTrend: "用量趨勢", trendHintLabel: "每日 / 每週 Token 用量",
    trendDaily: "按日 · {n} 個數據點", trendWeekly: "按週彙總 · {n} 個數據點", peak: "峰值 {v}",
    modalTitle: "本機設定", chooseImage: "選擇本機圖片", removeAvatar: "移除頭像",
    avatarHint: "僅保存在本機 · PNG / JPG / GIF / WebP · 最大 4 MB",
    usernameLabel: "本機用戶名", usernamePlaceholder: "輸入用戶名",
    cancel: "取消", save: "儲存",
    toastUsername: "請輸入用戶名", toastSaved: "已儲存到本機",
    toastFail: "儲存失敗：", toastImageTooLarge: "圖片不能超過 4MB",
    loadError: "讀取本機資料失敗：{e}。請確認 OpenCode 已安裝且資料庫存在。",
    defaultUser: "OpenCode 用戶",
    tipIn: "入", tipOut: "出", tipReason: "推", tipCache: "快取",
    weekdays: ["一", "", "三", "", "五", "", "日"],
    loading: "載入中…",
    footerSource: "資料來源 ~/.local/share/opencode/opencode.db · 只讀 · 本機計算",
    navLab: "實驗室",
    labTitle: "可用外掛",
    pageLabTitle: "雲 OTD 實驗室", pageLabSub: "下載並管理社群外掛",
    labHint: "從 GitHub 拉取 · 本地安裝",
    labIntro: "外掛在你的機器上運行，啟用前請確認來源可信。",
    labLoading: "正在載入外掛清單…",
    labEmpty: "暫無可用外掛",
    labError: "載入失敗：{e}",
    labOffline: "GitHub 不可達，以下為本地已安裝外掛",
    labBeta: "內測", labInstalled: "已安裝", labUpdateBadge: "有新版本",
    labTypeFront: "前端外掛",
    labInstall: "下載", labUpdating: "更新", labEnable: "啟用", labDisable: "停用", labUninstall: "卸載",
    labConfirmTitle: "啟用外掛？",
    labConfirmLead: "「{name}」將在你的機器上執行代碼。",
    labConfirmWarn: "外掛與主程式權限相同，可存取統計資料。請只啟用你信任的外掛。",
    labConfirmOk: "啟用",
    labRemoveTitle: "卸載外掛？",
    labRemoveLead: "將刪除「{name}」的本地檔案與設定。",
    labRemoveOk: "卸載",
    labCancel: "取消",
    toastInstalled: "已下載安裝（停用狀態）",
    toastEnabled: "外掛已啟用",
    toastDisabled: "外掛已停用",
    toastUninstalled: "外掛已卸載",
    labErr: "操作失敗：{e}",
  },
  en: {
    localOnly: "LOCAL ONLY", refreshTitle: "Refresh data", settingsTitle: "Local settings",
    appearance: "Appearance", themeLabel: "Theme", themeLight: "Light", themeDark: "Dark",
    accentLabel: "Accent color",
    accountSection: "Local account", aboutSection: "About & updates",
    currentVersion: "Current version", updateLabel: "Check for updates", checkUpdate: "Check updates",
    checkingUpdate: "Checking for updates…",
    updateFound: "New version available: {v} —",
    updateDownload: "Download from GitHub",
    updateNone: "You're up to date ({v})",
    updateError: "Update check failed: {e}",
    navOverview: "Overview", navProjects: "Projects", navModels: "Models", navCalendar: "Calendar",
    pageOverviewTitle: "Overview", pageOverviewSub: "Your token usage since the very first session",
    pageProjectsTitle: "Projects", pageProjectsSub: "Token usage ranked by project",
    pageModelsTitle: "Models", pageModelsSub: "See which model consumes the most tokens",
    pageCalendarTitle: "Calendar", pageCalendarSub: "A daily contribution calendar of token usage",
    navSettings: "Settings", pageSettingsTitle: "Settings", pageSettingsSub: "Appearance, language, achievements & local account",
    langLabel: "Language",
    achSection: "Achievements", achIntro: "Lights up as your time and tokens grow",
    achUnlocked: "{n} / 20 unlocked",
    achReqTokens: "{v} tokens total", achReqDays: "{n} active days",
    achReqStreak: "{n}-day streak", achReqPeak: "{v} tokens in one day",
    achDone: "Unlocked · {d}", achNext: "Next",
    announceTitle: "Stable release",
    announceLead: "v1.0.1-20270101 is here — and for the first time, in three editions",
    announce1: "Pick your edition: Lite for the essentials, Standard for everything, Ultra with the Cloud OTD Lab plugin store",
    announce2: "Settings page: theme, language, achievements and local account in one place",
    announce3: "Achievements: 20 gears named after Chinese idioms, tracking your token journey",
    announce4: "Complete UI & animation overhaul with a deeper Material Design 3 look",
    announceOk: "Got it",
    updatedPrefix: "Updated {t}",
    overviewEyebrow: "TOTAL USAGE",
    factFirst: "First used", factSessions: "Sessions", factMessages: "Messages", factActiveDays: "Active days",
    panelRanges: "Time ranges", rangesHint: "Rolling windows · local time",
    range24h: "24 hours", range7d: "7 days", range30d: "30 days", range1y: "1 year",
    detailIn: "In", detailOut: "Out",
    panelComposition: "Token breakdown", costPrefix: "Cost $",
    compInput: "Input", compOutput: "Output", compReasoning: "Reasoning",
    compCacheRead: "Cache read", compCacheWrite: "Cache write",
    panelProjects: "Projects", thProject: "Project", thPath: "Path", thMessages: "Messages",
    projectCount: "{n} projects", noProjects: "No project data",
    panelModels: "Model usage ranking", thModel: "Model", thProvider: "Provider",
    modelHint: "{n} models · cost ${v}", noModels: "No model data",
    seg30d: "30d", seg6mo: "6mo", seg1y: "1y", segAll: "All",
    panelHeatmap: "Contribution calendar", heatmapHint: "Daily token usage · darker means more",
    heatmapTotal: "{v} in range", legendLess: "Less", legendMore: "More",
    panelTrend: "Usage trend", trendHintLabel: "Daily / weekly token usage",
    trendDaily: "Daily · {n} data points", trendWeekly: "Weekly · {n} data points", peak: "Peak {v}",
    modalTitle: "Local settings", chooseImage: "Choose local image", removeAvatar: "Remove avatar",
    avatarHint: "Stored on this machine only · PNG / JPG / GIF / WebP · max 4 MB",
    usernameLabel: "Local username", usernamePlaceholder: "Enter your name",
    cancel: "Cancel", save: "Save",
    toastUsername: "Please enter a username", toastSaved: "Saved locally",
    toastFail: "Save failed: ", toastImageTooLarge: "Image must be under 4MB",
    loadError: "Failed to read local data: {e}. Make sure OpenCode is installed and the database exists.",
    defaultUser: "OpenCode user",
    tipIn: "in", tipOut: "out", tipReason: "reason", tipCache: "cache",
    weekdays: ["M", "", "W", "", "F", "", "S"],
    loading: "Loading…",
    footerSource: "Source ~/.local/share/opencode/opencode.db · read-only · computed locally",
    navLab: "Lab",
    labTitle: "Available plugins",
    pageLabTitle: "Cloud OTD Lab", pageLabSub: "Browse and manage plugins",
    labHint: "Fetched from GitHub · installed locally",
    labIntro: "Plugins run on your machine — only enable sources you trust.",
    labLoading: "Loading plugin list…",
    labEmpty: "No plugins available",
    labError: "Failed to load: {e}",
    labOffline: "GitHub unreachable — showing locally installed plugins",
    labBeta: "Beta", labInstalled: "Installed", labUpdateBadge: "Update available",
    labTypeFront: "Frontend plugin",
    labInstall: "Download", labUpdating: "Update", labEnable: "Enable", labDisable: "Disable", labUninstall: "Uninstall",
    labConfirmTitle: "Enable plugin?",
    labConfirmLead: "“{name}” will execute code on your machine.",
    labConfirmWarn: "Plugins run with full app privileges and can access your stats. Only enable plugins you trust.",
    labConfirmOk: "Enable",
    labRemoveTitle: "Uninstall plugin?",
    labRemoveLead: "Local files and settings for “{name}” will be deleted.",
    labRemoveOk: "Uninstall",
    labCancel: "Cancel",
    toastInstalled: "Downloaded (disabled)",
    toastEnabled: "Plugin enabled",
    toastDisabled: "Plugin disabled",
    toastUninstalled: "Plugin uninstalled",
    labErr: "Action failed: {e}",
  },
};

/* ---------------- achievements · single 20-gear ladder ---------------------
   Conditions mix cumulative tokens / active days / streaks / peak day —
   "time & token consumption". Names are Simplified Chinese four-character
   idioms, with traditional forms (zh-HK) and context-fitted English. */
const ACHIEVEMENTS = [
  { type: "tokens", v: 1e3,  zhCN: "牛刀小试", zhHK: "牛刀小試", en: "First Cuts" },
  { type: "days",   v: 1,    zhCN: "初来乍到", zhHK: "初來乍到", en: "Just Getting Started" },
  { type: "tokens", v: 1e4,  zhCN: "积少成多", zhHK: "積少成多", en: "Little by Little" },
  { type: "days",   v: 7,    zhCN: "持之以恒", zhHK: "持之以恆", en: "Steady Persistence" },
  { type: "tokens", v: 1e5,  zhCN: "滴水穿石", zhHK: "滴水穿石", en: "Water Wears the Stone" },
  { type: "days",   v: 14,   zhCN: "再接再厉", zhHK: "再接再厲", en: "Forge Ahead" },
  { type: "tokens", v: 1e6,  zhCN: "破竹之势", zhHK: "破竹之勢", en: "Unstoppable Momentum" },
  { type: "days",   v: 30,   zhCN: "锲而不舍", zhHK: "鍥而不捨", en: "Never Let Go" },
  { type: "tokens", v: 1e7,  zhCN: "气吞山河", zhHK: "氣吞山河", en: "A Mighty Surge" },
  { type: "streak", v: 7,    zhCN: "始终如一", zhHK: "始終如一", en: "Unbroken Chain" },
  { type: "tokens", v: 1e8,  zhCN: "惊天动地", zhHK: "驚天動地", en: "Earth-Shattering" },
  { type: "peak",   v: 1e8,  zhCN: "一日千里", zhHK: "一日千里", en: "A Thousand Li in a Day" },
  { type: "days",   v: 100,  zhCN: "岁月如梭", zhHK: "歲月如梭", en: "Time Flies" },
  { type: "tokens", v: 5e8,  zhCN: "浩如烟海", zhHK: "浩如煙海", en: "An Ocean of Tokens" },
  { type: "streak", v: 30,   zhCN: "矢志不渝", zhHK: "矢志不渝", en: "Steadfast" },
  { type: "tokens", v: 1e9,  zhCN: "登峰造极", zhHK: "登峰造極", en: "Reaching the Pinnacle" },
  { type: "days",   v: 200,  zhCN: "日积月累", zhHK: "日積月累", en: "The Long Game" },
  { type: "tokens", v: 5e9,  zhCN: "富可敌国", zhHK: "富可敵國", en: "A Kingdom's Treasury" },
  { type: "days",   v: 365,  zhCN: "经年累月", zhHK: "經年累月", en: "Year After Year" },
  { type: "tokens", v: 1e10, zhCN: "独步天下", zhHK: "獨步天下", en: "Without Rival" },
];

const PAGE_KEYS = {
  overview: ["pageOverviewTitle", "pageOverviewSub"],
  projects: ["pageProjectsTitle", "pageProjectsSub"],
  models: ["pageModelsTitle", "pageModelsSub"],
  calendar: ["pageCalendarTitle", "pageCalendarSub"],
  settings: ["pageSettingsTitle", "pageSettingsSub"],
  lab: ["pageLabTitle", "pageLabSub"],
};

/* Edition gating: which pages each build exposes (see RELEASE-PLAN.md). */
const EDITION_PAGES = {
  lite: ["overview", "calendar", "settings"],
  standard: ["overview", "projects", "models", "calendar", "settings"],
  ultra: ["overview", "projects", "models", "calendar", "settings", "lab"],
};
function currentEdition() {
  return document.documentElement.dataset.edition || "standard";
}
function allowedPage(page) {
  return (EDITION_PAGES[currentEdition()] || EDITION_PAGES.standard).includes(page);
}

function detectLang() {
  let saved = null;
  try { saved = localStorage.getItem("octd-lang"); } catch (e) { /* ignore */ }
  if (saved && I18N[saved]) return saved;
  const nav = (navigator.language || "").toLowerCase();
  if (nav.startsWith("zh-hk") || nav.startsWith("zh-tw") || nav === "zh-hant") return "zh-HK";
  if (nav.startsWith("zh")) return "zh-CN";
  if (nav.startsWith("en")) return "en";
  return "zh-CN";
}

let lang = detectLang();
let stats = null;
let profile = { username: "—", avatar: "" };
let currentPage = "overview";
let currentRange = 365;
let currentModelRange = "all";
let draftAvatar = "";
let toastTimer = null;

function loadAppearance() {
  let theme = "light", accent = "coral";
  try {
    theme = localStorage.getItem("octd-theme") || "light";
    accent = localStorage.getItem("octd-accent") || "coral";
  } catch (e) { /* ignore */ }
  document.body.setAttribute("data-theme", theme);
  document.body.setAttribute("data-accent", accent);
}
function applyAppearanceUI() {
  const theme = document.body.getAttribute("data-theme") || "light";
  $("themeToggle").querySelectorAll(".seg").forEach((b) => b.classList.toggle("active", b.dataset.theme === theme));
  const accent = document.body.getAttribute("data-accent") || "coral";
  $("accentPicker").querySelectorAll(".swatch").forEach((s) => s.classList.toggle("active", s.dataset.accent === accent));
}

function t(key) { return (I18N[lang] && I18N[lang][key]) || I18N["zh-CN"][key] || key; }
function tf(key, vars) {
  let s = t(key);
  for (const [k, v] of Object.entries(vars || {})) s = s.replaceAll("{" + k + "}", v);
  return s;
}
function locale() { return lang === "en" ? "en-US" : lang === "zh-HK" ? "zh-HK" : "zh-CN"; }

/* ------------------------------ helpers --------------------------------- */
function fmt(n) {
  n = Number(n) || 0;
  if (lang === "en") {
    if (n >= 1e9) return (n / 1e9).toFixed(2) + "B";
    if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
    if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
    return n.toLocaleString("en-US");
  }
  const yi = lang === "zh-HK" ? "億" : "亿";
  const wan = lang === "zh-HK" ? "萬" : "万";
  if (n >= 1e8) return (n / 1e8).toFixed(2) + yi;
  if (n >= 1e4) return (n / 1e4).toFixed(n >= 1e6 ? 1 : 2) + wan;
  return n.toLocaleString(locale());
}

function splitNum(n) {
  n = Number(n) || 0;
  if (lang === "en") {
    if (n >= 1e9) return { num: (n / 1e9).toFixed(2), unit: "B" };
    if (n >= 1e6) return { num: (n / 1e6).toFixed(2), unit: "M" };
    if (n >= 1e3) return { num: (n / 1e3).toFixed(1), unit: "K" };
    return { num: n.toLocaleString("en-US"), unit: "" };
  }
  const yi = lang === "zh-HK" ? "億" : "亿";
  const wan = lang === "zh-HK" ? "萬" : "万";
  if (n >= 1e8) return { num: (n / 1e8).toFixed(2), unit: yi };
  if (n >= 1e4) return { num: (n / 1e4).toFixed(n >= 1e6 ? 1 : 2), unit: wan };
  return { num: n.toLocaleString(locale()), unit: "" };
}

function exact(n) { return (Number(n) || 0).toLocaleString(locale()); }

function dateStr(ms) {
  if (!ms) return "—";
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function localKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function escapeHtml(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.style.display = "block";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.display = "none"; }, 2400);
}
function setAvatar(el, url, name) {
  if (url) {
    el.innerHTML = '<img alt="">';
    el.querySelector("img").src = url;
  } else {
    el.textContent = ((name || "?").trim().charAt(0) || "?").toUpperCase();
  }
}

/* ------------------------------ navigation ------------------------------ */
function setPage(page) {
  if (!PAGE_KEYS[page] || !allowedPage(page)) return;
  currentPage = page;
  document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.page === page));
  document.querySelectorAll(".page").forEach((s) => s.classList.toggle("active", s.id === "page-" + page));
  $("pageTitle").textContent = t(PAGE_KEYS[page][0]);
  $("pageSubtitle").textContent = t(PAGE_KEYS[page][1]);
  if (page === "settings") initSettingsPage();
  if (page === "lab") loadLab();
  window.scrollTo({ top: 0 });
  OTD.emit("page:changed", page);
}

function applyI18n() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const v = t(el.dataset.i18nTitle); el.title = v; el.setAttribute("aria-label", v);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  $("langSelect").value = lang;
  setPage(currentPage);
  if (stats) render();
  renderProfile();
  OTD.emit("lang:changed", lang);
}
/* ------------------------------ data ------------------------------------ */
async function loadStats(force) {
  const btn = $("refreshBtn");
  btn.classList.add("spin");
  try {
    const res = await apiFetch("/api/stats" + (force ? "?refresh=1" : ""));
    const data = await res.json();
    if (data.error) throw new Error(data.error);
    stats = data;
    $("errorBox").style.display = "none";
    render();
    OTD.emit("stats:updated", stats);
  } catch (e) {
    const box = $("errorBox");
    box.style.display = "block";
    box.textContent = tf("loadError", { e: e.message });
  } finally {
    btn.classList.remove("spin");
  }
}

async function loadProfile() {
  try {
    profile = await (await apiFetch("/api/profile")).json();
  } catch (e) { /* keep defaults */ }
  document.documentElement.dataset.edition = profile.edition || "standard";
  renderProfile();
  maybeAnnounce();
  if (currentEdition() === "ultra") initLabRuntime();
}

function renderProfile() {
  const name = profile.username || t("defaultUser");
  $("headerName").textContent = name;
  $("usernameInput").value = name;
  setAvatar($("headerAvatar"), profile.avatar, name);
  if (profile.version) {
    const v = profile.version.replace(/^V/, "v");
    if ($("versionBadge")) $("versionBadge").textContent = v;
    if ($("footerVersion")) $("footerVersion").textContent = v;
  }
}

/* ------------------------------ render ---------------------------------- */
function render() {
  animateNum($("heroTotal"), stats.total.tokens, (v) => {
    const s = splitNum(Math.round(v));
    $("heroTotal").textContent = s.num;
    $("heroTotal").nextElementSibling.textContent = s.unit ? s.unit + " TOKENS" : "TOKENS";
    $("heroTotalExact").textContent = exact(Math.round(v)) + " tokens";
  });
  $("heroFirst").textContent = dateStr(stats.firstUse);
  animateNum($("heroSessions"), stats.sessionCount, (v) => { $("heroSessions").textContent = exact(Math.round(v)); });
  animateNum($("heroMessages"), stats.messageCount, (v) => { $("heroMessages").textContent = exact(Math.round(v)); });
  animateNum($("heroDays"), stats.activeDays, (v) => { $("heroDays").textContent = exact(Math.round(v)); });
  const ts = new Date(stats.generatedAt).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });
  $("updatedAt").textContent = tf("updatedPrefix", { t: ts });
  renderRanges();
  renderComposition();
  renderProjects();
  renderModels();
  renderHeatmap();
  renderAchievements();
}

function renderRanges() {
  const max = Math.max(1, stats.total.tokens);
  const rows = [
    [t("range24h"), stats.ranges["24h"]],
    [t("range7d"), stats.ranges["7d"]],
    [t("range30d"), stats.ranges["30d"]],
    [t("range1y"), stats.ranges["1y"]],
  ];
  $("statsGrid").innerHTML = rows.map(([label, d]) => {
    const pct = Math.max(0, Math.min(100, (d.tokens / max) * 100));
    const detail = `<span>${t("detailIn")} ${fmt(d.input)}</span><span>${t("detailOut")} ${fmt(d.output)}</span>`;
    return `<div class="range-row">
      <div class="range-label">${label}</div>
      <div class="range-value">${exact(d.tokens)}</div>
      <div class="range-detail">${detail}</div>
      <div class="range-track"><i style="width:${pct}%"></i></div>
    </div>`;
  }).join("");
  const grid = $("statsGrid");
  if (!grid.dataset.armed) {
    grid.dataset.armed = "1";
    grid.querySelectorAll(".range-track i").forEach((bar, i) => {
      bar.classList.add("fill-in");
      bar.style.animationDelay = 120 + i * 90 + "ms";
    });
  }
}

function renderComposition() {
  const s = stats.total;
  const rows = [
    { name: t("compInput"), val: s.input, color: "#d29922" },
    { name: t("compOutput"), val: s.output, color: "#3fb950" },
    { name: t("compReasoning"), val: s.reasoning, color: "#a371f7" },
    { name: t("compCacheRead"), val: s.cacheRead, color: "#388bfd" },
    { name: t("compCacheWrite"), val: s.cacheWrite, color: "#db61a2" },
  ];
  const total = Math.max(1, s.tokens);
  let acc = 0;
  const stops = rows.map((r) => {
    const from = acc; acc += (r.val / total) * 100;
    return `${r.color} ${from.toFixed(2)}% ${acc.toFixed(2)}%`;
  });
  const sb = $("stackedBar");
  sb.style.background = `conic-gradient(${stops.join(",")})`;
  sb.innerHTML = `<span class="donut-center"><b>${fmt(s.tokens)}</b><small>TOKENS</small></span>`;
  if (sb.dataset.key !== String(s.tokens)) {
    sb.dataset.key = String(s.tokens);
    replayClass(sb, "donut-in");
  }
  $("composition").innerHTML = rows.map((r) => {
    const pct = s.tokens ? ((r.val / s.tokens) * 100).toFixed(1) : "0.0";
    return `<div class="legend-row">
      <span class="legend-dot" style="background:${r.color}"></span>
      <span class="legend-name">${r.name}</span>
      <span class="legend-num">${fmt(r.val)}</span>
      <span class="legend-pct">${pct}%</span>
    </div>`;
  }).join("");
  $("costLabel").textContent = t("costPrefix") + Number(s.cost || 0).toFixed(4);
}

function renderProjects() {
  const list = stats.projects || [];
  $("projectCount").textContent = tf("projectCount", { n: list.length });
  if (!list.length) {
    $("projects").innerHTML = `<tr><td colspan="5" class="muted-loading">${t("noProjects")}</td></tr>`;
    return;
  }
  const max = Math.max(1, list[0].tokens);
  $("projects").innerHTML = list.map((p, i) => `
    <tr>
      <td><span class="proj-rank">${String(i + 1).padStart(2, "0")}</span></td>
      <td class="proj-name" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</td>
      <td class="proj-path" title="${escapeHtml(p.path)}">${escapeHtml(p.path || "—")}</td>
      <td class="proj-msg">${exact(p.messages)}</td>
      <td class="right">
        <div class="proj-tok">${fmt(p.tokens)}</div>
        <div class="proj-mini"><i style="width:${(p.tokens / max) * 100}%"></i></div>
      </td>
    </tr>`).join("");
}

function renderModels() {
  const list = (stats.models && stats.models[currentModelRange]) || [];
  const totalCost = list.reduce((sum, m) => sum + (m.cost || 0), 0);
  $("modelHint").textContent = tf("modelHint", { n: list.length, v: totalCost.toFixed(4) });
  if (!list.length) {
    $("models").innerHTML = `<tr><td colspan="5" class="muted-loading">${t("noModels")}</td></tr>`;
    return;
  }
  const max = Math.max(1, list[0].tokens);
  $("models").innerHTML = list.map((m, i) => `
    <tr>
      <td><span class="proj-rank">${String(i + 1).padStart(2, "0")}</span></td>
      <td class="proj-name" title="${escapeHtml(m.provider + "/" + m.model)}">${escapeHtml(m.model)}${m.variant ? `<span class="variant">${escapeHtml(m.variant)}</span>` : ""}</td>
      <td class="proj-path" title="${escapeHtml(m.provider)}">${escapeHtml(m.provider)}</td>
      <td class="proj-msg">${exact(m.messages)}</td>
      <td class="right">
        <div class="proj-tok">${fmt(m.tokens)}</div>
        <div class="proj-mini"><i style="width:${(m.tokens / max) * 100}%"></i></div>
      </td>
    </tr>`).join("");
}

/* ------------------------------ heatmap / trend ------------------------- */
function quantile(sorted, p) {
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))];
}
const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function renderHeatmap() {
  const daily = stats.daily || {};
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(start.getDate() - (currentRange - 1));
  const startDow = (start.getDay() + 6) % 7;
  const gridStart = new Date(start);
  gridStart.setDate(gridStart.getDate() - startDow);

  const weeks = [];
  let cursor = new Date(gridStart);
  let guard = 0;
  while (cursor <= today && guard++ < 400) {
    const week = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(cursor); d.setDate(cursor.getDate() + i); week.push(d);
    }
    weeks.push(week);
    cursor.setDate(cursor.getDate() + 7);
  }

  const values = Object.values(daily).map((d) => d.tokens).filter((v) => v > 0).sort((a, b) => a - b);
  const t1 = quantile(values, 0.25), t2 = quantile(values, 0.5), t3 = quantile(values, 0.75);
  const levelOf = (v) => (v <= 0 ? 0 : v <= t1 ? 1 : v <= t2 ? 2 : v <= t3 ? 3 : 4);

  const monthLabels = weeks.map((week) => {
    for (const d of week) if (d.getDate() === 1) {
      return lang === "en" ? EN_MONTHS[d.getMonth()] : `${d.getMonth() + 1}月`;
    }
    return "";
  });

  let rangeTotal = 0;
  const weeksHtml = weeks.map((week) => {
    const cells = week.map((d) => {
      const inRange = d >= start && d <= today;
      const key = localKey(d);
      const day = daily[key];
      const v = day ? day.tokens : 0;
      if (inRange) rangeTotal += v;
      const lvl = inRange ? levelOf(v) : -1;
      const cls = lvl < 0 ? "cell empty" : "cell lvl" + lvl;
      const info = { date: key, tokens: v, input: day ? day.input : 0, output: day ? day.output : 0, reasoning: day ? day.reasoning : 0, cacheRead: day ? day.cacheRead : 0 };
      return `<i class="${cls}" data-info='${JSON.stringify(info)}'></i>`;
    }).join("");
    return `<div class="hm-week">${cells}</div>`;
  }).join("");

  const hm = $("heatmap");
  const hmKey = "r" + currentRange;
  const enter = hm.dataset.animKey !== hmKey;
  hm.dataset.animKey = hmKey;
  hm.className = "heatmap range-" + currentRange;
  hm.innerHTML = `
    <div class="hm-months">${monthLabels.map((m) => `<span>${m}</span>`).join("")}</div>
    <div class="hm-body">
      <div class="hm-weekdays">${t("weekdays").map((w) => `<span>${w}</span>`).join("")}</div>
      <div class="hm-grid">${weeksHtml}</div>
    </div>`;
  if (enter) replayClass(hm.querySelector(".hm-grid"), "enter");
  renderTrend();
  $("heatmapTotal").textContent = tf("heatmapTotal", { v: fmt(rangeTotal) });
  $("heatmapRangeLabel").textContent = `${localKey(start)}  —  ${localKey(today)}`;

  const tip = $("tooltip");
  $("heatmap").querySelectorAll(".cell[data-info]").forEach((cell) => {
    cell.addEventListener("mouseenter", (e) => {
      const i = JSON.parse(cell.dataset.info);
      tip.innerHTML = `<b>${i.date}</b><br>${exact(i.tokens)} tokens<br>` +
        `<span class="dim">${t("tipIn")} ${fmt(i.input)} · ${t("tipOut")} ${fmt(i.output)} · ${t("tipReason")} ${fmt(i.reasoning)} · ${t("tipCache")} ${fmt(i.cacheRead)}</span>`;
      tip.style.display = "block"; moveTip(e);
    });
    cell.addEventListener("mousemove", moveTip);
    cell.addEventListener("mouseleave", () => { tip.style.display = "none"; });
  });

  function moveTip(e) {
    const x = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 10);
    const y = Math.min(e.clientY + 16, window.innerHeight - tip.offsetHeight - 10);
    tip.style.left = Math.max(4, x) + "px";
    tip.style.top = Math.max(4, y) + "px";
  }
}

function renderTrend() {
  const daily = stats.daily || {};
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(start.getDate() - (currentRange - 1));
  const buckets = [];
  if (currentRange <= 30) {
    for (let i = 0; i < currentRange; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const key = localKey(d);
      buckets.push({ label: key, v: (daily[key] || {}).tokens || 0 });
    }
  } else {
    for (let i = 0; i < currentRange; i += 7) {
      const a = new Date(start); a.setDate(start.getDate() + i);
      let sum = 0;
      for (let j = 0; j < 7; j++) {
        const d = new Date(a); d.setDate(a.getDate() + j);
        if (d > today) break;
        sum += (daily[localKey(d)] || {}).tokens || 0;
      }
      buckets.push({ label: localKey(a), v: sum });
    }
  }
  const max = Math.max(1, ...buckets.map((b) => b.v));
  const trend = $("trend");
  const animKey = currentRange + ":" + buckets.length;
  const grow = trend.dataset.animKey !== animKey;
  trend.dataset.animKey = animKey;
  trend.innerHTML = buckets.map((b, i) =>
    `<i class="trend-bar ${b.v ? "" : "zero"}${grow ? " grow" : ""}" style="--i:${i};height:${Math.max(2, (b.v / max) * 100)}%" data-tip="${b.label}|${b.v}"></i>`
  ).join("");
  $("trendAxis").innerHTML =
    `<span>${buckets[0] ? buckets[0].label : ""}</span><span>${tf("peak", { v: fmt(max) })}</span><span>${buckets.length ? buckets[buckets.length - 1].label : ""}</span>`;
  $("trendHint").textContent = currentRange <= 30
    ? tf("trendDaily", { n: buckets.length })
    : tf("trendWeekly", { n: buckets.length });

  const tip = $("tooltip");
  $("trend").querySelectorAll(".trend-bar").forEach((bar) => {
    bar.addEventListener("mouseenter", (e) => {
      const [label, v] = bar.dataset.tip.split("|");
      tip.innerHTML = `<b>${label}</b><br>${exact(Number(v))} tokens`;
      tip.style.display = "block";
      const x = Math.min(e.clientX + 14, innerWidth - tip.offsetWidth - 10);
      const y = Math.min(e.clientY + 16, innerHeight - tip.offsetHeight - 10);
      tip.style.left = Math.max(4, x) + "px"; tip.style.top = Math.max(4, y) + "px";
    });
    bar.addEventListener("mouseleave", () => { tip.style.display = "none"; });
  });
}

/* ------------------------------ settings -------------------------------- */
function initSettingsPage() {
  draftAvatar = profile.avatar || "";
  $("usernameInput").value = profile.username || "";
  setAvatar($("settingsAvatar"), draftAvatar, profile.username);
  $("settingsVersion").textContent = profile.version || "—";
  applyAppearanceUI();
  $("updateResult").textContent = "";
  $("updateLinkWrap").style.display = "none";
  if (stats) renderAchievements();
}

async function saveProfile() {
  const username = $("usernameInput").value.trim();
  if (!username) { toast(t("toastUsername")); return; }
  try {
    const res = await apiFetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, avatar: draftAvatar }),
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || t("toastFail"));
    profile.username = data.username;
    profile.avatar = data.avatar;
    renderProfile(); toast(t("toastSaved"));
  } catch (e) { toast(t("toastFail") + e.message); }
}

/* ------------------------------ achievements ------------------------------- */
function parseDay(k) { const p = String(k).split("-").map(Number); return new Date(p[0], p[1] - 1, p[2]); }

function achievementStats() {
  const daily = stats.daily || {};
  const keys = Object.keys(daily).sort();
  let cum = 0;
  const cumByDay = [];
  let longest = 0, run = 0, prev = null, longestEnd = "";
  let peak = 0, peakDay = "";
  for (const k of keys) {
    const v = (daily[k] || {}).tokens || 0;
    cum += v;
    cumByDay.push({ k, cum });
    if (v > peak) { peak = v; peakDay = k; }
    const day = parseDay(k);
    if (prev && Math.round((day - prev) / 86400000) === 1) run += 1;
    else run = 1;
    if (run > longest) { longest = run; longestEnd = k; }
    prev = day;
  }
  return {
    tokens: (stats.total || {}).tokens || 0,
    days: stats.activeDays || keys.length,
    streak: longest,
    streakEnd: longestEnd,
    peak, peakDay,
    cumByDay, dayKeys: keys,
  };
}

function achievementProgress(a, s) {
  if (a.type === "tokens") return { cur: s.tokens, target: a.v, req: tf("achReqTokens", { v: fmt(a.v) }) };
  if (a.type === "days") return { cur: s.days, target: a.v, req: tf("achReqDays", { n: exact(a.v) }) };
  if (a.type === "streak") return { cur: s.streak, target: a.v, req: tf("achReqStreak", { n: exact(a.v) }) };
  return { cur: s.peak, target: a.v, req: tf("achReqPeak", { v: fmt(a.v) }) };
}

function achievementDate(a, s) {
  if (a.type === "tokens") {
    for (const row of s.cumByDay) if (row.cum >= a.v) return row.k;
    return "";
  }
  if (a.type === "days") return s.dayKeys[a.v - 1] || "";
  if (a.type === "streak") return s.streak >= a.v ? s.streakEnd : "";
  return s.peak >= a.v ? s.peakDay : "";
}

const ACH_NAME = (a) => (lang === "zh-HK" ? a.zhHK : lang === "en" ? a.en : a.zhCN);
const ACH_STAR = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2 2.9 6.26 6.6.7-4.9 4.5 1.35 6.54L12 16.9 6.05 20l1.35-6.54-4.9-4.5 6.6-.7z"/></svg>';
const ACH_LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';

function renderAchievements() {
  const grid = $("achGrid");
  if (!grid || !stats) return;
  const s = achievementStats();
  let unlocked = 0, nextIdx = -1;
  const cards = ACHIEVEMENTS.map((a, i) => {
    const p = achievementProgress(a, s);
    const done = p.cur >= p.target;
    if (done) unlocked += 1;
    else if (nextIdx < 0) nextIdx = i;
    return { a, i, p, done };
  });
  grid.innerHTML = cards.map(({ a, i, p, done }) => {
    const pct = Math.max(0, Math.min(100, (p.cur / p.target) * 100));
    const isNext = i === nextIdx && !done;
    let footer;
    if (done) {
      const d = achievementDate(a, s);
      footer = `<div class="ach-date">${escapeHtml(tf("achDone", { d: d || "—" }))}</div>`;
    } else if (isNext) {
      footer = `<div class="ach-mini"><i style="width:${pct.toFixed(1)}%"></i></div>
                <div class="ach-date">${escapeHtml(p.req)} · ${pct.toFixed(0)}%</div>`;
    } else {
      footer = `<div class="ach-date">${escapeHtml(p.req)}</div>`;
    }
    return `<div class="ach-card${done ? " done" : ""}${isNext ? " next" : ""}">
      <span class="ach-state${done ? " done" : ""}">${done ? ACH_STAR : ACH_LOCK}</span>
      <div class="ach-no">${String(i + 1).padStart(2, "0")}</div>
      <div class="ach-name">${escapeHtml(ACH_NAME(a))}</div>
      ${footer}
      ${isNext ? `<span class="ach-next-chip">${escapeHtml(t("achNext"))}</span>` : ""}
    </div>`;
  }).join("");
  $("achCount").textContent = tf("achUnlocked", { n: unlocked });
  $("achBar").style.width = ((unlocked / ACHIEVEMENTS.length) * 100).toFixed(1) + "%";
}

/* ------------------------------ announcement ------------------------------ */
const SEEN_VERSION_KEY = "octd-seen-version";

function maybeAnnounce() {
  const v = profile.version || "";
  if (!v) return;
  let seen = null;
  try { seen = localStorage.getItem(SEEN_VERSION_KEY); } catch (e) { /* ignore */ }
  if (seen === v) return;
  $("announceModal").style.display = "grid";
}
function closeAnnounce() {
  if ($("announceModal").style.display === "none") return;
  $("announceModal").style.display = "none";
  try { localStorage.setItem(SEEN_VERSION_KEY, profile.version || ""); } catch (e) { /* ignore */ }
}
$("announceOk").addEventListener("click", closeAnnounce);
$("announceClose").addEventListener("click", closeAnnounce);
$("announceModal").addEventListener("click", (e) => { if (e.target === $("announceModal")) closeAnnounce(); });

/* ------------------------------ motion (M3) ------------------------------ */
const REDUCED_MOTION = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function animateNum(el, to, apply) {
  const from = Number(el.dataset.val || 0);
  el.dataset.val = to;
  if (REDUCED_MOTION || from === to || !isFinite(from) || !isFinite(to)) { apply(to); return; }
  const t0 = performance.now();
  const dur = 700;
  const tick = (now) => {
    if (Number(el.dataset.val) !== to) return; // superseded by a newer value
    const p = Math.min(1, (now - t0) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    apply(from + (to - from) * eased);
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function replayClass(el, cls) {
  if (!el || REDUCED_MOTION) return;
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

/* ------------------------------ wiring ---------------------------------- */
document.querySelectorAll(".nav-item").forEach((btn) => {
  btn.addEventListener("click", () => setPage(btn.dataset.page));
});

$("langSelect").addEventListener("change", (e) => {
  lang = e.target.value;
  try { localStorage.setItem("octd-lang", lang); } catch (err) { /* ignore */ }
  applyI18n();
});
$("refreshBtn").addEventListener("click", () => loadStats(true));
$("profileBtn").addEventListener("click", () => setPage("settings"));
$("saveProfile").addEventListener("click", saveProfile);

$("themeToggle").addEventListener("click", (e) => {
  const btn = e.target.closest(".seg");
  if (!btn) return;
  document.body.setAttribute("data-theme", btn.dataset.theme);
  try { localStorage.setItem("octd-theme", btn.dataset.theme); } catch (err) { /* ignore */ }
  applyAppearanceUI();
  OTD.emit("appearance:changed", { theme: btn.dataset.theme, accent: document.body.getAttribute("data-accent") });
});
$("accentPicker").addEventListener("click", (e) => {
  const sw = e.target.closest(".swatch");
  if (!sw) return;
  document.body.setAttribute("data-accent", sw.dataset.accent);
  try { localStorage.setItem("octd-accent", sw.dataset.accent); } catch (err) { /* ignore */ }
  applyAppearanceUI();
  OTD.emit("appearance:changed", { theme: document.body.getAttribute("data-theme"), accent: sw.dataset.accent });
});

$("updateBtn").addEventListener("click", checkUpdate);

/* Version scheme: v1.0.1-20270101beta4 → core 1.0.1, date 20270101,
   channel beta4. Comparison rules:
   - core (major.minor.patch) decides first
   - then the date (20270101)
   - same date: release > rc > beta > alpha; beta4 ≡ 4th beta, betac ≡ 3rd
   This way the stable v1.0.1-20270101 is correctly NEWER than beta4. */
function verParts(v) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-(\d*)(.*))?$/.exec(String(v || "").trim());
  if (!m) return null;
  return { core: [+m[1], +m[2], +m[3]], date: m[4] ? Number(m[4]) : -1, chan: m[5] || "" };
}
function chanRank(c) {
  if (!c) return [9, 0]; // a plain release outranks any prerelease
  const lower = c.toLowerCase();
  for (const [word, stage] of [["alpha", 1], ["beta", 2], ["rc", 3]]) {
    if (lower === word) return [stage, 0];
    if (lower.startsWith(word)) {
      const rest = c.slice(word.length);
      if (/^\d+$/.test(rest)) return [stage, Number(rest)];
      if (/^[a-zA-Z]$/.test(rest)) return [stage, rest.toUpperCase().charCodeAt(0) - 64];
      return [stage, 0];
    }
  }
  return [0, 0];
}
function compareVer(a, b) {
  const A = verParts(a), B = verParts(b);
  if (!A || !B) return String(a).localeCompare(String(b), undefined, { numeric: true });
  for (let i = 0; i < 3; i++) if (A.core[i] !== B.core[i]) return A.core[i] - B.core[i];
  if (A.date !== B.date) return A.date - B.date;
  const ra = chanRank(A.chan), rb = chanRank(B.chan);
  return (ra[0] - rb[0]) || (ra[1] - rb[1]);
}

/* Update sources: GitHub is built in; plugins (e.g. the Gitee mirror plugin)
   can add their own via OTD.registerUpdateSource(). All sources are tried in
   order with a timeout; the highest version found wins. */
let updateSources = [
  {
    id: "github",
    label: "GitHub",
    async fetchLatest() {
      const r = await fetch("https://api.github.com/repos/brook-hum/opencode-token-daily/releases/latest", { cache: "no-store" });
      if (r.status === 404) return { version: "", url: "" };
      if (!r.ok) throw new Error("HTTP " + r.status);
      const rel = await r.json();
      const v = String(rel.tag_name || "").replace(/^[vV]/, "v");
      if (!v) throw new Error("no tag");
      return { version: v, url: rel.html_url || "" };
    },
  },
];

async function checkUpdate() {
  const resEl = $("updateResult");
  const linkWrap = $("updateLinkWrap");
  const link = $("updateLink");
  const current = (profile.version || "").replace(/^[vV]/, "v");
  resEl.className = "update-result";
  resEl.textContent = t("checkingUpdate");
  linkWrap.style.display = "none";
  const results = [];
  const errors = [];
  for (const src of updateSources) {
    try {
      const latest = await Promise.race([
        Promise.resolve().then(() => src.fetchLatest()),
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 9000)),
      ]);
      if (!latest || !latest.version) {
        results.push({ src, version: current, url: "" }); // reachable, nothing newer published
      } else {
        results.push({ src, version: latest.version, url: latest.url || "" });
      }
    } catch (e) {
      errors.push(src.label + " " + e.message);
    }
  }
  if (!results.length) {
    resEl.className = "update-result error";
    resEl.textContent = tf("updateError", { e: errors.join(" / ") || "?" });
    return;
  }
  results.sort((a, b) => compareVer(b.version, a.version));
  const best = results[0];
  const isNewer = best.version !== current && compareVer(best.version, current) > 0;
  if (isNewer) {
    resEl.className = "update-result";
    resEl.textContent = tf("updateFound", { v: best.version }) + " · " + best.src.label;
    link.href = best.url || "https://github.com/brook-hum/opencode-token-daily/releases";
    link.textContent = t("updateDownload");
    linkWrap.style.display = "block";
  } else {
    resEl.className = "update-result ok";
    resEl.textContent = tf("updateNone", { v: current }) + " · " + best.src.label;
  }
}

/* ------------------------------ lab (Ultra) ------------------------------ */
let labReleases = [];
let labInstalled = [];
let labListError = "";
let labLoaded = false;
let labBusy = false;
let labRenderedItems = new Map();
const pluginHandles = new Map(); // id -> { deactivate() }

function labEl(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

function pluginText(item, field) {
  const src = item.manifest && item.manifest[field];
  if (typeof src === "string") return src;
  if (src && typeof src === "object") return src[lang] || src.en || src["zh-CN"] || "";
  return item[field] || "";
}

async function labPost(path, body) {
  const res = await apiFetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
}

async function loadLab() {
  const status = $("labStatus");
  if (!labLoaded && status) {
    status.style.display = "block";
    status.className = "lab-status";
    status.textContent = t("labLoading");
  }
  try {
    const res = await (await apiFetch("/api/lab")).json();
    labReleases = res.releases || [];
    labInstalled = res.installed || [];
    labListError = res.ok ? "" : (res.error || "?");
  } catch (e) {
    labListError = e.message;
  }
  labLoaded = true;
  renderLab();
}

function labCard(item) {
  const card = labEl("div", "lab-card" + (item.enabled ? " enabled" : ""));
  card.dataset.id = item.id;
  const head = labEl("div", "lab-card-head");
  const rawName = pluginText(item, "name") || item.id;
  // Release names carry a version suffix; the manifest (once installed) doesn't.
  const dispName = item.manifest ? rawName : rawName.replace(/\s+v\d+(?:\.\d+)+.*$/, "");
  head.appendChild(labEl("div", "lab-name", dispName || item.id));
  const badges = labEl("div", "lab-badges");
  if (item.prerelease) badges.appendChild(labEl("span", "lab-badge beta", t("labBeta")));
  if (item.hasUpdate) badges.appendChild(labEl("span", "lab-badge update", t("labUpdateBadge")));
  if (item.installed) badges.appendChild(labEl("span", "lab-badge inst", t("labInstalled")));
  head.appendChild(badges);
  card.appendChild(head);
  const desc = pluginText(item, "description");
  if (desc) card.appendChild(labEl("p", "lab-desc", desc));
  const meta = labEl("div", "lab-meta");
  const bits = [];
  bits.push("v" + (item.version || item.localVersion || "?"));
  const size = (item.assets || []).reduce((s, a) => s + (a.size || 0), 0);
  if (size) bits.push(size < 1048576
    ? Math.max(1, Math.round(size / 1024)) + " KB"
    : (size / 1048576).toFixed(1) + " MB");
  if (item.publishedAt) bits.push(item.publishedAt.slice(0, 10));
  bits.push(t("labTypeFront"));
  meta.textContent = bits.join(" · ");
  card.appendChild(meta);
  const actions = labEl("div", "lab-actions");
  if (!item.installed) {
    actions.appendChild(labBtn("install", t("labInstall"), true));
  } else {
    if (item.hasUpdate) actions.appendChild(labBtn("install", t("labUpdating"), true));
    actions.appendChild(labBtn(item.enabled ? "disable" : "enable",
      item.enabled ? t("labDisable") : t("labEnable"), !item.hasUpdate));
    actions.appendChild(labBtn("uninstall", t("labUninstall"), false));
  }
  card.appendChild(actions);
  return card;
}

function labBtn(act, label, primary) {
  const b = labEl("button", "button" + (primary ? " button-primary" : " lab-btn-plain"), label);
  b.dataset.act = act;
  b.type = "button";
  return b;
}

function renderLab() {
  const grid = $("labGrid");
  const status = $("labStatus");
  if (!grid) return;
  grid.innerHTML = "";
  labRenderedItems = new Map();
  for (const r of labReleases) labRenderedItems.set(r.id, r);
  for (const inst of labInstalled) {
    if (!labRenderedItems.has(inst.id)) {
      labRenderedItems.set(inst.id, {
        id: inst.id,
        version: inst.version,
        name: "",
        description: "",
        prerelease: false,
        installed: true,
        enabled: inst.enabled,
        localVersion: inst.version,
        hasUpdate: false,
        manifest: inst.manifest,
        offline: true,
      });
    }
  }
  if (status) {
    if (labListError) {
      status.style.display = "block";
      status.className = "lab-status error";
      status.textContent = tf("labError", { e: labListError })
        + (labInstalled.length ? " · " + t("labOffline") : "");
    } else if (!labRenderedItems.size) {
      status.style.display = "block";
      status.className = "lab-status";
      status.textContent = t("labEmpty");
    } else {
      status.style.display = "none";
    }
  }
  for (const item of labRenderedItems.values()) grid.appendChild(labCard(item));
}

/* ---- enable / uninstall confirmation dialog ---- */
let labModalAction = null;
function openLabModal(opts) {
  $("labModalTitle").textContent = opts.title;
  $("labModalLead").textContent = opts.lead;
  const warn = $("labModalWarn");
  warn.textContent = opts.warn || "";
  warn.style.display = opts.warn ? "block" : "none";
  $("labModalOk").textContent = opts.ok;
  $("labModalCancel").textContent = opts.cancel || t("labCancel");
  labModalAction = opts.onOk;
  $("labModal").style.display = "grid";
}
function closeLabModal() {
  $("labModal").style.display = "none";
  labModalAction = null;
}
$("labModalOk").addEventListener("click", () => {
  const fn = labModalAction;
  closeLabModal();
  if (fn) fn();
});
$("labModalCancel").addEventListener("click", closeLabModal);
$("labModalClose").addEventListener("click", closeLabModal);

/* ---- plugin lifecycle ---- */
async function activatePlugin(item) {
  const id = item.id;
  if (pluginHandles.has(id)) return;
  const manifest = item.manifest;
  if (!manifest) throw new Error("manifest missing");
  const entry = (manifest.entry || {}).js;
  if (!entry) throw new Error("entry js missing");
  const css = (manifest.entry || {}).css;
  if (css && !document.querySelector('link[data-plugin="' + id + '"]')) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "/lab/" + id + "/" + css;
    link.dataset.plugin = id;
    document.head.appendChild(link);
  }
  const mod = await import("/lab/" + id + "/" + entry + "?v=" + encodeURIComponent(manifest.version || "0")
    + "&t=" + encodeURIComponent(String(item.installedAt || Date.now())));
  if (typeof mod.activate !== "function") throw new Error("activate() missing");
  const handle = await mod.activate(OTD);
  pluginHandles.set(id, handle && typeof handle === "object" ? handle : {});
}

async function deactivatePlugin(id) {
  const handle = pluginHandles.get(id);
  if (handle) {
    try { if (typeof handle.deactivate === "function") await handle.deactivate(); }
    catch (e) { console.error("plugin deactivate error:", id, e); }
  }
  pluginHandles.delete(id);
  document.querySelectorAll('link[data-plugin="' + id + '"]').forEach((n) => n.remove());
}

async function doLabAction(act, item) {
  if (labBusy) return;
  labBusy = true;
  try {
    const res = await labPost("/api/lab/" + act, { id: item.id, version: item.version });
    if (!res.ok) throw new Error(res.error || "?");
    if (act === "enable") {
      await activatePlugin(item);
      toast(t("toastEnabled"));
    } else if (act === "disable") {
      await deactivatePlugin(item.id);
      toast(t("toastDisabled"));
    } else if (act === "uninstall") {
      await deactivatePlugin(item.id);
      toast(t("toastUninstalled"));
    } else if (act === "install") {
      toast(t("toastInstalled"));
    }
    await loadLab();
  } catch (e) {
    toast(tf("labErr", { e: e.message }));
    if (act === "enable") {
      try { await labPost("/api/lab/disable", { id: item.id }); } catch (err) { /* ignore */ }
    }
    try { await loadLab(); } catch (err) { /* ignore */ }
  } finally {
    labBusy = false;
  }
}

$("labGrid").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-act]");
  if (!btn) return;
  const card = btn.closest(".lab-card");
  const item = card && labRenderedItems.get(card.dataset.id);
  if (!item) return;
  const act = btn.dataset.act;
  if (act === "enable") {
    openLabModal({
      title: t("labConfirmTitle"),
      lead: tf("labConfirmLead", { name: pluginText(item, "name") || item.id }),
      warn: t("labConfirmWarn"),
      ok: t("labConfirmOk"),
      onOk: () => doLabAction("enable", item),
    });
  } else if (act === "uninstall") {
    openLabModal({
      title: t("labRemoveTitle"),
      lead: tf("labRemoveLead", { name: pluginText(item, "name") || item.id }),
      ok: t("labRemoveOk"),
      onOk: () => doLabAction("uninstall", item),
    });
  } else {
    doLabAction(act, item);
  }
});

async function activateEnabledPlugins() {
  for (const inst of labInstalled.filter((i) => i.enabled)) {
    try {
      await activatePlugin(inst);
    } catch (e) {
      console.error("plugin activation failed:", inst.id, e);
      try { await labPost("/api/lab/disable", { id: inst.id }); } catch (err) { /* ignore */ }
      inst.enabled = false;
      toast(tf("labErr", { e: inst.id + ": " + e.message }));
    }
  }
}

async function initLabRuntime() {
  try { await loadLab(); } catch (e) { /* list errors surface in the UI */ }
  await activateEnabledPlugins();
}

$("avatarInput").addEventListener("change", (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  if (file.size > 4 * 1024 * 1024) { toast(t("toastImageTooLarge")); return; }
  const reader = new FileReader();
  reader.onload = () => { draftAvatar = reader.result; setAvatar($("settingsAvatar"), draftAvatar, profile.username); };
  reader.readAsDataURL(file);
});
$("removeAvatar").addEventListener("click", () => {
  draftAvatar = ""; setAvatar($("settingsAvatar"), "", profile.username);
});

$("modelRangeToggle").addEventListener("click", (e) => {
  const btn = e.target.closest(".seg"); if (!btn) return;
  currentModelRange = btn.dataset.range;
  $("modelRangeToggle").querySelectorAll(".seg").forEach((b) => b.classList.toggle("active", b === btn));
  renderModels();
});

function setRange(range) {
  currentRange = Number(range);
  ["rangeToggle", "trendRangeToggle"].forEach((id) => {
    const box = $(id);
    if (box) box.querySelectorAll(".seg").forEach((b) => b.classList.toggle("active", Number(b.dataset.range) === currentRange));
  });
  renderHeatmap();
}
$("rangeToggle").addEventListener("click", (e) => {
  const btn = e.target.closest(".seg"); if (btn) setRange(btn.dataset.range);
});
$("trendRangeToggle").addEventListener("click", (e) => {
  const btn = e.target.closest(".seg"); if (btn) setRange(btn.dataset.range);
});

document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeAnnounce(); closeLabModal(); } });

applyI18n();
loadAppearance();
loadProfile();
loadStats(false);
setInterval(() => { if (!document.hidden) loadStats(false); }, 60000);
