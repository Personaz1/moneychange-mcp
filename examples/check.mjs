const endpoint = 'https://moneychange.es/mcp';
const headers = {
  'content-type': 'application/json',
  'mcp-protocol-version': '2025-06-18',
  accept: 'application/json, text/event-stream',
};

async function rpc(payload) {
  const response = await fetch(endpoint, {
    signal: AbortSignal.timeout(30000),
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${JSON.stringify(body)}`);
  if (body.error) throw new Error(`JSON-RPC ${body.error.code}: ${body.error.message}`);
  return body;
}

const init = await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {
  protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'moneychange-public-check', version: '1.0.0' },
} });
console.log(`initialize: ${init.result?.serverInfo?.name ?? 'ok'} (${init.result?.protocolVersion ?? 'unknown protocol'})`);

const listed = await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
const available = new Set((listed.result?.tools ?? []).map(tool => tool.name));
const { readFile } = await import('node:fs/promises');
const requests = JSON.parse(await readFile(new URL('./requests.json', import.meta.url), 'utf8'));
const calls = requests.map(({params}) => [params.name, params.arguments]);

let failed = 0;
for (const [index, [name, args]] of calls.entries()) {
  try {
    if (!available.has(name)) throw new Error('tool missing from tools/list');
    const reply = await rpc({ jsonrpc: '2.0', id: index + 3, method: 'tools/call', params: { name, arguments: args } });
    if (reply.result?.isError) throw new Error(reply.result.content?.[0]?.text ?? 'tool returned an error');
    console.log(`${name}: PASS`);
  } catch (error) {
    failed += 1;
    console.error(`${name}: FAIL — ${error.message}`);
  }
}
if (failed) process.exitCode = 1;
else console.log(`All ${calls.length} tool checks passed.`);
