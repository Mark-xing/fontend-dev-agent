/**
 * commands.js - Slash command registry and palette UI
 */
(function() {
  'use strict';

  let $palette = null;
  let $input = null;
  let selectedIndex = 0;
  let filteredCommands = [];
  let visible = false;

  const COMMANDS = [
    { name: 'clear', icon: '🗑', desc: 'Clear chat history', action: () => { FDA.chat.clear(); } },
    { name: 'export', icon: '📤', desc: 'Export chat as Markdown', action: () => { FDA.chat.exportChat(); } },
    { name: 'capture', icon: '📸', desc: 'Screenshot current page', action: () => { FDA.emit('cmd:capture'); } },
    { name: 'help', icon: '❓', desc: 'Show available commands', action: () => {
      FDA.chat.addMessage('system', 'Available commands:\n' + COMMANDS.map(c => `/${c.name} — ${c.desc}`).join('\n'));
    }},
    { name: 'pick', icon: '🎯', desc: 'Pick a page element', action: () => { FDA.emit('cmd:pick'); } },
    { name: 'files', icon: '📁', desc: 'Show file browser', action: () => { FDA.emit('tab:switch', 'files'); } },
    { name: 'git', icon: '🔀', desc: 'Show git status', action: () => { FDA.emit('cmd:git'); } },
    { name: 'figma', icon: '🎨', desc: 'Parse Figma URL', action: null }, // Handled by input
  ];

  function createPalette() {
    $palette = document.createElement('div');
    $palette.className = 'cmd-palette hidden';
    $palette.id = 'cmd-palette';
    // Insert before input area
    const inputArea = FDA.$('.input-area');
    if (inputArea) inputArea.parentNode.insertBefore($palette, inputArea);
  }

  function renderPalette() {
    if (!filteredCommands.length) {
      hide();
      return;
    }
    $palette.innerHTML = filteredCommands.map((cmd, i) => `
      <div class="cmd-item ${i === selectedIndex ? 'selected' : ''}" data-index="${i}">
        <span class="cmd-icon">${cmd.icon}</span>
        <div class="cmd-info">
          <span class="cmd-name">/${cmd.name}</span>
          <span class="cmd-desc">${cmd.desc}</span>
        </div>
      </div>
    `).join('');

    // Click handler
    $palette.querySelectorAll('.cmd-item').forEach(item => {
      item.addEventListener('click', () => {
        const idx = parseInt(item.dataset.index);
        executeCommand(filteredCommands[idx]);
      });
    });
  }

  function show() {
    if (!$palette) createPalette();
    $palette.classList.remove('hidden');
    visible = true;
  }

  function hide() {
    if ($palette) $palette.classList.add('hidden');
    visible = false;
    selectedIndex = 0;
  }

  function executeCommand(cmd) {
    hide();
    if ($input) {
      $input.value = '';
      $input.style.height = 'auto';
      FDA.emit('input:changed');
    }
    if (cmd && cmd.action) {
      cmd.action();
    }
  }

  FDA.commands = {
    init: function() {
      $input = FDA.$('#prompt-input');
      createPalette();
    },

    // Called on each input change
    handleInput: function(value) {
      if (!value.startsWith('/')) {
        hide();
        return false;
      }

      const query = value.slice(1).toLowerCase();
      filteredCommands = COMMANDS.filter(c => c.name.startsWith(query));
      selectedIndex = 0;

      if (filteredCommands.length > 0) {
        show();
        renderPalette();
        return true;
      } else {
        hide();
        return false;
      }
    },

    // Called on keydown in input
    handleKeydown: function(e) {
      if (!visible) return false;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        selectedIndex = (selectedIndex + 1) % filteredCommands.length;
        renderPalette();
        return true;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        selectedIndex = (selectedIndex - 1 + filteredCommands.length) % filteredCommands.length;
        renderPalette();
        return true;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        executeCommand(filteredCommands[selectedIndex]);
        return true;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        hide();
        return true;
      }
      return false;
    },

    isVisible: function() { return visible; },
    hide: hide
  };

})();
