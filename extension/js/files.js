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
            <h3>项目文件</h3>
            <p>浏览项目结构、查看文件、追踪 Git 变更。</p>
            <div class="placeholder-features">
              <div class="placeholder-feature">
                <span>🌳</span> 文件树
              </div>
              <div class="placeholder-feature">
                <span>🔀</span> Git 状态
              </div>
              <div class="placeholder-feature">
                <span>📝</span> 文件预览
              </div>
            </div>
            <p class="placeholder-hint">使用 <code>/files</code> 或 <code>/git</code> 命令</p>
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
