# GitHub → 小红书卡片生成器

输入 GitHub 项目地址，一键读取 README，借助 AI（OpenAI 格式接口）解析出种草文案，
自动填充到小红书风格卡片模板中，支持多种风格切换与 PNG 导出。

**纯前端静态页面**，无需后端，直接用浏览器打开 `index.html` 即可使用；同时提供 **Chrome 插件版**（见 [extension/README.md](extension/README.md)）。

![卡片示例](example.jpg)

## 功能

- ✅ **智能生成**：粘贴项目地址（支持 `https://github.com/owner/repo`、`owner/repo`、`.git` 等格式），点击【✨ 智能生成】自动：
  1. 通过 GitHub API 读取仓库信息（Stars / 语言 / 描述 / 主题标签）与 README 原文
  2. 调用 OpenAI 格式接口（`/chat/completions`）解析出标题、副标题、亮点、一句话总结等结构化文案
  3. 自动填充到卡片模板，全流程状态可见
- ✅ **接口可配置**：右上角【⚙️ 配置 API】弹窗可配置 Base URL / API Key / 模型 / 温度 / GitHub Token，内置 OpenAI、DeepSeek、火山方舟（豆包）、硅基流动、Ollama 预设，支持一键测试连接。所有配置仅保存在本机浏览器 localStorage
- ✅ **10 套卡片风格**：复古杂志（参考 example.jpg）／小红书暖粉／极简黑白／暗夜科技／和纸朱印／头版报纸／波普撞色／终端磷光／极光玻璃／胶片暗房。后 6 套改的是版式（衬线、片孔、网点、扫描线、双框），不只是换色。预览区顶部可按色点快速切换
- ✅ **小红书发布文案同步生成**：AI 解析完成后自动产出笔记标题（≤20字）、正文（种草风）、话题标签，每块一键复制，支持整体复制（可直接编辑后使用）
- ✅ **实时预览 + 导出**：右侧 1080×1440（3:4 小红书首图比例）实时预览，支持导出 PNG、复制图片到剪贴板
- ✅ **手动微调**：所有卡片字段（标题、亮点、引用、页脚等）均可在左侧表单中编辑并实时同步；内容过长自动紧凑排版
- ✅ 草稿自动保存，刷新不丢失

## 使用

1. 用 Chrome / Edge 直接打开 `index.html`（或部署到任意静态服务器）
2. 点击右上角【⚙️ 配置 API】，填写 OpenAI 格式接口信息并保存
   - 接口需允许浏览器跨域（CORS）
   - 火山方舟 Agent Plan 套餐：Base URL 填 `https://ark.cn-beijing.volces.com/api/plan/v3`（其网关暂不允许浏览器直接携带 Authorization 头，如需使用请自建一层本地代理转发）；按量付费平台：填 `/api/v3` 并把模型名换成 `ep-xxx` 接入点 ID
   - 可选填写 GitHub Token，避免匿名 API 限流（60 次/小时）
3. 粘贴项目地址 → 点击【✨ 智能生成】
4. 在左侧微调文案、切换风格 → 【⬇️ 导出 PNG】

## Chrome 插件版

`extension/` 目录是网页版的 Chrome 扩展（MV3）：在 GitHub 逛项目时点一下插件图标，自动识别当前仓库并生成卡片。

1. 打开 `chrome://extensions`，开启「开发者模式」
2. 「加载已解压的扩展程序」，选择本仓库的 `extension/` 目录

详细说明见 [extension/README.md](extension/README.md)。修改根目录 `css/`、`js/` 源码后，运行 `.\sync.ps1` 可同步到扩展。

## 目录结构

```
├── index.html        # 页面入口
├── css/style.css     # 应用界面 + 10 套卡片主题
├── js/github.js      # GitHub API（仓库信息 / README）
├── js/ai.js          # OpenAI 格式接口客户端 + 提示词
├── js/card.js        # 卡片渲染与自适应
├── js/export.js      # html2canvas 导出（多 CDN 兜底）
├── js/app.js         # 主逻辑
├── extension/        # Chrome 插件版
├── sync.ps1          # 网页版源码 → 扩展 同步脚本
└── example.jpg       # 卡片排版参考
```

## 隐私

API Key、GitHub Token 仅存储在本机浏览器 localStorage，页面不含任何统计/上报代码；
请求只发往你配置的 AI 接口与 GitHub 官方 API。

## 许可证

[MIT](LICENSE)
