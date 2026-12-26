# OpenCode Token Daily

> **完全本地的 [OpenCode](https://opencode.ai/) Token 用量统计面板**——统计、存储、展示全部在你的电脑上完成，不联网、不上云。

![version](https://img.shields.io/badge/version-v1.0.1--20270101-blue)
![status](https://img.shields.io/badge/status-stable-brightgreen)
![license](https://img.shields.io/badge/license-MITNC--1.1-red)
![python](https://img.shields.io/badge/python-3.x-green)
![data](https://img.shields.io/badge/data-100%25%20local-brightgreen)
![i18n](https://img.shields.io/badge/i18n-简中%20%7C%20繁中%20%7C%20EN-blueviolet)

> 📌 **当前状态**：`v1.0.1-20270101` 正式版已发布，提供 **Lite / 标准版 / Ultra** 三个安装包（见下方「版本选择」）。

## ✨ 功能亮点

- **📊 四大数据页**：概览（累计/区间/构成/趋势）、项目排行、模型排名、GitHub 风格贡献日历
- **🏆 20 档成就系统**：从「牛刀小试」到「独步天下」，按累计 Token、活跃天数、连续打卡、单日峰值逐级点亮，附「下一个目标」进度条
- **🎨 Material Design 3**：6 种主题色 × 浅色/深色，主题色动态取色（改一个色，全站图表跟着变）、数字滚动、渐变卡片、流畅动效
- **🌏 三语界面**：简体中文 / 繁體中文（香港）/ English 随时切换
- **🖼 本地个性化**：本地头像与用户名（支持中文），只保存在本机
- **🔔 自动更新检查**：一键检查 GitHub Release（Ultra 另有 Gitee 镜像源），发现新版本直接给下载链接
- **🧩 云 OTD 实验室（Ultra）**：应用内插件商店，首发 5 个插件——Gitee 更新源 / 模型价格表 / 数据导出 / 预算警戒线 / 分享卡片，下载即安装、启用需确认

## 📸 界面预览

<!-- TODO 发布前替换为实际截图：① 概览页（浅色）② 暗色主题 ③ 成就系统 ④ 日历热力图 -->

## 📦 版本选择

三个安装包按需选择：

| | **Lite** | **标准版** | **Ultra** |
|---|:---:|:---:|:---:|
| 概览 / 日历热力图 | ✅ | ✅ | ✅ |
| 项目 / 模型页 | ❌ | ✅ | ✅ |
| 成就系统（20 档） | ❌ | ✅ | ✅ |
| 本地账户（头像/用户名） | ❌ | ✅ | ✅ |
| 云 OTD 实验室（插件商店） | ❌ | ❌ | ✅ |
| **适合** | 只想看用量 | **大多数人** | 尝鲜 / 插件玩家 |

> 在 [Releases](https://github.com/brook-hum/opencode-token-daily/releases) 下载对应安装包：`OpenCodeTokenDaily-Lite-*.zip` / `-Standard-*.zip` / `-Ultra-*.zip`。

## 🚀 快速开始

**Windows**：下载 zip 解压，双击 `OpenCodeTokenDaily.exe`（单文件，无需安装 Python），浏览器自动打开 `http://127.0.0.1:8765`。也可以双击 `启动.bat`（需要本机装有 Python 3）。

**macOS / Linux**：

```bash
chmod +x start.sh
./start.sh
```

或者手动运行（需要 Python 3，**零第三方依赖**）：

```bash
python server.py
```

服务只监听 `127.0.0.1`。按 `Ctrl+C` 或关闭窗口即可退出。

## 📊 数据来源与统计口径

- 只读打开 OpenCode 的本地数据库 `~/.local/share/opencode/opencode.db`（`mode=ro`），不会修改 OpenCode 的数据
- 统计基于每条 AI 消息记录的 token 字段；日期按本机时区计算
- `Token 总数 = 输入 + 输出 + 推理 + 缓存读取 + 缓存写入`
- 费用直接取数据库中记录的 `cost` 值

## 🔒 隐私与安全

- **零遥测**：没有服务端、没有账号、没有行为统计，不向任何外部地址发送数据
- **唯一外呼**：检查 GitHub Release 更新（设置页手动触发，可不点）
- **本机闭环**：仅绑定 `127.0.0.1`，API 需要页面内注入的本地随机 Token（Bearer 鉴权），Host/Origin 白名单校验
- **传输加固**：严格 CSP（只允许连接本机与 `api.github.com`）、请求体大小限制、刷新节流、路径穿越防护
- 用户名与头像保存在 `~/.opencode-token-daily/`

## 🛠 技术亮点

- **后端**：纯 Python 标准库 HTTP 服务 + SQLite 只读查询，运行时零第三方依赖
- **前端**：原生 HTML/CSS/JS，零框架、零构建步骤，代码干净适合读
- **样式**：Material Design 3、`color-mix()` 动态主题色、CSS Grid、`prefers-reduced-motion` 无障碍适配
- **字体**：Manrope 自托管，不依赖任何 CDN
- **打包**：PyInstaller 单文件 exe，双击即用
- **版本方案**：`核心版本-日期+渠道后缀`（如 `v1.0.1-20270101beta4`），内置比较器，release > rc > beta > alpha

## 📁 项目结构

```
.
├── server.py                 # 本地后端：只读 SQLite、统计 API、静态服务
├── web/
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   └── fonts/                # 自托管 Manrope 字体
├── 启动.bat                   # Windows 启动器（需 Python）
├── start.sh                  # macOS / Linux 启动器
├── OpenCodeTokenDaily.spec   # PyInstaller 打包配置
├── icon.ico / build_icon.py  # 图标与图标生成脚本
├── LAB-DESIGN.md             # 云 OTD 实验室设计文档（Ultra）
├── RELEASE-PLAN.md           # 正式版构建计划
├── LICENSE                   # MIT + No Capture License (MITNC-1.1)
└── CONTRIBUTING.md
```

## 🗺 路线图

- ✅ **v1.0.1-20270101beta4**——最后一个公测版：UI/动画强化、设置页、20 档成就系统
- ✅ **v1.0.1-20270101 正式版**（当前）——Lite / 标准版 / Ultra 三包发布，Ultra 内置「云 OTD 实验室」MVP
- ✅ **云 OTD 实验室**——独立仓库 [brook-hum/opencode-token-daily-lab](https://github.com/brook-hum/opencode-token-daily-lab) 首发 5 个插件（Gitee 更新源 / 模型价格表 / 数据导出 / 预算警戒线 / 分享卡片），应用内一键下载、确认后启用，详见 [LAB-DESIGN.md](LAB-DESIGN.md)
- 🔜 更多：后端插件、主题扩展、实验室 Gitee 镜像……

## 🤝 贡献

欢迎提交 Issue 和 PR，请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 📄 许可证

[MIT + No Capture License (MITNC-1.1)](LICENSE) © 2026 OpenCode Token Daily contributors

基于 MIT 协议，新增 **No Capture（禁止知识捕获）** 条款：任何实体（含其控制集团）若在公开的第三方作品上训练通用 AI 模型，同时存在以下任一情形——**Asymmetric Research Restriction**（限制公开的科研 / 软件 / 安全 / AI 研究，却对内部模型不设限）或 **Asymmetric VIP Gating**（把前沿模型或能力档位只开放给受邀 / 特权小圈子，而不向公众提供等效能力）——即被列为「排除方」，不获本许可证授权，其文本与数据挖掘权利亦被明确保留；停止相关行为并连续 30 天公开可验证后，前瞻性权利自动恢复。其他任何人仍可按 MIT 风格条款自由使用、修改、再分发与销售。

> 说明：由于限制了特定行为主体，MITNC-1.1 属于 source-available 许可证，而非 OSI 认证的开源许可证；GitHub 会将其显示为 `Other`。许可证全文见 [LICENSE](LICENSE)，上游说明与历史版本见 [the-shop/mitnc](https://github.com/the-shop/mitnc)（上游已将 MITNC-1.0 冻结存档）。
