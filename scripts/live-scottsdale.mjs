// Live check of the Scottsdale (Tyler EnerGov) adapter through the real server. Run by hand, not in CI:
//   node --env-file=<file with SCOTTSDALE_USERNAME> --env-file=<file with SCOTTSDALE_PASSWORD> scripts/live-scottsdale.mjs
// Signs in once (one real login), then prints counts and statuses. Never prints the login or tokens.
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const { SCOTTSDALE_USERNAME: username, SCOTTSDALE_PASSWORD: password } = process.env;
if (!username || !password) { console.error('Set SCOTTSDALE_USERNAME and SCOTTSDALE_PASSWORD (use --env-file).'); process.exit(2); }
const probe = createServer().listen(0, '127.0.0.1');
await once(probe, 'listening');
const { port } = probe.address();
await new Promise((r) => probe.close(r));
const host = 'http://127.0.0.1:' + port, data = mkdtempSync(join(tmpdir(), 'bc-live-'));
const env = { ...process.env, SCOTTSDALE_USERNAME: '', SCOTTSDALE_PASSWORD: '', BCMCP_PUBLIC_URL: host, BCMCP_DATA: data, BCMCP_MASTER_KEY: Buffer.alloc(32, 9).toString('base64'), PORT: String(port), BCMCP_CLAIM_GRACE_MS: '0', BCMCP_REFRESH_WAIT_MS: '120000' };
const url = execFileSync(process.execPath, ['src/server.ts', 'tenant', 'Live check'], { env, encoding: 'utf8' }).trim().split('\n').at(-1);
const proc = spawn(process.execPath, ['src/server.ts'], { env, stdio: ['ignore', 'pipe', 'inherit'] });
await once(proc.stdout, 'data');
const c = new Client({ name: 'live', version: '1' });
let failed = false;
try {
  await c.connect(new StreamableHTTPClientTransport(new URL(url)));
  const tool = async (name, args = {}) => { const r = await c.callTool({ name, arguments: args }, undefined, { timeout: 300_000 }); if (r.isError) throw new Error(`${name}: ${r.content[0].text}`); return JSON.parse(r.content[0].text); };
  const link = (await c.callTool({ name: 'open_dashboard', arguments: {} })).content[0].text.match(/https?:\/\/\S+/)[0];
  const ck = (await fetch(link, { redirect: 'manual' })).headers.get('set-cookie').split(';')[0];
  const t0 = Date.now();
  const conn = await fetch(host + '/api/connect', { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-bc': '1' }, body: JSON.stringify({ city: 'scottsdale-az', username, password }) });
  console.log('connect', conn.status, `${Math.round((Date.now() - t0) / 1000)}s`, conn.ok ? '' : await conn.text());
  if (!conn.ok) throw new Error('connect failed');

  const { permits } = await tool('list_permits', { city: 'scottsdale-az' });
  console.log(`permits: ${permits.length}`);
  for (const p of permits) console.log(`  ${p.id}  ${p.status}  fees $${p.feesDue}  ${(p.alerts ?? []).join(' | ')}`);
  const { inspections } = await tool('list_inspections', { city: 'scottsdale-az' });
  const by = inspections.reduce((m, i) => ({ ...m, [i.status]: (m[i.status] ?? 0) + 1 }), {});
  console.log(`inspections: ${inspections.length}`, JSON.stringify(by));
  for (const i of inspections) console.log(`  ${i.permitId}  ${i.id}  ${i.status}  ${i.notes ?? ''}`);
  const withComment = [];
  for (const i of inspections.filter((x) => x.status !== 'needed')) {
    const one = await tool('get_inspection', { city: 'scottsdale-az', permitId: i.permitId, inspectionId: i.id });
    if (one.comments) withComment.push(one.id);
  }
  console.log(`inspections with inspector comments: ${withComment.length} (${withComment.join(', ')})`);
  const dash = await (await fetch(host + '/api/permits?city=scottsdale-az', { headers: { cookie: ck } })).json();
  console.log(`dashboard /api/permits: ${dash.permits.length}, fees due total $${dash.permits.reduce((s, p) => s + p.feesDue, 0)}`);
  const first = permits.find((p) => p.status === 'inspection_phase') ?? permits[0];
  const pd = await (await fetch(host + `/api/permit?city=scottsdale-az&id=${first.id}`, { headers: { cookie: ck } })).json();
  console.log(`dashboard /api/permit ${first.id}: ${pd.inspections.length} inspections`);
} catch (e) { failed = true; console.error('FAIL', e.message); }
finally {
  await c.close().catch(() => {});
  proc.kill();
  rmSync(data, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
