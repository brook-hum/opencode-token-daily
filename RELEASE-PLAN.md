# v1.0.1-20270101 正式版构建计划

> 目标：从 `beta4` 进入 **正式版**，发布 **Lite / 标准版 / Ultra** 三个独立安装包。
> 决策（已确认）：① 三个独立 exe（构建期常量）② Lite = 概览+日历纯核心 ③ Ultra = 实验室 MVP（前端插件，后端插件下版本）。

---

## M0 · 去 beta 化（版本与文案）　✅ 完成（2026-12-20）

| 项 | 位置 | 改动 |
|---|---|---|
| 版本号 ×5 | `server.py` 文档头 + `VERSION`、`index.html#footerVersion`、README 预览行 + 徽章 | `v1.0.1-20270101beta4` → `v1.0.1-20270101` |
| PREVIEW 角标 | `index.html` `.preview-chip` + `style.css` | 整体移除 |
| 成就介绍 | `app.js` 三语 `achIntro` | 去掉「Beta4 首次引入」，改「根据使用时间与 Token 消耗逐级点亮」 |
| 首次运行公告 | `announceModal` 文案三语 | 换成正式版发布公告：三版本怎么选 / 成就系统 / 设置页 / 动画强化（`octd-seen-version` 值变为正式版 → 老用户自动再看一次） |
| README | 版本路线章节 | 标记正式版已发布 + 三包下载说明 + 实验室仅 Ultra |

## M1 · 三版本体系（EDITION）　✅ 完成（2026-12-20）

> 已验证：`/api/profile.edition` 三版正确；Ultra CSP 含 `gitee.com`/`raw.githubusercontent.com`；导航门禁（实验室仅 Ultra、Lite 仅概览/日历/设置、账户/成就隐藏）CSS+JS 双保险；`setPage` 越权拦截。

**机制**：`server.py` 增加 `EDITION = "standard" | "lite" | "ultra"` 构建期常量，`/api/profile` 返回 `edition`；前端启动时 `document.documentElement.dataset.edition = profile.edition`，CSS 按属性隐藏对应导航/面板，JS 在 `setPage`/`render` 处兜底拦截。

**特性矩阵**：

| 功能 | Lite | 标准 | Ultra |
|---|:--:|:--:|:--:|
| 概览（含区间/构成/趋势） | ✅ | ✅ | ✅ |
| 项目 / 模型页 | ❌ | ✅ | ✅ |
| 日历热力图 | ✅ | ✅ | ✅ |
| 设置 · 外观（主题/主题色/语言） | ✅ | ✅ | ✅ |
| 设置 · 本地账户（头像/用户名） | ❌ | ✅ | ✅ |
| 设置 · 成就系统（20 档） | ❌ | ✅ | ✅ |
| 设置 · 关于与检查更新 | ✅ | ✅ | ✅ |
| 云 OTD 实验室 | ❌ | ❌ | ✅ |

**构建脚本 `build.ps1`**：循环写入 `edition.py`（server 读取，避免改源文件）→ PyInstaller 打包 → 产物重命名：

```
OpenCodeTokenDaily-Lite-v1.0.1-20270101.zip
OpenCodeTokenDaily-Standard-v1.0.1-20270101.zip
OpenCodeTokenDaily-Ultra-v1.0.1-20270101.zip
```

（三包内 exe 同名 `OpenCodeTokenDaily.exe`，解压即用，与 beta4 习惯一致。）

## M2 · 云 OTD 实验室 MVP 后端（Ultra）　✅ 完成（2026-12-20）

依 `LAB-DESIGN.md` §4/§5/§8，前端插件子集：

- `GET /api/lab`：代理 GitHub `brook-hum/opencode-token-daily-lab` Releases（allowlist 写死、10 分钟缓存），与 `registry.json` 合并返回（离线时仍返回本地已装清单）
- `POST /api/lab/install|enable|disable|uninstall`：下载（≤50MB）→ SHA-256 + 逐文件哈希钉扎 → zip-slip 防护 → 解压 `~/.opencode-token-daily/lab/<id>/`；`registry.json` 服务端独占写入；**启用前逐文件完整性复核**
- `GET /lab/<id>/<file>`：静态暴露已安装插件文件（同源，`script-src 'self'` 无需放宽）
- ✅ lab 仓库已创建：`brook-hum/opencode-token-daily-lab`（gh CLI 网页授权），首发 5 插件 Release（tag 规范 `<id>-v<ver>`，zip 根含 manifest.json）

## M3 · 实验室 MVP 前端（Ultra）　✅ 完成（2026-12-20）

- 导航第 6 项「实验室」（`data-edition="ultra"` 门禁）
- `#page-lab`：卡片流（三语名/版本/类型/大小/内测与更新角标、GitHub 不可达时降级显示本地已装）、启用/卸载确认弹窗（权限声明 + 代码执行警告）
- 插件运行时：启动时与 enable 后动态 `import()` 加载（仅 enabled）；`OTD` = `on/off/emit/t/tf/toast/api/el/registerUpdateSource/unregisterUpdateSource/latestStats`；deactivate 清理；加载失败自动 disable + 提示
- `checkUpdate` 重构为**多更新源注册表**（GitHub 内置，插件可注册 Gitee 等镜像源，取最高版本、显示来源标签）
- i18n 三语 30+ 键；`setPage("lab")`、`stats/lang/appearance` 事件总线挂钩
- ✅ 已用测试插件跑通：列表→下载→确认→启用→生效→停用→卸载→重启自动加载，console 0 错误

## M4 · 三连构建与发布　✅ 完成（2026-12-20）

1. `node --check` + `py_compile` + `octd_check.js`（82/82：版本一致性 / 去 beta / i18n 148 键 ×3 / edition 门禁 / 实验室接线 / 插件 manifest）
2. 同步两份副本 → `build.ps1` 三连打包 → 三个 zip（各 ~9.84 MB）
3. GitHub Release `v1.0.1-20270101`：三资产 + 说明文案（三版怎么选、Lite/标准/Ultra 差异表）
4. 实机验证：三版分别启动 → `/api/profile` 版本与 edition 正确；Lite 导航门禁浏览器实测；Ultra 实验室 5 插件全流程实测

## 发布后的既定义务

更新检查发现正式版时，**先向本机用户解释 Lite / 标准版 / Ultra 三个版本的差异，让用户选定再下载**（对话里完成，不自动推包）。

## 验收清单（2026-12-20 全部通过）

- [x] 三包 zip 各自解压双击可用，`/api/profile` → `v1.0.1-20270101` + 正确 edition（Lite=lite / Standard=standard / Ultra=ultra，实机启动验证）
- [x] Lite：导航仅 概览/日历/设置，设置仅 外观+语言+关于；无成就/账户/项目/模型痕迹（浏览器实测；`setPage` 越权拦截有效）
- [x] 标准：与 beta4 功能一致，无 PREVIEW、无 beta 字样（`octd_check.js` 82/82 通过）
- [x] Ultra：实验室可 列表→下载→确认→启用→生效→停用→卸载 全流程（5 个真实插件全部验证；分享卡片 PNG 导出成功）
- [x] 老用户（看过 beta4 公告）升级后能看到正式版公告（`octd-seen-version` 按版本号比较）
- [x] beta4 用户点检查更新 → 「发现新版本」+ 下载链接指向正式版 Release（`releases/latest` 已返回 `v1.0.1-20270101`；`compareVer` 8/8 单测通过）
- [x] 三语切换下以上全部成立；控制台 0 错误
