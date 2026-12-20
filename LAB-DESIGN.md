# 云 OTD 实验室（Ultra）设计方案

> 状态：**已实现（Ultra MVP，2026-12-20）**，随 `v1.0.1-20270101` 正式版的 Ultra 包发布；后端插件为后续版本。
> 核心思路：**GitHub 当免费商店后端**——开发者把一个个小功能（内测版）发布为独立 lab 仓库的 Release 资产，用户在应用内的「云 OTD 实验室」点击下载，通过 GitHub API 完成安装。

---

## 1. 总体架构

```
┌─────────────────────┐        发布 Release（资产 zip）       ┌──────────────────────────┐
│  开发者（项目维护者） │ ───────────────────────────────────▶ │ opencode-token-daily-lab │
└─────────────────────┘                                     │  （独立 GitHub 仓库）      │
                                                            └────────────┬─────────────┘
                                                                         │ GET releases/assets
                                                                         ▼
┌──────────────────────────────────────────────────────────────────────────────────────┐
│  Ultra 版应用（127.0.0.1:8765）                                                       │
│                                                                                      │
│  后端 server.py                          前端 web/                                    │
│  ├─ /api/lab            列表（代理+缓存）  ├─ #page-lab  实验室页面（导航第 6 项）        │
│  ├─ /api/lab/install    下载+解压+校验     ├─ 功能卡片：预览图/版本/类型/大小/内测标      │
│  ├─ /api/lab/enable     启用（前端/后端）   ├─ 已安装管理：启用/停用/卸载/更新红点        │
│  ├─ /api/lab/disable    停用               └─ 插件运行时：window.OTD 命名空间           │
│  ├─ /api/lab/uninstall  卸载                                                                  │
│  └─ 插件加载器（importlib，仅 enable 后）                                               │
└──────────────────────────────────────────────────────────────────────────────────────┘
```

**用户视角的三步**：打开实验室 → 看到功能列表（带「内测」标）→ 点下载 → 弹确认 → 启用生效。

---

## 2. lab 仓库规范

仓库名：`opencode-token-daily-lab`（与主仓库分离，主仓库 Releases 保持干净）。

- 每个小功能 = **一个 Release**（可反复发版，tag 即版本号，如 `wordcount-v0.3.0`）
- Release 标题/描述即商店文案；Release 内可挂多张截图（也写进 manifest）
- 资产命名：`<feature-id>-<version>.zip`
- `prerelease: true` 的 Release 在商店里显示**「内测」**角标
- README 即人工审核记录（每个功能说明用途、权限、作者）

### Release 资产结构（zip 内部）

```
wordcount-v0.3.0.zip
├── manifest.json        # 必须，见 §3
├── main.js              # 前端插件入口（type=frontend 时必填）
├── mod.py               # 后端插件入口（type=backend 时必填）
├── style.css            # 可选
└── preview.png          # 可选，商店卡片预览图
```

---

## 3. manifest.json 规范

```jsonc
{
  "schema": 1,                     // manifest 格式版本
  "id": "wordcount",               // 唯一 ID（小写、短横线、发布后不可变）
  "name": { "zh-CN": "字数统计", "zh-HK": "字數統計", "en": "Word Count" },
  "version": "0.3.0",
  "type": "frontend",              // frontend | backend | both
  "entry": { "js": "main.js", "css": "style.css" },      // 前端入口
  "module": "mod",                 // 后端入口模块名（type 含 backend 时）
  "description": { "zh-CN": "…", "zh-HK": "…", "en": "…" },
  "minApp": "1.0.1",               // 兼容的主程序最低版本
  "maxApp": "",                    // 空 = 不限上限
  "permissions": ["stats:read"],   // 声明用到的能力（展示给用户的确认弹窗里）
  "preview": ["preview.png"],
  "homepage": "https://github.com/brook-hum/opencode-token-daily-lab"
}
```

**校验规则**：`id` 匹配 `^[a-z][a-z0-9-]{1,32}$`；`type` 枚举；`entry.js`/`module` 文件必须真实存在；`minApp` 用主程序同款 `compareVer` 比对，不兼容则卡片置灰并说明原因。

---

## 4. API 设计（全部走既有 Bearer Token 鉴权）

| 端点 | 方法 | 说明 |
|---|---|---|
| `/api/lab` | GET | 返回聚合列表：`[{ id, version, type, name, desc, prerelease, size, assets, preview, installed, enabled, localVersion, hasUpdate }]` |
| `/api/lab/install` | POST | `{ id, version }` → 从 lab 仓库下载资产 → SHA-256 记录 → 解压到本地目录 |
| `/api/lab/enable` | POST | `{ id }` → 前端插件：标记可加载；后端插件：动态注册路由/加载模块 |
| `/api/lab/disable` | POST | `{ id }` → 停止加载（后端插件摘除路由，前端插件移除注入节点） |
| `/api/lab/uninstall` | POST | `{ id }` → 删除本地目录与记录 |
| `/api/lab/updates` | GET | 已安装插件的远端新版本探测（复用列表数据，前端打红点） |

- **服务端代理 GitHub**（而非浏览器直连）：可加本地缓存（10 分钟 TTL）、限流、只认 allowlist 仓库，避免把 GitHub 令牌/速率限制暴露给前端。
- GitHub 调用仅两条：`GET /repos/<owner>/<lab-repo>/releases` 与 `GET /repos/.../releases/assets/<id>`（下载资产需 `Accept: application/octet-stream`）。
- 下载单资产上限 **50 MB**；安装失败自动清理半成品目录。

---

## 5. 本地存储布局

```
~/.opencode-token-daily/lab/
├── registry.json               # 已安装清单：id → version / sha256 / fileHashes / enabled / installedAt / tag / manifest
├── wordcount/
│   ├── manifest.json           # 安装时快照（与远端解耦，商店不可篡改本地记录）
│   ├── main.js
│   └── …
└── another-feature/
```

`registry.json` 由**服务端独占写入**（前端只读 API），保证「下载即安装、启用需确认」的语义不被绕过。

---

## 6. 前端插件机制

- **加载方式**：启用后，服务端把 `/lab/<id>/*` 作为静态只读目录暴露；页面用动态
  `import("/lab/<id>/main.js")` 按需加载，样式按需注入 `<link data-plugin="<id>">`。
  同源加载，现有 `script-src 'self'` **无需放宽**。
- **生命周期与 API**：插件 `activate(otd)` 返回句柄，主程序负责停用时清理：

```js
// 插件侧
export function activate(otd) {
  // otd.on(evt, fn)      订阅：stats:updated / page:changed / lang:changed / appearance:changed
  // otd.t(key) / tf()    取 i18n 文案（支持变量替换）
  // otd.toast(msg)       轻量提示
  // otd.api(path, opts)  带 Token 调本机 /api/*
  // otd.el(tag, cls, text)  创建元素的小工具
  // otd.registerUpdateSource({ id, label, fetchLatest })   注册更新源（如 Gitee 镜像）
  // otd.latestStats / otd.version / otd.edition / otd.lang   只读状态
  return { deactivate() { /* 清理 DOM/定时器/订阅 */ } };
}
```

- **卸载/停用**：调用 `deactivate()` → 移除注入的 `<link>` → 断开订阅。
- **失败自愈**：启用或启动加载抛错 → 自动 disable + toast 提示，不拖垮主程序。
- **诚实声明**：前端插件与主程序同源同权，确认弹窗必须写明「该功能可访问你的统计数据」。

## 7. 后端插件机制

- 仅在 `enable` 后由服务端 `importlib` 动态加载 `lab/<id>/mod.py`。
- 插件入口约定：

```python
def register(app):     # app 提供：add_route(method, path, handler)、log()、db_ro()（只读连接）
    ...
def unregister():
    ...
```

- `add_route` 注册的路径强制前缀 `/api/lab-ext/<id>/`，天然隔离、便于整体摘除。
- `db_ro()` 返回**只读** SQLite 连接（复用主程序只读打开方式），插件拿不到写权限。
- 后端插件代码在主进程内运行——确认弹窗必须写明「该功能在本机执行代码」，且**仅启用时加载，停用即摘除**。

## 8. 安全模型（与主程序一脉相承）

1. **仓库 allowlist**：只认 `brook-hum/opencode-token-daily-lab`，配置写死在 server.py，杜绝冒名投毒。
2. **哈希钉扎**：install 时记录资产 SHA-256 与**逐文件哈希**到 `registry.json`，每次启用前逐文件复核，防本地篡改；Release 资产本身由 GitHub 与 tag 唯一性保证。
3. **确认门禁**：下载即安装（落盘为停用态），**启用必须在 UI 弹窗逐项确认**（展示 permissions 声明 + 代码执行警告）。
4. **可逆**：任何插件可一键停用/卸载，出问题不会拖垮主程序（后端插件异常捕获后自动 disable 并提示）。
5. **审计**：`registry.json` 记录 `installedAt/sourceAsset/sha256`，实验室页面可查「装了什么、来自哪个 Release」。
6. CSP / Bearer Token / 127.0.0.1 绑定全部沿用现状，不为实验室放宽。

## 9. 实验室页面（UI）

- 导航第 6 项「实验室 Lab」，仅 Ultra 版可见（`manifest` 或构建开关控制）。
- 卡片流：预览图 + 名称（三语）+ 类型徽标（前端/后端）+ 版本号 + 「内测」角标 + 大小。
- 三个分区：**推荐/全部** · **已安装**（启用开关、更新红点、卸载）· **更新**。
- 启用确认弹窗复用 `#announceModal` 的样式体系（M3 tonal 卡片 + 主色按钮）。
- i18n 新增键约 20 个（`labTitle/labIntro/labInstall/labEnable/labConfirm/labWarn…`），三语齐备。

## 10. 实施阶段（Ultra 版排期）

| 阶段 | 内容 | 产出 |
|---|---|---|
| M1 | lab 仓库建仓 + manifest 规范 + 示例插件 1 个 | 发布流程跑通 |
| M2 | `/api/lab*` 六个端点 + allowlist + 哈希钉扎 | 后端就绪 |
| M3 | 实验室页面 + 下载/启用/停用/卸载全流程 UI | 可用闭环 |
| M4 | 前端插件运行时（`window.OTD`）+ 后端插件加载器 | 双形态支持 |
| M5 | 更新探测/红点/兼容性校验 + 三语文案 | 收尾打磨 |

## 11. 待定问题

- [ ] 插件是否需要**签名校验**（开发者私钥签名 manifest）？M1–M4 先靠 allowlist + SHA-256，签名留给后续加固。
- [ ] 后端插件异常是否需要**沙箱子进程**？当前设计为主进程内 try/except + 自动停用；若插件生态做大再评估 subprocess 隔离。
- [ ] 商店是否需要**搜索/分类**？初期数量 < 20 时线性列表足够。
