/**
 * Background Service Worker
 * - 管理与本地 CLI 后端的 WebSocket 连接
 * - 在 Side Panel 和 Content Script 之间路由消息
 * - 处理 Figma API 调用
 */

const CLI_WS_URL = 'ws://127.0.0.1:3101';
let ws = null;
let wsConnected = false;
let sidePanelPort = null;
let reconnectTimer = null;

// 点击图标 → 打开 Side Panel
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ tabId: tab.id });
});

// Side Panel 设置
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

// 连接 WebSocket 到本地 CLI
function connectWS() {
  if (ws && ws.readyState === WebSocket.OPEN) return;

  try {
    ws = new WebSocket(CLI_WS_URL);

    ws.onopen = () => {
      wsConnected = true;
      broadcastToSidePanel({ type: 'connection', connected: true });
      console.log('[BG] CLI WebSocket connected');
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        broadcastToSidePanel(data);
      } catch {
        broadcastToSidePanel({ type: 'ai', content: event.data });
      }
    };

    ws.onclose = () => {
      wsConnected = false;
      ws = null;
      broadcastToSidePanel({ type: 'connection', connected: false });
      // Auto reconnect
      reconnectTimer = setTimeout(connectWS, 3000);
    };

    ws.onerror = () => {
      ws?.close();
    };
  } catch (e) {
    console.error('[BG] WebSocket error:', e);
    reconnectTimer = setTimeout(connectWS, 3000);
  }
}

// 向 Side Panel 发送消息
function broadcastToSidePanel(message) {
  if (sidePanelPort) {
    sidePanelPort.postMessage(message);
  }
}

// 发送命令到 CLI
function sendToCLI(data) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
    return true;
  }
  return false;
}

// Figma API 请求（从 background 发起，绕过 CORS）
async function figmaAPIRequest(endpoint, token) {
  const res = await fetch(`https://api.figma.com/v1${endpoint}`, {
    headers: { 'X-Figma-Token': token },
  });
  if (!res.ok) {
    throw new Error(`Figma API ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

// 获取 Figma 文件 Frame 列表
async function parseFigmaFile(fileKey, token) {
  const data = await figmaAPIRequest(`/files/${fileKey}?depth=2`, token);
  const page = data.document.children[0];
  const frames = page.children
    .filter(n => n.type === 'FRAME' || n.type === 'SECTION' || n.type === 'COMPONENT_SET')
    .map(f => ({
      id: f.id,
      name: f.name,
      type: f.type,
      width: f.absoluteBoundingBox?.width || 0,
      height: f.absoluteBoundingBox?.height || 0,
    }));

  // 获取缩略图
  if (frames.length > 0) {
    const ids = frames.map(f => f.id).join(',');
    const imgData = await figmaAPIRequest(
      `/images/${fileKey}?ids=${ids}&format=png&scale=0.5`,
      token
    );
    frames.forEach(f => {
      f.thumbnailUrl = imgData.images?.[f.id] || '';
    });
  }

  return { fileName: data.name, frames };
}

// 截取当前标签页
async function captureTab(tabId) {
  const dataUrl = await chrome.tabs.captureVisibleTab(null, {
    format: 'png',
    quality: 80,
  });
  return dataUrl;
}

// 监听来自 Side Panel 的一次性消息（截图等）
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'capture') {
    (async () => {
      try {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tabs[0]) {
          sendResponse({ error: '未找到活动标签页' });
          return;
        }
        const screenshot = await chrome.tabs.captureVisibleTab(null, { format: 'png', quality: 80 });
        
        // 请求 content script 分析 DOM
        let sections = [];
        try {
          const res = await chrome.tabs.sendMessage(tabs[0].id, { type: 'analyze-sections' });
          sections = res?.sections || [];
        } catch (e) {
          // content script 可能未注入
        }
        
        sendResponse({ screenshot, sections });
      } catch (err) {
        sendResponse({ error: err.message });
      }
    })();
    return true; // async response
  }
});

// 监听来自 Side Panel 的连接
chrome.runtime.onConnect.addListener((port) => {
  if (port.name === 'sidepanel') {
    sidePanelPort = port;
    console.log('[BG] Side Panel connected');

    // 发送当前连接状态
    port.postMessage({ type: 'connection', connected: wsConnected });

    // 自动连接 CLI
    connectWS();

    port.onMessage.addListener(async (msg) => {
      try {
        switch (msg.type) {
          case 'command':
            // 转发命令到 CLI
            if (!sendToCLI({ type: 'command', content: msg.content })) {
              port.postMessage({
                type: 'ai',
                content: `[Demo] 收到: "${msg.content}"\n\nCLI 未连接，启动: node server/index.js`,
              });
            }
            break;

          case 'figma:parse': {
            // 解析 Figma 文件
            const token = msg.token;
            const fileKey = msg.fileKey;
            if (!token || !fileKey) {
              port.postMessage({ type: 'error', content: '缺少 Figma token 或 fileKey' });
              break;
            }
            port.postMessage({ type: 'system', content: `🔍 正在解析 Figma 文件...` });
            const result = await parseFigmaFile(fileKey, token);
            port.postMessage({
              type: 'figma:parsed',
              data: { fileKey, ...result },
            });
            port.postMessage({
              type: 'system',
              content: `✅ 解析完成: "${result.fileName}" - ${result.frames.length} 个版块`,
            });
            break;
          }

          case 'capture': {
            // 截取当前页面
            const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tabs[0]) {
              const screenshot = await captureTab(tabs[0].id);
              port.postMessage({ type: 'screenshot', data: screenshot });

              // 向 content script 请求 DOM 分析
              chrome.tabs.sendMessage(tabs[0].id, { type: 'analyze-sections' }, (response) => {
                if (response?.sections) {
                  port.postMessage({ type: 'sections', data: response.sections });
                }
              });
            }
            break;
          }

          case 'reconnect':
            connectWS();
            break;
        }
      } catch (err) {
        port.postMessage({ type: 'error', content: err.message });
      }
    });

    port.onDisconnect.addListener(() => {
      sidePanelPort = null;
      console.log('[BG] Side Panel disconnected');
    });
  }
});
