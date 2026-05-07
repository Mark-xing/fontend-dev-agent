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
            <h3>Element Inspector</h3>
            <p>Click the <strong>Pick</strong> button in the header or use <code>/pick</code> to select a page element.</p>
            <div class="placeholder-features">
              <div class="placeholder-feature">
                <span>🎯</span> CSS Selector
              </div>
              <div class="placeholder-feature">
                <span>📐</span> Box Model
              </div>
              <div class="placeholder-feature">
                <span>🎨</span> Live CSS Edit
              </div>
            </div>
          </div>
        `;
      }
    },

    startPicker: function() {
      // Will be implemented in next sprint
      FDA.chat.addMessage('system', '🎯 Element picker coming soon! This feature will let you click page elements to inspect their styles.');
    }
  };

})();
