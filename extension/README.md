# GitHub 小红书卡片生成器 · Chrome 插件

网页版（仓库根目录）的 Chrome 扩展版。在 GitHub 逛项目时，点一下插件图标就能识别当前仓库并生成小红书种草卡片（1080×1440 PNG）与发布文案。

## 安装（开发者模式加载）

1. 打开 Chrome，地址栏进入 `chrome://extensions`
2. 右上角打开「开发者模式」
3. 点「加载已解压的扩展程序」，选择本 `extension/` 目录
4. （建议）点插件工具栏的 📌 图钉，把本插件固定在工具栏

Edge 同理：`edge://extensions` → 开发者模式 → 加载解压缩的扩展。

## 使用

- **自动识别**：在 GitHub 项目页（或项目内任意子页面）点插件图标，弹窗会显示「当前项目：owner/repo」，点 **⚡ 生成卡片** → 自动打开工作台、预填地址并直接开始生成。
- **手动粘贴**：任意页面点开插件图标，粘贴项目地址（支持 `https://github.com/owner/repo`、`owner/repo` 等），点 **打开工作台** → 预填地址，自行点「智能生成」。
- **配置 API**：首次使用在工作台右上角「⚙️ 配置 API」填 OpenAI 格式接口（DeepSeek / 硅基流动 / Ollama 等均可）。配置保存在扩展自己的 localStorage，与网页版互不影响。
- 卡片编辑、10 套样式切换、导出 PNG / 复制图片与网页版完全一致。

## 权限说明（最小化）

| 权限 | 用途 |
| --- | --- |
| `activeTab` | 仅在你点击插件图标时读取当前标签页地址，用于识别 GitHub 仓库 |
| `host_permissions: api.github.com` | 读取仓库信息与 README |

不注入任何页面脚本、不上传任何数据；AI 调用直连你配置的接口。

## 目录结构与同步

```
extension/
├── manifest.json          # MV3 清单
├── popup.html / popup.js  # 工具栏弹窗（自动识别 + 手动粘贴）
├── index.html             # 工作台（网页版裁剪版：本地 html2canvas、本地图标）
├── css/style.css          # 网页版副本
├── js/*.js                # 网页版副本（app.js 含 ?repo=&auto=1 入口逻辑）
├── lib/html2canvas.min.js # 本地打包（MV3 禁止远程脚本）
└── icons/                 # 16/48/128 图标
```

网页版源码（根目录 `css/`、`js/`）更新后，在仓库根目录运行：

```powershell
.\sync.ps1
```

即可把 css/js 同步进扩展，然后在 `chrome://extensions` 点本插件的「重新加载」生效。`extension/index.html` 为扩展专属（含本地 html2canvas 引用），不会被同步覆盖；`app.js` 的 URL 参数逻辑已合并进根目录源码，网页版无参数时无感知。
