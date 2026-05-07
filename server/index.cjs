const { WebSocketServer } = require('ws');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { parseFileKey, getFileFrames, getFrameThumbnails, getFrameDetail } = require('./figma.cjs');

// 加载 .env
const envPath = path.resolve(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf-8');
  envContent.split('\n').forEach(line => {
    const [key, ...val] = line.split('=');
    if (key && val.length) {
      process.env[key.trim()] = val.join('=').trim();
    }
  });
}

const PORT = 3101;
const DAEMON_HOST = '127.0.0.1';
const DAEMON_PORT = 9527;
const FIGMA_TOKEN = process.env.FIGMA_TOKEN;
const DEFAULT_CWD = process.env.PROJECT_CWD || process.cwd();

if (!FIGMA_TOKEN) {
  console.warn('\u26a0\ufe0f  FIGMA_TOKEN 未配置，Figma 功能不可用');
}

// ============= ACP Client =============

class ACPClient {
  constructor() {
    this.connectionId = null;
    this.sessionId = null;
    this.initialized = false;
    this.requestId = 0;
  }

  /** POST JSON to daemon, return parsed JSON */
  _postJSON(path, data, headers = {}) {
    return new Promise((resolve, reject) => {
      const body = JSON.stringify(data);
      const opts = {
        hostname: DAEMON_HOST, port: DAEMON_PORT, path, method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers }
      };
      const req = http.request(opts, res => {
        let raw = '';
        res.on('data', c => raw += c);
        res.on('end', () => {
          try { resolve(JSON.parse(raw)); }
          catch { resolve(raw); }
        });
      });
      req.on('error', reject);
      req.setTimeout(10000, () => { req.destroy(); reject(new Error('Request timeout')); });
      req.write(body);
      req.end();
    });
  }

  /** POST to ACP endpoint, return SSE stream as Node response object */
  _postSSE(data, onEvent, onDone, onError) {
    const body = JSON.stringify(data);
    const opts = {
      hostname: DAEMON_HOST, port: DAEMON_PORT,
      path: '/api/v1/acp', method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/event-stream',
        'acp-connection-id': this.connectionId
      }
    };

    const req = http.request(opts, res => {
      let buffer = '';
      res.on('data', chunk => {
        buffer += chunk.toString();
        // Parse SSE events
        const parts = buffer.split('\n\n');
        buffer = parts.pop(); // keep incomplete part
        for (const part of parts) {
          if (!part.trim()) continue;
          const lines = part.split('\n');
          let eventType = 'message';
          let eventData = '';
          for (const line of lines) {
            if (line.startsWith('event: ')) eventType = line.slice(7);
            else if (line.startsWith('data: ')) eventData = line.slice(6);
            else if (line === ':ok') continue;
          }
          if (eventData) {
            try {
              const parsed = JSON.parse(eventData);
              onEvent(eventType, parsed);
            } catch {}
          }
        }
      });
      res.on('end', () => {
        // Process any remaining buffer
        if (buffer.trim()) {
          const lines = buffer.split('\n');
          let eventData = '';
          for (const line of lines) {
            if (line.startsWith('data: ')) eventData = line.slice(6);
          }
          if (eventData) {
            try {
              const parsed = JSON.parse(eventData);
              onEvent('message', parsed);
            } catch {}
          }
        }
        onDone();
      });
    });

    req.on('error', err => onError(err));
    req.setTimeout(180000, () => { req.destroy(); onError(new Error('ACP request timeout')); });
    req.write(body);
    req.end();
    return req;
  }

  /** Send a single ACP request and collect all SSE result, also extract sessionId from events */
  _acpRequest(method, params) {
    return new Promise((resolve, reject) => {
      const id = ++this.requestId;
      let result = null;
      let sessionId = null;
      this._postSSE(
        { jsonrpc: '2.0', id, method, params },
        (eventType, data) => {
          if (data.id === id && data.result) result = data.result;
          if (data.id === id && data.error) reject(new Error(data.error.message || 'ACP error'));
          // Extract sessionId from session/update events
          if (data.params?.sessionId && !sessionId) {
            sessionId = data.params.sessionId;
          }
        },
        () => resolve(result || (sessionId ? { sessionId } : null)),
        reject
      );
    });
  }

  /** Connect to daemon and initialize ACP session */
  async connect() {
    if (this.initialized && this.connectionId) return;

    // 1. Connect
    const conn = await this._postJSON('/api/v1/acp/connect', {});
    if (!conn.connectionId) throw new Error('Failed to connect to daemon');
    this.connectionId = conn.connectionId;
    console.log(`🔗 ACP Connected: ${this.connectionId}`);

    // 2. Initialize
    const initResult = await this._acpRequest('initialize', {
      protocolVersion: 1,
      clientInfo: { name: 'fda-chrome-extension', version: '1.0.0' },
      clientCapabilities: {}
    });
    this.initialized = true;
    console.log('✅ ACP Initialized');

    // 3. Create session
    const sessResult = await this._acpRequest('session/new', {
      cwd: DEFAULT_CWD,
      mcpServers: []
    });
    if (sessResult && sessResult.sessionId) {
      this.sessionId = sessResult.sessionId;
    }
    console.log(`📋 Session: ${this.sessionId || 'pending'}`);
  }

  /** Send prompt and stream responses via callback */
  sendPrompt(prompt, onDelta, onPhase, onDone, onError) {
    if (!this.connectionId || !this.initialized) {
      onError(new Error('ACP not connected'));
      return null;
    }

    const id = ++this.requestId;
    let started = false;

    const req = this._postSSE(
      {
        jsonrpc: '2.0', id, method: 'session/prompt',
        params: {
          sessionId: this.sessionId,
          prompt: [{ type: 'text', text: prompt }]
        }
      },
      (eventType, data) => {
        // Handle JSON-RPC response (final result)
        if (data.id === id) {
          if (data.error) {
            onError(new Error(data.error.message || 'Prompt error'));
          }
          // Result means done - end stream if started
          if (data.result) {
            if (started) { onDelta(null, 'end'); started = false; }
          }
          return;
        }

        // Handle session/update notifications
        if (data.method === 'session/update' && data.params) {
          const update = data.params.update;
          if (!update) return;

          const type = update.sessionUpdate;

          // Phase updates
          if (type === 'session_info_update' && update._meta) {
            const phase = update._meta['codebuddy.ai/agentPhase'];
            if (phase) onPhase(phase.phase);
          }

          // Agent message chunk - the actual AI response text
          if (type === 'agent_message_chunk') {
            if (!started) { started = true; onDelta(null, 'start'); }
            if (update.content && update.content.type === 'text' && update.content.text) {
              onDelta(update.content.text, 'delta');
            }
          }

          // Also handle content_delta (fallback for other formats)
          if (type === 'content_delta') {
            if (!started) { started = true; onDelta(null, 'start'); }
            if (update.delta && update.delta.type === 'text') {
              onDelta(update.delta.text, 'delta');
            }
          }

          // Tool use events
          if (type === 'tool_use_start' || type === 'agent_tool_use_start') {
            onPhase('tool:' + (update.name || update.tool_name || 'tool'));
          }
        }
      },
      () => {
        if (started) { onDelta(null, 'end'); started = false; }
        onDone();
      },
      onError
    );

    return req;
  }

  /** Reset connection state for reconnect */
  reset() {
    this.connectionId = null;
    this.sessionId = null;
    this.initialized = false;
  }
}

// ============= Server =============

const acpClient = new ACPClient();
const wss = new WebSocketServer({ port: PORT });

console.log(`🚀 CLI Bridge Server running on ws://127.0.0.1:${PORT}`);
console.log(`📎 Figma Token: ${FIGMA_TOKEN ? '已配置 ✓' : '未配置 ✗'}`);
console.log(`📂 工作目录: ${DEFAULT_CWD}`);
console.log(`🤖 Daemon: http://${DAEMON_HOST}:${DAEMON_PORT}`);

// Connect to daemon on startup
(async () => {
  try {
    await acpClient.connect();
    console.log('🎯 Daemon 连接成功，就绪！');
  } catch (e) {
    console.error('⚠️ Daemon 连接失败，请确保 codebuddy daemon 已启动:', e.message);
    console.error('   运行: codebuddy daemon start');
  }
})();

wss.on('connection', (ws) => {
  console.log('📡 Client connected');

  let currentRequest = null;

  ws.on('message', async (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'command') {
        await handleCommand(ws, msg.content);
      } else if (msg.type === 'figma:parse') {
        await handleFigmaParse(ws, msg.url);
      } else if (msg.type === 'figma:detail') {
        await handleFigmaDetail(ws, msg.fileKey, msg.nodeId);
      } else if (msg.type === 'abort') {
        if (currentRequest) {
          currentRequest.destroy();
          currentRequest = null;
          ws.send(JSON.stringify({ type: 'system', content: '⛔ 已中断' }));
        }
      }
    } catch (e) {
      ws.send(JSON.stringify({ type: 'error', content: `错误: ${e.message}` }));
    }
  });

  ws.on('close', () => {
    console.log('📡 Client disconnected');
    if (currentRequest) {
      currentRequest.destroy();
      currentRequest = null;
    }
  });

  async function handleCommand(ws, prompt) {
    // Abort previous
    if (currentRequest) {
      currentRequest.destroy();
      currentRequest = null;
    }

    // Ensure daemon connection
    if (!acpClient.initialized) {
      try {
        await acpClient.connect();
      } catch (e) {
        ws.send(JSON.stringify({ type: 'error', content: `Daemon 连接失败: ${e.message}\n请运行: codebuddy daemon start` }));
        return;
      }
    }

    try {
      currentRequest = acpClient.sendPrompt(
        prompt,
        // onDelta
        (text, type) => {
          if (ws.readyState !== 1) return; // WebSocket.OPEN
          switch (type) {
            case 'start':
              ws.send(JSON.stringify({ type: 'ai_start' }));
              break;
            case 'delta':
              ws.send(JSON.stringify({ type: 'ai_delta', content: text }));
              break;
            case 'end':
              ws.send(JSON.stringify({ type: 'ai_end' }));
              break;
            case 'full':
              ws.send(JSON.stringify({ type: 'ai', content: text }));
              break;
          }
        },
        // onPhase - no longer sends system messages to client
        (phase) => {
          // Phases are handled silently; streaming UI feedback is via ai_start/ai_delta/ai_end
        },
        // onDone
        () => {
          currentRequest = null;
        },
        // onError
        (err) => {
          currentRequest = null;
          if (ws.readyState === 1) {
            // Try to reconnect on connection errors
            if (err.message.includes('ECONNREFUSED') || err.message.includes('timeout')) {
              acpClient.reset();
              ws.send(JSON.stringify({ type: 'error', content: `Daemon 连接断开: ${err.message}` }));
            } else {
              ws.send(JSON.stringify({ type: 'error', content: `错误: ${err.message}` }));
            }
          }
        }
      );
    } catch (e) {
      ws.send(JSON.stringify({ type: 'error', content: `发送失败: ${e.message}` }));
    }
  }
});

// ============= Figma API =============

async function handleFigmaParse(ws, url) {
  if (!FIGMA_TOKEN) { ws.send(JSON.stringify({ type: 'error', content: 'FIGMA_TOKEN 未配置' })); return; }
  const fileKey = parseFileKey(url);
  if (!fileKey) { ws.send(JSON.stringify({ type: 'error', content: `无法解析 URL: ${url}` })); return; }
  ws.send(JSON.stringify({ type: 'system', content: '🔍 解析 Figma 文件...' }));
  try {
    const { fileName, frames } = await getFileFrames(fileKey, FIGMA_TOKEN);
    const nodeIds = frames.map(f => f.id);
    let thumbnails = {};
    if (nodeIds.length > 0) thumbnails = await getFrameThumbnails(fileKey, nodeIds, FIGMA_TOKEN);
    const result = frames.map(f => ({ ...f, thumbnailUrl: thumbnails[f.id] || '' }));
    ws.send(JSON.stringify({ type: 'figma:parsed', data: { fileKey, fileName, frames: result } }));
    ws.send(JSON.stringify({ type: 'system', content: `✅ "${fileName}" - ${frames.length} 个版块` }));
  } catch (err) {
    ws.send(JSON.stringify({ type: 'error', content: `Figma 错误: ${err.message}` }));
  }
}

async function handleFigmaDetail(ws, fileKey, nodeId) {
  if (!FIGMA_TOKEN) { ws.send(JSON.stringify({ type: 'error', content: 'FIGMA_TOKEN 未配置' })); return; }
  try {
    const detail = await getFrameDetail(fileKey, nodeId, FIGMA_TOKEN);
    ws.send(JSON.stringify({ type: 'figma:detail', data: { nodeId, detail } }));
  } catch (err) {
    ws.send(JSON.stringify({ type: 'error', content: `Frame 错误: ${err.message}` }));
  }
}
