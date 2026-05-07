/**
 * chat.js - Message rendering, Markdown, streaming, copy, retry
 */
(function() {
  'use strict';

  let $messages = null;
  let streamEl = null;
  let streamContent = '';
  let lastUserPrompt = '';
  let renderTimer = null;

  // Configure marked
  function setupMarked() {
    if (typeof marked !== 'undefined') {
      marked.setOptions({
        breaks: true,
        gfm: true
      });
    }
  }

  function renderMarkdown(text) {
    if (!text) return '';
    if (typeof marked !== 'undefined') {
      try { return marked.parse(text); } catch {}
    }
    return FDA.escapeHtml(text).replace(/\n/g, '<br>');
  }

  // Apply syntax highlighting to code blocks after rendering
  function highlightCode(container) {
    if (typeof hljs === 'undefined') return;
    container.querySelectorAll('pre code').forEach(el => {
      try { hljs.highlightElement(el); } catch {}
    });
  }

  // Inject copy buttons into code blocks
  function injectCodeCopyButtons(container) {
    container.querySelectorAll('pre').forEach(pre => {
      if (pre.querySelector('.btn-copy-code')) return;
      const btn = document.createElement('button');
      btn.className = 'btn-copy-code';
      btn.textContent = 'Copy';
      btn.onclick = async () => {
        const code = pre.querySelector('code')?.textContent || pre.textContent;
        await FDA.copyToClipboard(code);
        btn.textContent = 'Copied!';
        btn.classList.add('copied');
        setTimeout(() => { btn.textContent = 'Copy'; btn.classList.remove('copied'); }, 2000);
      };
      pre.style.position = 'relative';
      pre.appendChild(btn);
    });
  }

  // Add action buttons (copy message, retry) to AI messages
  function injectMessageActions(msgEl, rawContent) {
    const actions = document.createElement('div');
    actions.className = 'message-actions';
    actions.innerHTML = `
      <button class="btn-action btn-copy-msg" title="Copy message">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
        <span>Copy</span>
      </button>
      <button class="btn-action btn-retry" title="Retry">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 4v6h6"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
        <span>Retry</span>
      </button>
    `;

    actions.querySelector('.btn-copy-msg').onclick = async () => {
      await FDA.copyToClipboard(rawContent);
      const span = actions.querySelector('.btn-copy-msg span');
      span.textContent = 'Copied!';
      setTimeout(() => { span.textContent = 'Copy'; }, 2000);
    };

    actions.querySelector('.btn-retry').onclick = () => {
      if (!lastUserPrompt) return;
      // Remove this AI message
      msgEl.remove();
      // Abort any in-flight request
      FDA.ws.send({ type: 'abort' });
      // Re-send last prompt
      setTimeout(() => {
        FDA.ws.send({ type: 'command', content: lastUserPrompt });
      }, 100);
    };

    msgEl.appendChild(actions);
  }

  FDA.chat = {
    init: function() {
      $messages = FDA.$('#messages');
      setupMarked();
    },

    addMessage: function(type, content) {
      if (!$messages || !content) return;
      const labels = { user: 'You', ai: 'Agent', system: 'System', error: 'Error' };
      const icons = { user: '👤', ai: '🤖', system: 'ℹ️', error: '⚠️' };
      const time = FDA.getTime();

      const el = document.createElement('div');
      el.className = `message ${type}`;

      let renderedContent;
      if (type === 'ai') {
        renderedContent = renderMarkdown(content);
      } else {
        renderedContent = FDA.escapeHtml(content);
      }

      el.innerHTML = `
        <div class="message-header">
          <div class="message-icon ${type}">${icons[type] || 'ℹ️'}</div>
          <span class="message-label">${labels[type] || type}</span>
          <span class="message-time">${time}</span>
        </div>
        <div class="message-content">${renderedContent}</div>
      `;

      $messages.appendChild(el);
      $messages.scrollTop = $messages.scrollHeight;

      // Inject copy buttons for code blocks in AI messages
      if (type === 'ai') {
        const contentEl = el.querySelector('.message-content');
        highlightCode(contentEl);
        injectCodeCopyButtons(contentEl);
        injectMessageActions(el, content);
      }

      // Track last user prompt for retry
      if (type === 'user') {
        lastUserPrompt = content;
      }
    },

    startStream: function() {
      if (!$messages) return;
      streamContent = '';
      const time = FDA.getTime();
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
    },

    appendDelta: function(text) {
      if (!text) return;
      if (!streamEl) FDA.chat.startStream();
      streamContent += text;

      // Debounced markdown render during streaming
      clearTimeout(renderTimer);
      renderTimer = setTimeout(() => {
        if (!streamEl) return;
        const contentEl = streamEl.querySelector('.message-content');
        if (contentEl) {
          contentEl.innerHTML = renderMarkdown(streamContent);
          highlightCode(contentEl);
          injectCodeCopyButtons(contentEl);
          $messages.scrollTop = $messages.scrollHeight;
        }
      }, 100);

      // Immediate plain text update for fast feedback between markdown renders
      const contentEl = streamEl.querySelector('.message-content');
      if (contentEl && contentEl.children.length === 0) {
        contentEl.textContent = streamContent;
        $messages.scrollTop = $messages.scrollHeight;
      }
    },

    endStream: function() {
      clearTimeout(renderTimer);
      if (streamEl) {
        const contentEl = streamEl.querySelector('.message-content');
        if (contentEl) {
          contentEl.innerHTML = renderMarkdown(streamContent);
          contentEl.classList.remove('streaming');
          highlightCode(contentEl);
          injectCodeCopyButtons(contentEl);
        }
        injectMessageActions(streamEl, streamContent);
        streamEl = null;
        streamContent = '';
        $messages.scrollTop = $messages.scrollHeight;
      }
    },

    typewriter: function(fullText) {
      if (!fullText || !$messages) return;
      FDA.chat.startStream();
      const targetEl = streamEl;
      const contentEl = targetEl.querySelector('.message-content');

      let i = 0;
      const speed = Math.max(8, Math.min(30, 800 / fullText.length));

      function tick() {
        if (i >= fullText.length) {
          contentEl.innerHTML = renderMarkdown(fullText);
          contentEl.classList.remove('streaming');
          highlightCode(contentEl);
          injectCodeCopyButtons(contentEl);
          injectMessageActions(targetEl, fullText);
          streamEl = null;
          streamContent = '';
          return;
        }
        const step = /[\x00-\x7F]/.test(fullText[i]) ? 2 : 1;
        i = Math.min(i + step, fullText.length);
        contentEl.textContent = fullText.substring(0, i);
        $messages.scrollTop = $messages.scrollHeight;
        setTimeout(tick, speed);
      }
      tick();
    },

    clear: function() {
      if ($messages) $messages.innerHTML = '';
    },

    exportChat: function() {
      if (!$messages) return;
      const messages = [];
      $messages.querySelectorAll('.message').forEach(msg => {
        const label = msg.querySelector('.message-label')?.textContent || '';
        const content = msg.querySelector('.message-content')?.textContent || '';
        const time = msg.querySelector('.message-time')?.textContent || '';
        messages.push(`[${time}] ${label}: ${content}`);
      });
      const text = messages.join('\n\n---\n\n');
      const blob = new Blob([text], { type: 'text/markdown' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fda-chat-${new Date().toISOString().slice(0,10)}.md`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

})();
