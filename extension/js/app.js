/**
 * app.js - Entry point, init, tab management, bindings
 * Loaded last after all modules.
 */
(function() {
  'use strict';

  let $input, $btnSend, $btnCapture, $btnSettings, $btnSaveToken;
  let $inputToken, $settingsBar, $status, $inputMode;

  // ============= Tab Management =============
  function initTabs() {
    const tabs = FDA.$$('.tab-btn');
    const panels = FDA.$$('.tab-panel');

    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.tab;
        switchTab(target);
      });
    });

    // Listen for programmatic tab switches
    FDA.on('tab:switch', switchTab);
  }

  function switchTab(tabId) {
    FDA.$$('.tab-btn').forEach(t => t.classList.toggle('active', t.dataset.tab === tabId));
    FDA.$$('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `panel-${tabId}`));
  }

  // ============= Status =============
  function updateStatus(connected) {
    if (!$status) return;
    $status.className = `status ${connected ? 'connected' : 'disconnected'}`;
    $status.querySelector('span').textContent = connected ? 'Connected' : 'Offline';
  }

  // ============= Input Handling =============
  function onInputChange() {
    const val = $input.value.trim();
    $btnSend.disabled = !val;

    // Slash commands
    if (FDA.commands.handleInput(val)) return;

    // Figma detection
    const isFigma = FDA.figma.isFigmaUrl(val);
    $inputMode.className = `input-mode ${isFigma ? 'figma' : ''}`;
    $btnSend.className = `btn-send ${isFigma ? 'figma' : ''}`;

    // Auto-resize
    $input.style.height = 'auto';
    $input.style.height = Math.min($input.scrollHeight, 100) + 'px';
  }

  function onInputKeydown(e) {
    // Let command palette handle keys first
    if (FDA.commands.handleKeydown(e)) return;

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSubmit();
    }
  }

  function onSubmit() {
    const val = $input.value.trim();
    if (!val) return;

    // Hide command palette
    FDA.commands.hide();

    if (FDA.figma.isFigmaUrl(val)) {
      FDA.figma.handleUrl(val);
    } else if (val.startsWith('/')) {
      // Command not in palette (e.g. /figma <url>)
      FDA.chat.addMessage('system', `Unknown command: ${val}`);
    } else {
      FDA.chat.addMessage('user', val);
      FDA.ws.send({ type: 'command', content: val });
    }

    $input.value = '';
    $input.style.height = 'auto';
    $btnSend.disabled = true;
    $inputMode.className = 'input-mode';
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

    FDA.figma.setToken(val);
    await chrome.storage.local.set({ figmaToken: val });
    $inputToken.value = '••••••••••••••••';
    $settingsBar.classList.add('hidden');
    FDA.chat.addMessage('system', '✅ Figma Token 已保存');
  }

  // ============= WebSocket Message Router =============
  function handleMessage(data) {
    if (!data || !data.type) return;
    switch (data.type) {
      case 'figma:parsed':
        FDA.figma.onParsed(data.data);
        break;
      case 'figma:detail':
        break;
      case 'ai':
        FDA.chat.typewriter(data.content);
        break;
      case 'ai_start':
        FDA.chat.startStream();
        break;
      case 'ai_delta':
        FDA.chat.appendDelta(data.content);
        break;
      case 'ai_end':
        FDA.chat.endStream();
        break;
      case 'system':
      case 'error':
        FDA.chat.addMessage(data.type, data.content);
        break;
      case 'terminal:cmd':
        FDA.terminal.addCommand(data.tool, data.input);
        break;
      case 'terminal:result':
        FDA.terminal.addResult(data.tool, data.output);
        break;
      default:
        if (data.content) FDA.chat.typewriter(data.content);
        break;
    }
  }

  // ============= Main Init =============
  async function init() {
    // Cache DOM
    $input = FDA.$('#prompt-input');
    $btnSend = FDA.$('#btn-send');
    $btnCapture = FDA.$('#btn-capture');
    $btnSettings = FDA.$('#btn-settings');
    $btnSaveToken = FDA.$('#btn-save-token');
    $inputToken = FDA.$('#input-token');
    $settingsBar = FDA.$('#settings-bar');
    $status = FDA.$('#status');
    $inputMode = FDA.$('#input-mode');

    // Init modules
    FDA.chat.init();
    FDA.commands.init();
    FDA.inspector.init();
    FDA.files.init();
    FDA.terminal.init();

    // Init tabs
    initTabs();

    // Load Figma token
    const stored = await chrome.storage.local.get(['figmaToken']);
    if (stored.figmaToken) FDA.figma.setToken(stored.figmaToken);
    $inputToken.value = FDA.figma.getToken() ? '••••••••••••••••' : '';

    // Wire events
    FDA.on('ws:connected', () => {
      updateStatus(true);
      FDA.chat.addMessage('system', '✅ Backend connected');
    });
    FDA.on('ws:disconnected', () => updateStatus(false));
    FDA.on('ws:message', handleMessage);
    FDA.on('settings:toggle', toggleSettings);
    FDA.on('cmd:capture', () => FDA.figma.onCapture());
    FDA.on('cmd:pick', () => FDA.inspector.startPicker());
    FDA.on('input:changed', onInputChange);

    // Bind input
    $input.addEventListener('input', onInputChange);
    $input.addEventListener('keydown', onInputKeydown);
    $btnSend.addEventListener('click', onSubmit);
    $btnCapture.addEventListener('click', () => FDA.figma.onCapture());
    $btnSettings.addEventListener('click', toggleSettings);
    $btnSaveToken.addEventListener('click', saveToken);

    // Figma overlay buttons
    const $btnCloseOverlay = FDA.$('#btn-close-overlay');
    const $btnGenerate = FDA.$('#btn-generate');
    const $btnCloseSections = FDA.$('#btn-close-sections');
    if ($btnCloseOverlay) $btnCloseOverlay.addEventListener('click', () => FDA.figma.closeOverlay());
    if ($btnGenerate) $btnGenerate.addEventListener('click', () => FDA.figma.generate());
    if ($btnCloseSections) $btnCloseSections.addEventListener('click', () => FDA.$('#sections-panel')?.classList.add('hidden'));

    // Connect WebSocket
    FDA.ws.connect();

    // Welcome message
    FDA.chat.addMessage('system', '🚀 Frontend Dev Agent v2.0\n\nType a prompt, paste a Figma link, or use /help for commands.');
  }

  // Start
  init();

})();
