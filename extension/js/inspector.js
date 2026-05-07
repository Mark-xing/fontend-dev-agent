/**
 * inspector.js - Element picker, box model (placeholder)
 */
(function() {
  'use strict';

  FDA.inspector = {
    init: function() {
      const panel = FDA.$('#panel-inspector');
      if (panel) {
        panel.innerHTML = `
          <div class="placeholder-panel">
            <div class="placeholder-icon">🔍</div>
            <h3>元素检查器</h3>
            <p>点击顶部 <strong>选取</strong> 按钮或输入 <code>/pick</code> 选择页面元素。</p>
            <div class="placeholder-features">
              <div class="placeholder-feature">
                <span>🎯</span> CSS 选择器
              </div>
              <div class="placeholder-feature">
                <span>📐</span> 盒模型
              </div>
              <div class="placeholder-feature">
                <span>🎨</span> 实时 CSS 编辑
              </div>
            </div>
          </div>
        `;
      }
    },

    startPicker: function() {
      FDA.chat.addMessage('system', '🎯 元素选取功能即将上线！该功能可让你点选页面元素查看样式信息。');
    }
  };

})();
