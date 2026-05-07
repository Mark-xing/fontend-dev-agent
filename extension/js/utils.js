/**
 * utils.js - Shared utilities, event bus, and namespace
 */
(function() {
  'use strict';

  // Global namespace
  window.FDA = window.FDA || {};

  // ============= Event Bus =============
  const _listeners = {};

  FDA.on = function(event, fn) {
    if (!_listeners[event]) _listeners[event] = [];
    _listeners[event].push(fn);
  };

  FDA.off = function(event, fn) {
    if (!_listeners[event]) return;
    _listeners[event] = _listeners[event].filter(f => f !== fn);
  };

  FDA.emit = function(event, data) {
    if (!_listeners[event]) return;
    _listeners[event].forEach(fn => {
      try { fn(data); } catch(e) { console.error(`[FDA] Event "${event}" handler error:`, e); }
    });
  };

  // ============= Utilities =============

  FDA.escapeHtml = function(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  };

  FDA.copyToClipboard = async function(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;left:-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    }
  };

  FDA.getTime = function() {
    return new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  };

  FDA.$ = function(sel) { return document.querySelector(sel); };
  FDA.$$ = function(sel) { return document.querySelectorAll(sel); };

  // Debounce helper
  FDA.debounce = function(fn, ms) {
    let timer;
    return function(...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), ms);
    };
  };

})();
