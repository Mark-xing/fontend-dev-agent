/**
 * ws.js - WebSocket connection management
 */
(function() {
  'use strict';

  const WS_URL = 'ws://127.0.0.1:3101';
  let ws = null;
  let reconnectTimer = null;

  FDA.ws = {
    connected: false,

    connect: function() {
      if (ws && ws.readyState === WebSocket.OPEN) return;

      try {
        ws = new WebSocket(WS_URL);

        ws.onopen = () => {
          FDA.ws.connected = true;
          FDA.emit('ws:connected');
          console.log('[WS] Connected');
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            FDA.emit('ws:message', data);
          } catch {
            FDA.emit('ws:message', { type: 'ai', content: event.data });
          }
        };

        ws.onclose = () => {
          FDA.ws.connected = false;
          ws = null;
          FDA.emit('ws:disconnected');
          reconnectTimer = setTimeout(() => FDA.ws.connect(), 3000);
        };

        ws.onerror = (e) => {
          console.error('[WS] Error:', e);
          ws?.close();
        };
      } catch (e) {
        console.error('[WS] Connect failed:', e);
        reconnectTimer = setTimeout(() => FDA.ws.connect(), 3000);
      }
    },

    send: function(msg) {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(msg));
        return true;
      }
      return false;
    },

    disconnect: function() {
      clearTimeout(reconnectTimer);
      if (ws) ws.close();
    }
  };

})();
