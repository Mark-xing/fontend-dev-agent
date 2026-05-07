/**
 * Side Panel - Frontend Dev Agent
 * 完整的 Agent 界面逻辑
 */

// ============= State =============
let port = null;
let connected = false;
let figmaToken = '';
let currentSections = [];
let currentScreenshot = '';
let placements = {}; // { sectionId: figmaFrame }
let figmaFrames = [];
let draggedFrame = null;

// ============= DOM Elements =============
const $messages = document.getElementById('messages');
const $input = document.getElementById('prompt-input');
const $btnSend = document.getElementById('btn-send');
const $btnCapture = document.getElementById('btn-capture');
const $btnSettings = document.getElementById('btn-settings');
const $btnSaveToken = document.getElementById('btn-save-token');
const $inputToken = document.getElementById('input-token');
const $settingsBar = document.getElementById('settings-bar');
const $status = document.getElementById('status');
const $inputMode = document.getElementById('input-mode');
const $figmaOverlay = document.getElementById('figma-overlay');
const $btnCloseOverlay = document.getElementById('btn-close-overlay');
const $btnGenerate = document.getElementById('btn-generate');
const $dropZones = document.getElementById('drop-zones');
const $figmaFramesList = document.getElementById('figma-frames');
const $figmaSubtitle = document.getElementById('figma-subtitle');
const $sectionsPanel = document.getElementById('sections-panel');
const $sectionsList = document.getElementById('sections-list');
const $screenshotPreview = document.getElementById('screenshot-preview');
const $btnCloseSections = document.getElementById('btn-close-sections');

// ============= Init =============
async function init() {
  // Load saved token
  const stored = await chrome.storage.local.get(['figmaToken']);
  if (stored.figmaToken) {
    figmaToken = stored.figmaToken;
  }
  $inputToken.value = figmaToken ? '••••••••••••••••' : '';

  // 直接从 Side Panel 连接 WebSocket（绕过 Background Worker 限制）
  connectWebSocket();

  // Add welcome message
  addMessage('system', '🚀 Frontend Dev Agent 已启动\n\n输入 prompt 操作项目文件，或粘贴 Figma 链接进入可视化编排模式。\n\n点击 📷 按钮截取当前页面分析版块。');

  // Bindings
  $input.addEventListener('input', onInputChange);
  $input.addEventListener('keydown', onInputKeydown);
  $btnSend.addEventListener('click', onSubmit);
  $btnCapture.addEventListener('click', onCapture);
  $btnSettings.addEventListener('click', toggleSettings);
  $btnSaveToken.addEventListener('click', saveToken);
  $btnCloseOverlay.addEventListener('click', closeOverlay);
  $btnGenerate.addEventListener('click', onGenerate);
  $btnCloseSections.addEventListener('click', () => $sectionsPanel.classList.add('hidden'));
}

// ============= WebSocket Direct Connection =============
const WS_URL = 'ws://127.0.0.1:3101';
let ws = null;
let reconnectTimer = null;

function connectWebSocket() {
  if (ws && ws.readyState === WebSocket.OPEN) return;

  try {
    ws = new WebSocket(WS_URL);

    ws.onopen = () => {
      connected = true;
      updateStatus();
      addMessage('system', '✅ CLI 后端已连接');
      console.log('[WS] Connected');
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        handleWSMessage(data);
      } catch {
        addMessage('ai', event.data);
      }
    };

    ws.onclose = () => {
      connected = false;
      ws = null;
      updateStatus();
      // 自动重连
      reconnectTimer = setTimeout(connectWebSocket, 3000);
    };

    ws.onerror = (e) => {
      console.error('[WS] Error:', e);
      ws?.close();
    };
  } catch (e) {
    console.error('[WS] Connect failed:', e);
    reconnectTimer = setTimeout(connectWebSocket, 3000);
  }
}

function handleWSMessage(data) {
  switch (data.type) {
    case 'figma:parsed':
      onFigmaParsed(data.data);
      break;
    case 'figma:detail':
      break;
    case 'ai':
      // 模拟打字机效果显示
      typewriterMessage(data.content);
      break;
    case 'ai_start':
      startStreamMessage();
      break;
    case 'ai_delta':
      appendStreamDelta(data.content);
      break;
    case 'ai_end':
      endStreamMessage();
      break;
    case 'system':
    case 'error':
      addMessage(data.type, data.content);
      break;
    default:
      if (data.content) typewriterMessage(data.content);
      break;
  }
}

// 流式消息状态
let streamEl = null;
let streamContent = '';
let typewriterQueue = [];
let typewriterRunning = false;

function startStreamMessage() {
  streamContent = '';
  const time = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  streamEl = document.createElement('div');
  streamEl.className = 'message ai';
  streamEl.innerHTML = `
    <div class="message-header">
      <div class="message-icon ai">🤖</div>
      <span class="message-label">Agent</span>
      <span class="message-time">${time}</span>
    </div>
    <div class="message-content streaming"></div>
  `;
  $messages.appendChild(streamEl);
  $messages.scrollTop = $messages.scrollHeight;
}

function appendStreamDelta(text) {
  if (!streamEl) startStreamMessage();
  streamContent += text;
  const contentEl = streamEl.querySelector('.message-content');
  if (contentEl) {
    contentEl.textContent = streamContent;
    $messages.scrollTop = $messages.scrollHeight;
  }
}

function endStreamMessage() {
  if (streamEl) {
    const contentEl = streamEl.querySelector('.message-content');
    if (contentEl) {
      contentEl.textContent = streamContent;
      contentEl.classList.remove('streaming');
    }
    streamEl = null;
    streamContent = '';
  }
}

/**
 * 模拟打字机效果：收到完整文本，按字符延迟显示
 */
function typewriterMessage(fullText) {
  if (!fullText) return;

  // 创建消息气泡
  startStreamMessage();
  const targetEl = streamEl;
  const contentEl = targetEl.querySelector('.message-content');

  let i = 0;
  // 速度：根据文本长度动态调整，最快 8ms/字，最慢 30ms/字
  const speed = Math.max(8, Math.min(30, 800 / fullText.length));

  function tick() {
    if (i >= fullText.length) {
      contentEl.textContent = fullText;
      contentEl.classList.remove('streaming');
      streamEl = null;
      streamContent = '';
      return;
    }
    // 一次显示 1-3 个字符（中文字符通常一次一个，英文可以多个）
    const step = /[\x00-\x7F]/.test(fullText[i]) ? 2 : 1;
    i = Math.min(i + step, fullText.length);
    contentEl.textContent = fullText.substring(0, i);
    $messages.scrollTop = $messages.scrollHeight;
    setTimeout(tick, speed);
  }

  tick();
}

function sendToServer(msg) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
    return true;
  }
  return false;
}

// Keep background alive for capture functionality
function connectToBackground() {
  try {
    port = chrome.runtime.connect({ name: 'sidepanel' });
    port.onDisconnect.addListener(() => { port = null; });
  } catch (e) {
    // Background not available, ok for WS-direct mode
  }
}

// ============= Status =============
function updateStatus() {
  $status.className = `status ${connected ? 'connected' : 'disconnected'}`;
  $status.querySelector('span').textContent = connected ? 'CLI 已连接' : '离线';
}

// ============= Messages =============
function addMessage(type, content) {
  const labels = { user: 'You', ai: 'Agent', system: 'System', error: 'Error' };
  const icons = { user: '👤', ai: '🤖', system: 'ℹ️', error: '⚠️' };
  const time = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });

  const el = document.createElement('div');
  el.className = `message ${type}`;
  el.innerHTML = `
    <div class="message-header">
      <div class="message-icon ${type}">${icons[type]}</div>
      <span class="message-label">${labels[type]}</span>
      <span class="message-time">${time}</span>
    </div>
    <div class="message-content">${escapeHtml(content)}</div>
  `;
  $messages.appendChild(el);
  $messages.scrollTop = $messages.scrollHeight;
}

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ============= Input =============
const FIGMA_RE = /https?:\/\/([\w.-]+\.)?figma\.com\/(file|design|proto)\/[\w-]+/i;

function onInputChange() {
  const val = $input.value.trim();
  $btnSend.disabled = !val;

  const isFigma = FIGMA_RE.test(val);
  $inputMode.className = `input-mode ${isFigma ? 'figma' : ''}`;
  $btnSend.className = `btn-send ${isFigma ? 'figma' : ''}`;

  // Auto-resize
  $input.style.height = 'auto';
  $input.style.height = Math.min($input.scrollHeight, 100) + 'px';
}

function onInputKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    onSubmit();
  }
}

function onSubmit() {
  const val = $input.value.trim();
  if (!val) return;

  if (FIGMA_RE.test(val)) {
    handleFigmaUrl(val);
  } else {
    addMessage('user', val);
    sendToServer({ type: 'command', content: val });
  }

  $input.value = '';
  $input.style.height = 'auto';
  $btnSend.disabled = true;
  $inputMode.className = 'input-mode';
}

// ============= Figma =============
function handleFigmaUrl(url) {
  const match = url.match(/figma\.com\/(file|design)\/([a-zA-Z0-9]+)/);
  if (!match) {
    addMessage('error', '无法解析 Figma URL');
    return;
  }

  const fileKey = match[2];
  addMessage('user', url);

  if (!figmaToken) {
    addMessage('system', '⚙️ 请先设置 Figma Token（点击右下角 ⚙️ 按钮）');
    toggleSettings();
    return;
  }

  addMessage('system', '🔍 正在解析 Figma 文件...');
  sendToServer({ type: 'figma:parse', fileKey, token: figmaToken });
}

function onFigmaParsed(data) {
  figmaFrames = data.frames;
  $figmaSubtitle.textContent = `${data.fileName} · ${data.frames.length} 个版块`;

  // 如果已有 sections（之前截过图），直接展示 overlay
  if (currentSections.length > 0) {
    showOverlay();
  } else {
    // 先截图分析，再展示
    addMessage('system', '📸 正在截取当前页面分析版块...');
    chrome.runtime.sendMessage({ type: 'capture' }, (response) => {
      if (response?.screenshot) onScreenshot(response.screenshot);
      if (response?.sections) onSections(response.sections);
    });
    // 等 sections 回来后自动 showOverlay
    waitForSectionsAndShow = true;
  }
}

let waitForSectionsAndShow = false;

// ============= Capture =============
function onCapture() {
  addMessage('system', '📸 截取当前页面...');
  // 截图需要走 background（只有 service worker 有 captureVisibleTab 权限）
  chrome.runtime.sendMessage({ type: 'capture' }, (response) => {
    if (response?.screenshot) {
      onScreenshot(response.screenshot);
    }
    if (response?.sections) {
      onSections(response.sections);
    }
    if (response?.error) {
      addMessage('error', response.error);
    }
  });
}

function onScreenshot(dataUrl) {
  currentScreenshot = dataUrl;
  $screenshotPreview.innerHTML = `<img src="${dataUrl}" alt="页面截图">`;
}

function onSections(sections) {
  currentSections = sections;
  renderSectionsList();
  $sectionsPanel.classList.remove('hidden');
  addMessage('system', `✅ 识别到 ${sections.length} 个页面版块`);

  if (waitForSectionsAndShow && figmaFrames.length > 0) {
    waitForSectionsAndShow = false;
    showOverlay();
  }
}

function renderSectionsList() {
  $sectionsList.innerHTML = currentSections.map((s, i) => `
    <div class="section-item">
      <span>${i + 1}.</span>
      <span>${s.name}</span>
      <span class="section-item-tag">&lt;${s.tag}&gt;</span>
    </div>
  `).join('');
}

// ============= Overlay (Drag & Drop) =============
function showOverlay() {
  placements = {};
  renderDropZones();
  renderFigmaFrames();
  $figmaOverlay.classList.remove('hidden');
  $btnGenerate.classList.add('hidden');
}

function closeOverlay() {
  $figmaOverlay.classList.add('hidden');
  placements = {};
  draggedFrame = null;
}

function renderDropZones() {
  const sections = currentSections.length > 0 ? currentSections : getDefaultSections();
  $dropZones.innerHTML = sections.map(s => `
    <div class="drop-zone" data-section-id="${s.id}"
         ondragover="handleDragOver(event)"
         ondragleave="handleDragLeave(event)"
         ondrop="handleDrop(event, '${s.id}')">
      <div class="drop-zone-header">
        <div class="drop-zone-info">
          <div class="drop-zone-icon">📍</div>
          <div>
            <div class="drop-zone-name">${s.name}</div>
            <div class="drop-zone-tag">&lt;${s.tag}&gt;</div>
          </div>
        </div>
      </div>
      <div class="drop-zone-placed hidden" data-placed="${s.id}"></div>
    </div>
  `).join('');
}

function renderFigmaFrames() {
  $figmaFramesList.innerHTML = figmaFrames.map(f => `
    <div class="figma-frame ${placements[f.id] ? 'placed' : ''}"
         draggable="true"
         data-frame-id="${f.id}"
         ondragstart="handleDragStart(event, '${f.id}')"
         ondragend="handleDragEnd(event)">
      ${f.thumbnailUrl ? `
        <div class="figma-frame-thumb">
          <img src="${f.thumbnailUrl}" alt="${f.name}">
        </div>
      ` : ''}
      <div class="figma-frame-info">
        <span class="figma-frame-name">${f.name}</span>
        <span class="figma-frame-size">${f.width}×${f.height}</span>
      </div>
    </div>
  `).join('');
}

function getDefaultSections() {
  return [
    { id: 'sec-header', name: 'Header / Navigation', tag: 'header' },
    { id: 'sec-hero', name: 'Hero Area', tag: 'section' },
    { id: 'sec-main', name: 'Main Content', tag: 'main' },
    { id: 'sec-footer', name: 'Footer', tag: 'footer' },
  ];
}

// Drag handlers (global)
window.handleDragStart = function(e, frameId) {
  draggedFrame = figmaFrames.find(f => f.id === frameId);
  e.target.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
};

window.handleDragEnd = function(e) {
  e.target.classList.remove('dragging');
  draggedFrame = null;
};

window.handleDragOver = function(e) {
  e.preventDefault();
  e.currentTarget.classList.add('over');
};

window.handleDragLeave = function(e) {
  e.currentTarget.classList.remove('over');
};

window.handleDrop = function(e, sectionId) {
  e.preventDefault();
  e.currentTarget.classList.remove('over');

  if (!draggedFrame) return;

  placements[sectionId] = draggedFrame;

  // Update UI
  e.currentTarget.classList.add('filled');
  const placedEl = e.currentTarget.querySelector(`[data-placed="${sectionId}"]`);
  if (placedEl) {
    placedEl.classList.remove('hidden');
    placedEl.innerHTML = `🎨 ${draggedFrame.name} <span style="color:var(--text-3);margin-left:auto">${draggedFrame.width}×${draggedFrame.height}</span>`;
  }

  // Mark frame as placed
  const frameEl = document.querySelector(`[data-frame-id="${draggedFrame.id}"]`);
  if (frameEl) frameEl.classList.add('placed');

  // Show generate button
  $btnGenerate.classList.remove('hidden');
  $btnGenerate.querySelector('span').textContent = `生成代码 (${Object.keys(placements).length})`;
};

// ============= Generate =============
function onGenerate() {
  const sections = currentSections.length > 0 ? currentSections : getDefaultSections();
  const instructions = Object.entries(placements).map(([sectionId, frame]) => {
    const section = sections.find(s => s.id === sectionId);
    return `将 Figma "${frame.name}" (${frame.width}x${frame.height}) 放置到页面 "${section?.name || sectionId}" 区域`;
  }).join('\n');

  const cmd = `基于 Figma 文件，执行以下布局操作：\n${instructions}\n\n请根据 Figma 设计元素在对应代码位置生成 React 组件代码。`;

  addMessage('user', cmd);
  sendToServer({ type: 'command', content: cmd });
  closeOverlay();
}

// ============= Settings =============
function toggleSettings() {
  $settingsBar.classList.toggle('hidden');
  if (!$settingsBar.classList.contains('hidden')) {
    $inputToken.focus();
  }
}

async function saveToken() {
  const val = $inputToken.value.trim();
  if (!val || val === '••••••••••••••••') return;

  figmaToken = val;
  await chrome.storage.local.set({ figmaToken: val });
  $inputToken.value = '••••••••••••••••';
  $settingsBar.classList.add('hidden');
  addMessage('system', '✅ Figma Token 已保存');
}

// ============= Start =============
init();
