// Fixture-backed fake of a Tyler EnerGov portal, loaded into the server with `node --import`.
// Serves the anonymized recordings in test/fixtures/tyler-energov and stands in for the browser sign-in.
// Only the latest token is accepted (a refused token gets a bare 500, like the real portal).
// POST /fake/revoke invalidates it; GET /fake/stats counts sign-ins.
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { energov } from '../src/adapters/tyler-energov.ts';

const fx = (n) => JSON.parse(readFileSync(new URL(`./fixtures/tyler-energov/${n}.json`, import.meta.url), 'utf8'));
const port = Number(process.env.BCMCP_FAKE_ENERGOV_PORT);
const jwt = (n) => ['e30', Buffer.from(JSON.stringify({ n, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url'), 'x'].join('.');
let logins = 0, token = '';

energov.base = () => `http://127.0.0.1:${port}/apps/selfservice`;
energov.signIn = async () => {
  logins++;
  token = `Bearer ${jwt(logins)}`;
  return { authorization: token, tenantid: '1', tenantname: 'fakeprod', 'tyler-tenanturl': 'fakeprod', 'tyler-tenant-culture': 'en-US' };
};

const list = (Result) => ({ Result, Success: true, ErrorMessage: '', StatusCode: 200 });
createServer(async (req, res) => {
  const send = (code, x) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(x)); };
  if (req.url === '/fake/stats') return send(200, { logins });
  if (req.url === '/fake/revoke') { token = 'revoked'; return send(200, {}); }
  if (req.headers.authorization !== token) return send(500, { Message: 'An error has occurred.' });
  let raw = ''; for await (const c of req) raw += c;
  const b = raw ? JSON.parse(raw) : {};
  const path = req.url.replace('/apps/selfservice/api', '');
  if (path === '/energov/mypermits/search/') return send(200, fx('permits'));
  if (path === '/energov/invoice/invoicesElastic') return send(200, fx('invoices'));
  if (path === '/energov/dashboard/my/existinginspections/') return send(200, fx('inspections'));
  if (path === '/energov/inspections/myremaininginspections/') return send(200, fx('remaining'));
  if (path === '/energov/entity/inspections/search/search') {
    const rows = b.IsExistingInspection ? fx('inspections').Result : fx('remaining').Result;
    return send(200, list(rows.filter((r) => r.EntityId === b.EntityId).map((r) => ({ ...r, EntityNumber: '' }))));
  }
  if (path.startsWith('/energov/inspections/getById/')) {
    const d = fx('detail');
    if (path.endsWith(d.Result.InspectionId)) return send(200, d);
    const row = fx('inspections').Result.find((r) => path.endsWith(r.InspectionId));
    return send(200, list(row ? { InspectionId: row.InspectionId, StatusName: row.StatusName, Comment: '' } : null));
  }
  if (path === '/energov/entity/checklist/search') { const c = fx('checklist'); return send(200, list(c.Result.filter((r) => r.EntityId === b.EntityId))); }
  if (path === '/energov/entity/holds//search') { const h = fx('holds'); return send(200, list(h.Result.filter((r) => r.EntityId === b.EntityId))); }
  if (path === '/energov/entity/fees/search/summary') return send(200, list({ TotalFee: 0, TotalUnpaidFee: 0, TotalPaidFee: 0 }));
  send(404, { Message: 'not faked' });
}).listen(port, '127.0.0.1').unref();
