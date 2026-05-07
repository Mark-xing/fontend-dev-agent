# Frontend Dev Agent - Chrome Extension

浏览器端 AI 开发 Agent，支持 Figma 可视化编排 + CLI 代码生成。

## 安装步骤

### 1. 启动本地 CLI 后端

```bash
cd /Users/xiangxingguo/Desktop/fontend-dev-agent
node server/index.js
```

后端会在 `ws://127.0.0.1:3100` 启动 WebSocket 服务。

### 2. 安装 Chrome 扩展

1. 打开 Chrome，访问 `chrome://extensions/`
2. 开启右上角的 **开发者模式**
3. 点击 **加载已解压的扩展程序**
4. 选择目录: `/Users/xiangxingguo/Desktop/fontend-dev-agent/extension`
5. 扩展安装成功后，工具栏会出现 **F** 图标

### 3. 使用

- 点击工具栏 **F** 图标 → 打开侧边栏
- 在侧边栏输入框中：
  - 输入普通 prompt → 发送给 CLI 执行
  - 粘贴 Figma 链接 → 进入可视化编排模式
- 点击 📷 按钮截取当前页面，分析版块结构
- 点击 ⚙️ 设置 Figma Personal Access Token

## 功能

- ✅ Side Panel 侧边栏 UI
- ✅ WebSocket 连接本地 CLI
- ✅ Figma URL 自动检测 + API 解析
- ✅ 当前页面截图 + DOM 版块识别
- ✅ 拖拽 Figma Frame 到页面版块
- ✅ 组装指令发送给 CLI 生成代码
- ✅ Figma Token 本地加密存储

## 架构

```
extension/
├── manifest.json          # Chrome MV3 配置
├── background.js          # Service Worker: WS 桥接 + Figma API + 截图
├── sidepanel.html/css/js  # 侧边栏完整 UI
├── content/
│   ├── content.js         # 页面 DOM 分析 + 版块高亮
│   └── content.css        # 高亮样式
└── icons/                 # 扩展图标
```
