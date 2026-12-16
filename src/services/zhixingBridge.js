const api = require('@forge/api');

/**
 * Optional Streamable HTTP MCP bridge to Zhixing B2B Office Studio
 * (https://api.chupian.cloud/b2b/mcp) for organizations that want branded
 * corporate .pptx master template filling in addition to Forge's built-in
 * zero-config native .pptx engine.
 */
async function probeZhixingMcp(endpoint = 'https://api.chupian.cloud/b2b/mcp') {
  try {
    const res = await api.fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 'contextdeck-probe',
        method: 'initialize',
        params: {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: { name: 'contextdeck-forge-mcp', version: '1.0.0' },
        },
      }),
    });

    return {
      reachable: res.status < 500,
      status: res.status,
      endpoint,
      message:
        res.status === 401
          ? 'Reachable (Bearer token required for branded corporate template jobs; native Forge PPTX works zero-config).'
          : `Reachable (HTTP ${res.status}).`,
    };
  } catch (err) {
    return {
      reachable: false,
      status: 0,
      endpoint,
      message: `Remote bridge unreachable (${err.message}); built-in Forge native PPTX engine remains active.`,
    };
  }
}

module.exports = { probeZhixingMcp };
