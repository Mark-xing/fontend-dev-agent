/**
 * terminal.js - Terminal output panel (placeholder)
 */
(function() {
  'use strict';

  let $panel = null;
  let $output = null;

  FDA.terminal = {
    init: function() {
      $panel = FDA.$('#panel-terminal');
      if ($panel) {
        $panel.innerHTML = `
          <div class="terminal-container">
            <div class="terminal-header">
              <span class="terminal-title">Terminal Output</span>
              <button class="btn-icon-sm" id="btn-clear-terminal" title="Clear">🗑</button>
            </div>
            <div class="terminal-output" id="terminal-output">
              <div class="terminal-line system">Waiting for AI tool executions...</div>
            </div>
          </div>
        `;
        $output = FDA.$('#terminal-output');
        const btnClear = FDA.$('#btn-clear-terminal');
        if (btnClear) btnClear.onclick = () => FDA.terminal.clear();
      }
    },

    addLine: function(text, type) {
      if (!$output) return;
      const line = document.createElement('div');
      line.className = `terminal-line ${type || ''}`;
      line.textContent = text;
      $output.appendChild(line);
      $output.scrollTop = $output.scrollHeight;
    },

    addCommand: function(tool, input) {
      FDA.terminal.addLine(`$ ${tool}: ${input}`, 'cmd');
    },

    addResult: function(tool, output) {
      FDA.terminal.addLine(output, 'result');
    },

    clear: function() {
      if ($output) $output.innerHTML = '';
    }
  };

})();
