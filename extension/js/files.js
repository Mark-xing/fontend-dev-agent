/**
 * files.js - File tree browser, git status (placeholder)
 */
(function() {
  'use strict';

  FDA.files = {
    init: function() {
      const panel = FDA.$('#panel-files');
      if (panel) {
        panel.innerHTML = `
          <div class="placeholder-panel">
            <div class="placeholder-icon">📁</div>
            <h3>Project Files</h3>
            <p>Browse your project structure, view files, and track git changes.</p>
            <div class="placeholder-features">
              <div class="placeholder-feature">
                <span>🌳</span> File Tree
              </div>
              <div class="placeholder-feature">
                <span>🔀</span> Git Status
              </div>
              <div class="placeholder-feature">
                <span>📝</span> File Preview
              </div>
            </div>
            <p class="placeholder-hint">Use <code>/files</code> or <code>/git</code> commands</p>
          </div>
        `;
      }
    },

    requestTree: function() {
      FDA.ws.send({ type: 'fs:tree' });
    },

    requestGitStatus: function() {
      FDA.ws.send({ type: 'git:status' });
    }
  };

})();
