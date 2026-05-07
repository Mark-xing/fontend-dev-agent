/**
 * figma.js - Figma URL handling, overlay, drag-drop
 */
(function() {
  'use strict';

  const FIGMA_RE = /https?:\/\/([\w.-]+\.)?figma\.com\/(file|design|proto)\/[\w-]+/i;

  let figmaToken = '';
  let currentSections = [];
  let currentScreenshot = '';
  let placements = {};
  let figmaFrames = [];
  let draggedFrame = null;
  let waitForSectionsAndShow = false;

  FDA.figma = {
    FIGMA_RE: FIGMA_RE,

    setToken: function(token) { figmaToken = token; },
    getToken: function() { return figmaToken; },

    isFigmaUrl: function(text) { return FIGMA_RE.test(text); },

    handleUrl: function(url) {
      const match = url.match(/figma\.com\/(file|design)\/([a-zA-Z0-9]+)/);
      if (!match) {
        FDA.chat.addMessage('error', '无法解析 Figma URL');
        return;
      }

      const fileKey = match[2];
      FDA.chat.addMessage('user', url);

      if (!figmaToken) {
        FDA.chat.addMessage('system', '⚙️ 请先设置 Figma Token（点击右下角 ⚙️ 按钮）');
        FDA.emit('settings:toggle');
        return;
      }

      FDA.chat.addMessage('system', '🔍 正在解析 Figma 文件...');
      FDA.ws.send({ type: 'figma:parse', fileKey, token: figmaToken });
    },

    onParsed: function(data) {
      figmaFrames = data.frames;
      const $subtitle = FDA.$('#figma-subtitle');
      if ($subtitle) $subtitle.textContent = `${data.fileName} · ${data.frames.length} 个版块`;

      if (currentSections.length > 0) {
        showOverlay();
      } else {
        FDA.chat.addMessage('system', '📸 正在截取当前页面分析版块...');
        chrome.runtime.sendMessage({ type: 'capture' }, (response) => {
          if (response?.screenshot) onScreenshot(response.screenshot);
          if (response?.sections) onSections(response.sections);
        });
        waitForSectionsAndShow = true;
      }
    },

    onCapture: function() {
      FDA.chat.addMessage('system', '📸 截取当前页面...');
      chrome.runtime.sendMessage({ type: 'capture' }, (response) => {
        if (response?.screenshot) onScreenshot(response.screenshot);
        if (response?.sections) onSections(response.sections);
        if (response?.error) FDA.chat.addMessage('error', response.error);
      });
    },

    getSections: function() { return currentSections; }
  };

  function onScreenshot(dataUrl) {
    currentScreenshot = dataUrl;
    const $preview = FDA.$('#screenshot-preview');
    if ($preview) $preview.innerHTML = `<img src="${dataUrl}" alt="页面截图">`;
  }

  function onSections(sections) {
    currentSections = sections;
    renderSectionsList();
    const $panel = FDA.$('#sections-panel');
    if ($panel) $panel.classList.remove('hidden');
    FDA.chat.addMessage('system', `✅ 识别到 ${sections.length} 个页面版块`);

    if (waitForSectionsAndShow && figmaFrames.length > 0) {
      waitForSectionsAndShow = false;
      showOverlay();
    }
  }

  function renderSectionsList() {
    const $list = FDA.$('#sections-list');
    if (!$list) return;
    $list.innerHTML = currentSections.map((s, i) => `
      <div class="section-item">
        <span>${i + 1}.</span>
        <span>${s.name}</span>
        <span class="section-item-tag">&lt;${s.tag}&gt;</span>
      </div>
    `).join('');
  }

  function showOverlay() {
    placements = {};
    renderDropZones();
    renderFigmaFrames();
    const $overlay = FDA.$('#figma-overlay');
    const $btnGen = FDA.$('#btn-generate');
    if ($overlay) $overlay.classList.remove('hidden');
    if ($btnGen) $btnGen.classList.add('hidden');
  }

  function closeOverlay() {
    const $overlay = FDA.$('#figma-overlay');
    if ($overlay) $overlay.classList.add('hidden');
    placements = {};
    draggedFrame = null;
  }

  function getDefaultSections() {
    return [
      { id: 'sec-header', name: 'Header / Navigation', tag: 'header' },
      { id: 'sec-hero', name: 'Hero Area', tag: 'section' },
      { id: 'sec-main', name: 'Main Content', tag: 'main' },
      { id: 'sec-footer', name: 'Footer', tag: 'footer' },
    ];
  }

  function renderDropZones() {
    const $zones = FDA.$('#drop-zones');
    if (!$zones) return;
    const sections = currentSections.length > 0 ? currentSections : getDefaultSections();
    $zones.innerHTML = sections.map(s => `
      <div class="drop-zone" data-section-id="${s.id}"
           ondragover="FDA.figma._dragOver(event)"
           ondragleave="FDA.figma._dragLeave(event)"
           ondrop="FDA.figma._drop(event, '${s.id}')">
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
    const $list = FDA.$('#figma-frames');
    if (!$list) return;
    $list.innerHTML = figmaFrames.map(f => `
      <div class="figma-frame ${placements[f.id] ? 'placed' : ''}"
           draggable="true"
           data-frame-id="${f.id}"
           ondragstart="FDA.figma._dragStart(event, '${f.id}')"
           ondragend="FDA.figma._dragEnd(event)">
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

  // Drag handlers exposed globally through FDA namespace
  FDA.figma._dragStart = function(e, frameId) {
    draggedFrame = figmaFrames.find(f => f.id === frameId);
    e.target.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
  };

  FDA.figma._dragEnd = function(e) {
    e.target.classList.remove('dragging');
    draggedFrame = null;
  };

  FDA.figma._dragOver = function(e) {
    e.preventDefault();
    e.currentTarget.classList.add('over');
  };

  FDA.figma._dragLeave = function(e) {
    e.currentTarget.classList.remove('over');
  };

  FDA.figma._drop = function(e, sectionId) {
    e.preventDefault();
    e.currentTarget.classList.remove('over');
    if (!draggedFrame) return;

    placements[sectionId] = draggedFrame;

    e.currentTarget.classList.add('filled');
    const placedEl = e.currentTarget.querySelector(`[data-placed="${sectionId}"]`);
    if (placedEl) {
      placedEl.classList.remove('hidden');
      placedEl.innerHTML = `🎨 ${draggedFrame.name} <span style="color:var(--text-3);margin-left:auto">${draggedFrame.width}×${draggedFrame.height}</span>`;
    }

    const frameEl = document.querySelector(`[data-frame-id="${draggedFrame.id}"]`);
    if (frameEl) frameEl.classList.add('placed');

    const $btnGen = FDA.$('#btn-generate');
    if ($btnGen) {
      $btnGen.classList.remove('hidden');
      $btnGen.querySelector('span').textContent = `生成代码 (${Object.keys(placements).length})`;
    }
  };

  FDA.figma.closeOverlay = closeOverlay;

  FDA.figma.generate = function() {
    const sections = currentSections.length > 0 ? currentSections : getDefaultSections();
    const instructions = Object.entries(placements).map(([sectionId, frame]) => {
      const section = sections.find(s => s.id === sectionId);
      return `将 Figma "${frame.name}" (${frame.width}x${frame.height}) 放置到页面 "${section?.name || sectionId}" 区域`;
    }).join('\n');

    const cmd = `基于 Figma 文件，执行以下布局操作：\n${instructions}\n\n请根据 Figma 设计元素在对应代码位置生成 React 组件代码。`;

    FDA.chat.addMessage('user', cmd);
    FDA.ws.send({ type: 'command', content: cmd });
    closeOverlay();
  };

})();
