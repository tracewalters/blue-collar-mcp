import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const freePort = async () => {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address();
  await new Promise((r) => probe.close(r));
  return port;
};

test('Scottsdale (Tyler EnerGov): permits, fees, holds, inspections and comments through Claude and the dashboard', { timeout: 20000 }, async () => {
  const [port, fake] = [await freePort(), await freePort()];
  const host = 'http://127.0.0.1:' + port;
  const env = { ...process.env, BCMCP_PUBLIC_URL: host, BCMCP_DATA: mkdtempSync(join(tmpdir(), 'bc-scot-')), BCMCP_MASTER_KEY: Buffer.alloc(32, 7).toString('base64'), PORT: String(port), BCMCP_CLAIM_GRACE_MS: '0', BCMCP_FAKE_ENERGOV_PORT: String(fake) };
  const url = execFileSync(process.execPath, ['src/server.ts', 'tenant', 'A'], { env, encoding: 'utf8' }).trim().split('\n').at(-1);
  const proc = spawn(process.execPath, ['--import', './test/fake-energov.mjs', 'src/server.ts'], { env, stdio: ['ignore', 'pipe', 'inherit'] });
  const stop = once(proc, 'exit');
  await once(proc.stdout, 'data');
  const c = new Client({ name: 'x', version: '1' });
  try {
    await c.connect(new StreamableHTTPClientTransport(new URL(url)));
    const call = async (name, args = {}) => c.callTool({ name, arguments: args });
    const data = async (name, args) => JSON.parse((await call(name, args)).content[0].text);
    const link = (await call('open_dashboard')).content[0].text.match(/https?:\/\/\S+/)[0];
    const ck = (await fetch(link, { redirect: 'manual' })).headers.get('set-cookie').split(';')[0];
    const get = async (p) => { const r = await fetch(host + p, { headers: { cookie: ck } }); return { status: r.status, body: await r.json() }; };
    const conn = await fetch(host + '/api/connect', { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json', 'x-bc': '1' }, body: JSON.stringify({ city: 'scottsdale-az', username: 'someone@example.com', password: 'pw' }) });
    assert.equal(conn.status, 200, await conn.text());

    // Permits: status, fees due from the unpaid invoice, holds and reasons.
    const { permits } = await data('list_permits', { city: 'scottsdale-az' });
    assert.equal(permits.length, 4);
    const by = Object.fromEntries(permits.map((p) => [p.id, p]));
    assert.equal(by['UTL-00101-2026'].status, 'expired');
    assert.equal(by['UTL-00101-2026'].feesDue, 7167.7);
    assert.deepEqual(by['UTL-00101-2026'].actions, ['Pay Fees']);
    assert.ok(by['UTL-00101-2026'].alerts.some((a) => /INV-00000042 past due: \$7,167\.70/.test(a)));
    assert.equal(by['UTL-00102-2026'].status, 'inspection_phase');
    assert.deepEqual(by['UTL-00102-2026'].alerts, ['Inspection Not Passed']);
    assert.equal(by['BLMR-00103-2026'].status, 'expired');
    assert.deepEqual(by['BLMR-00103-2026'].alerts, ['Hold: Expired Permit Hold']);
    assert.equal(by['BLMR-00104-2026'].status, 'finaled');
    assert.equal(by['BLMR-00104-2026'].feesDue, 0);
    assert.ok(permits.every((p) => p.address.endsWith('SCOTTSDALE, AZ 85250')));

    // Inspections: 7 closed ones plus 5 still to request, without comments in the list.
    const { inspections } = await data('list_inspections', { city: 'scottsdale-az' });
    const count = (s) => inspections.filter((i) => i.status === s).length;
    assert.deepEqual([inspections.length, count('passed'), count('failed'), count('cancelled'), count('needed')], [12, 2, 4, 1, 5]);
    assert.ok(inspections.every((i) => i.permitId === 'UTL-00102-2026' && i.comments === undefined));

    // Inspector comments, in Claude and on the dashboard.
    const one = await data('get_inspection', { city: 'scottsdale-az', permitId: 'UTL-00102-2026', inspectionId: 'FE-PCM-900006-2026' });
    assert.equal(one.status, 'passed');
    assert.match(one.comments, /TRAFFIC CONTROL PLAN/);
    assert.match(one.notes, /Inspector: Pat Inspector/);
    const d = await get('/api/inspection?city=scottsdale-az&permit=UTL-00102-2026&id=FE-PCM-900006-2026');
    assert.equal(d.status, 200);
    assert.equal(d.body.comments, one.comments);
    assert.equal((await call('get_inspection', { city: 'scottsdale-az', permitId: 'UTL-00101-2026', inspectionId: 'FE-PCM-900006-2026' })).isError, true, 'inspection must belong to the permit');
    const pd = await get('/api/permit?city=scottsdale-az&id=UTL-00102-2026');
    assert.equal(pd.body.inspections.length, 12);

    // Reads only: booking is refused.
    const book = await call('propose_inspection', { city: 'scottsdale-az', permitId: 'UTL-00102-2026', type: 'FE - Paving Inspection', date: '2099-01-05' });
    assert.equal(book.isError, true);
    assert.match(book.content[0].text, /not available yet/);

    // A refused token signs in again once, then the read works.
    await fetch(`http://127.0.0.1:${fake}/fake/revoke`);
    const again = await data('list_permits', { city: 'scottsdale-az', refresh: true });
    assert.equal(again.permits.length, 4);
    assert.equal(again.stale, undefined);
    assert.equal((await (await fetch(`http://127.0.0.1:${fake}/fake/stats`)).json()).logins, 2);
  } finally {
    await c.close().catch(() => {});
    proc.kill();
    await stop;
  }
});
