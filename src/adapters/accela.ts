import type { Credentials, PortalAdapter, Session } from "../adapter.ts";
import type { Inspection, Jurisdiction, Permit } from "../schemas.ts";

/**
 * Accela Citizen Access (ACA), e.g. Mesa at https://aca-prod.accela.com/MESA. One adapter, cities are config:
 * the jurisdiction's baseUrl is the agency root. Plain HTTP, no browser: sign-in is a JSON call
 * (`api/PublicUser/SignIn`), pages are ASP.NET WebForms we read with a cookie jar and `__doPostBack` posts.
 * Reads only. ACA rate-limits hard (HTTP 429), so requests go one at a time with a pause, and 429s back off.
 */
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
type Sess = { cookies: Record<string, string>; user: string; pass: string };
type Page = { url: string; html: string };

// ---- tiny HTTP client: cookie jar, manual redirects (so Set-Cookie on a 302 is kept), polite pacing
const GAP_MS = Number(process.env.BCMCP_ACCELA_GAP_MS ?? 2000);
let chain: Promise<unknown> = Promise.resolve();
const serial = <T>(fn: () => Promise<T>): Promise<T> => { const r = chain.then(fn, fn); chain = r.catch(() => {}); return r; };
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class Client {
  cookies: Record<string, string>;
  constructor(cookies: Record<string, string> = {}) { this.cookies = cookies; }
  async req(url: string, init: { method?: string; form?: Record<string, string>; json?: unknown } = {}): Promise<Page> {
    let u = url, method = init.method ?? (init.form || init.json ? "POST" : "GET");
    let body: string | undefined = init.form ? new URLSearchParams(init.form).toString() : init.json ? JSON.stringify(init.json) : undefined;
    for (let hop = 0, tries = 0; hop < 8; ) {
      await pause(GAP_MS);
      const r = await fetch(u, {
        method, body, redirect: "manual", signal: AbortSignal.timeout(60_000),
        headers: {
          "User-Agent": UA, Accept: init.json ? "application/json" : "text/html,*/*",
          // Posts without Referer and Origin are refused as cross-site request forgery.
          ...(body ? { "Content-Type": init.form ? "application/x-www-form-urlencoded" : "application/json", Referer: u, Origin: new URL(u).origin } : {}),
          Cookie: Object.entries(this.cookies).map(([k, v]) => `${k}=${v}`).join("; "),
        },
      });
      for (const c of r.headers.getSetCookie()) {
        const [kv] = c.split(";"), i = kv.indexOf("=");
        if (i > 0) this.cookies[kv.slice(0, i).trim()] = kv.slice(i + 1).trim();
      }
      if (r.status === 429 && tries++ < 3) { await pause(Number(r.headers.get("retry-after")) * 1000 || 20_000 * tries); continue; }
      if (r.status === 429) throw new Error("The city portal is busy (too many requests). Try again in a few minutes.");
      const loc = r.headers.get("location");
      if (r.status >= 300 && r.status < 400 && loc) { u = new URL(loc, u).href; method = "GET"; body = undefined; hop++; continue; }
      if (r.status >= 400) throw new Error(`The city portal answered ${r.status}.`);
      return { url: u, html: await r.text() };
    }
    throw new Error("The city portal redirected too many times.");
  }
  /** Fires an ASP.NET `__doPostBack(target)` on a page we already have, with all its hidden fields. */
  postBack(p: Page, target: string) {
    return this.req(p.url, { form: { ...hiddenFields(p.html), __EVENTTARGET: target, __EVENTARGUMENT: "" } });
  }
}

// ---- HTML helpers (regex on the server-rendered markup; ACA pages are stable WebForms)
const ent: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export const decode = (s: string) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) =>
  e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ent[e.toLowerCase()] ?? m);
/** Visible text, one line per block, scripts and styles dropped. */
export const text = (h: string) => decode(h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "\n"))
  .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
const oneLine = (h: string) => text(h).join(" ");
export const hiddenFields = (h: string) => Object.fromEntries([...h.matchAll(/<input[^>]*type="hidden"[^>]*>/gi)].map(([t]) =>
  [decode(t.match(/name="([^"]*)"/)?.[1] ?? ""), decode(t.match(/value="([^"]*)"/)?.[1] ?? "")]).filter(([k]) => k));
const postBackTarget = (href: string) => decode(href).match(/__doPostBack\('([^']+)'/)?.[1];

// ---- record lists (search results and My Records share the gdv...List grid)
export type Row = { id: string; date?: string; type: string; status: string; address: string; description?: string; expires?: string; actions: string[]; link?: string; postBack?: string };

/** Every record row in every ACA list grid on the page, read by column header so agency layouts can differ. */
export function parseRecordList(h: string): Row[] {
  const out: Row[] = [];
  // Grids nest their pager table, so each grid runs from its <table> to the next grid (or the end).
  const starts = [...h.matchAll(/<table[^>]*id="[^"]*gdv\w*List"[^>]*>/gi)].map((m) => m.index);
  for (const [k, at] of starts.entries()) {
    const grid = h.slice(at, starts[k + 1]);
    const head = [...grid.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/gi)].map(([, c]) => oneLine(c).toLowerCase());
    if (!head.some((c) => c.includes("record number") || c === "permit number")) continue;
    const col = (...names: string[]) => head.findIndex((c) => names.some((n) => c.includes(n)));
    const ci = { date: col("date"), num: col("record number", "permit number"), type: col("record type", "type"), status: col("status"), addr: col("address", "location"),
      desc: col("description", "project name", "short notes"), exp: col("expiration"), act: col("action") };
    for (const [, tr] of grid.matchAll(/<tr[^>]*class="[^"]*ACA_TabRow_(?:Odd|Even)[^"]*"[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const cells = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(([, c]) => c);
      const cell = (i: number) => (i >= 0 && cells[i] ? oneLine(cells[i]) : "");
      const id = cell(ci.num);
      if (!id) continue;
      const a = cells[ci.num]?.match(/<a[^>]*href="([^"]*)"/i)?.[1] ?? "";
      const actions = ci.act >= 0 ? text(cells[ci.act]).filter((x) => x !== "|") : [];
      out.push({
        id, date: cell(ci.date) || undefined, type: cell(ci.type), status: cell(ci.status), address: cell(ci.addr),
        description: ci.desc >= 0 && /description|project/.test(head[ci.desc]) ? cell(ci.desc) || undefined : undefined,
        expires: cell(ci.exp) || undefined, actions,
        link: /CapDetail\.aspx/i.test(a) ? decode(a) : undefined, postBack: postBackTarget(a),
      });
    }
  }
  return out;
}
/** The "Next >" postback target of a list's pager, if there is a next page. */
export const nextPage = (h: string) => { const m = h.match(/<a[^>]*href="([^"]*)"[^>]*>\s*Next\s*&gt;\s*<\/a>/i); return m ? postBackTarget(m[1]) : undefined; };

// ---- mapping portal wording to our schema
export const isoDay = (s = "") => { const m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}` : undefined; };
export const permitStatus = (raw: string): Permit["status"] => {
  const r = raw.toLowerCase();
  if (/correction|resubmi|revisions? required|incomplete/.test(r)) return "corrections_required";
  if (/withdrawn|void|cancel/.test(r)) return "cancelled";
  if (r.includes("expire")) return "expired";
  if (/final|complete|closed|c of o|certificate of occupancy/.test(r)) return "finaled";
  if (/denied|reject/.test(r)) return "denied";
  if (/inspection/.test(r)) return "inspection_phase";
  if (r.includes("issued") || r === "active") return "issued";
  if (/approved|ready to issue|fees due/.test(r)) return "approved";
  if (/draft|pending submittal|incomplete application/.test(r)) return "draft";
  if (/submitted|received|accepted|intake/.test(r)) return "submitted";
  return "in_review"; // In Review, Plan Review, Assigned, etc.
};
export const inspStatus = (raw: string): Inspection["status"] => {
  const r = raw.toLowerCase();
  if (/cancel/.test(r)) return "cancelled";
  if (/not ready|fail|disapprov|partial|correction|reinspect|no access/.test(r)) return "failed";
  if (/pass|approved/.test(r)) return "passed";
  if (/complete|done/.test(r)) return "completed";
  if (/pending|requested|scheduled/.test(r)) return "scheduled";
  return "scheduled";
};

const toPermit = (j: Jurisdiction, r: Row): Permit => ({
  id: r.id, jurisdiction: j.id, type: r.type || "Permit", address: r.address, description: r.description,
  status: permitStatus(r.status), appliedAt: isoDay(r.date), expiresAt: isoDay(r.expires), feesDue: 0,
  actions: r.actions.length ? r.actions : undefined,
});

// ---- the record page (CapDetail.aspx)
export type Review = { step: string; status: string; date?: string; comment?: string };
export type Detail = { id: string; status: string; type: string; address: string; description?: string; expires?: string; holds: string[] };
const span = (h: string, id: string) => oneLine(h.match(new RegExp(`id="[^"]*${id}"[^>]*>([\\s\\S]*?)</span>`, "i"))?.[1] ?? "");

/** Header, work location, project description, permit dates and open holds from one record page. */
export function parseDetail(h: string, fallbackId = ""): Detail {
  const t = text(h);
  const next = (label: RegExp) => { const i = t.findIndex((l) => label.test(l)); return i < 0 ? "" : t[i + 1] ?? ""; };
  const di = t.findIndex((l) => /^Project Description:?$/i.test(l));
  // A condition reads: name, description, "Applied | Lock | 02/19/2026". Open = Applied; a hold = Lock/Hold severity or "hold" in the name.
  const holds: string[] = [];
  for (const [, c] of h.matchAll(/id="[^"]*lblGeneralConditionsInfo"[^>]*>([\s\S]*?)<\/span>/gi)) {
    const lines = text(c), si = lines.findIndex((l) => /^[^|]+\|[^|]*\|/.test(l));
    if (si < 0) continue;
    const [state, severity] = lines[si].split("|").map((x) => x.trim());
    const name = lines[0], why = lines.slice(1, si).join(" ");
    if (/^applied$/i.test(state) && (/^(lock|hold)$/i.test(severity) || /\bhold/i.test(name))) holds.push(`${name}${severity ? ` (${severity})` : ""}${why && why !== name ? `: ${why.slice(0, 240)}` : ""}`);
  }
  return {
    id: span(h, "lblPermitNumber") || fallbackId, status: span(h, "lblRecordStatus"), type: span(h, "lblPermitType"),
    address: next(/^Work Location$/i).replace(/\s+,/g, ","), description: di < 0 ? undefined : t.slice(di + 1, di + 3).join(": ") || undefined,
    expires: isoDay(next(/^Permit Expiration Date:?$/i)), holds,
  };
}

/** The Processing Status reply (PageMethod GetProcessingData): one entry per review step with its latest status and that status's comment. */
export function parseProcessing(h: string): Review[] {
  const steps = new Set([...h.matchAll(/width='770px'\s*>([^<]+)</gi)].map(([, n]) => decode(n).trim()));
  const t = text(h), out: Review[] = [];
  let cur: Review | undefined, latest = false;
  for (let i = 0; i < t.length; i++) {
    if (steps.has(t[i]) && (t[i + 1] === "Due on" || steps.has(t[i + 1] ?? "") || i === t.length - 1)) { cur = { step: t[i], status: "" }; out.push(cur); continue; }
    if (!cur) continue;
    if (t[i] === "Marked as") {
      const date = isoDay(t[i + 3]);
      latest = !cur.date || (!!date && date >= cur.date);
      if (latest) Object.assign(cur, { status: t[i + 1], date, comment: undefined });
      i += 3; continue;
    }
    if (t[i] === "Comment:") {
      const c: string[] = [];
      while (i + 1 < t.length && t[i + 1] !== "Due on" && !(steps.has(t[i + 1]) && (t[i + 2] === "Due on" || steps.has(t[i + 2] ?? "")))) c.push(t[++i]);
      const comment = c.join("\n");
      if (latest && comment && !/^Updated by \w+ event/i.test(comment)) cur.comment = comment; // only the current status's comment
    }
  }
  return out.filter((r) => r.status && r.date);
}

/** Unpaid fees (PageMethod DisplayFeeNoPaid reply, public on Mesa): "Total outstanding fees: $343.20", else the sum of amounts. */
export function parseFeesDue(h: string): number {
  const money = (s: string) => Number(s.replace(/[$,]/g, ""));
  const total = h.match(/Total[^$<]*(?:<[^>]+>\s*)*\$\s*([\d,]+\.\d{2})/i);
  if (total) return money(total[1]);
  return Math.round([...text(h).join(" ").matchAll(/\$\s*([\d,]+\.\d{2})/g)].reduce((a, [, m]) => a + money(m), 0) * 100) / 100;
}

/**
 * Upcoming and completed inspections (the InspectionList grids, filled by the btnRefreshGridView postback).
 * UNVERIFIED: Mesa hides inspections from logged-out visitors, so this reads ACA's usual row text
 * ("<status> <type> (<number>)" or "<number> - <type>", plus dates) until a signed-in page is seen.
 */
const INSP_WORDS = /\b(Scheduled|Pending|Requested|Pass(?:ed)?|Fail(?:ed)?|Not Ready|Partial(?: Pass)?|Approved|Disapproved|Cancel(?:l?ed)?|Completed|Re-?inspection Required|Corrections Required)\b/i;
export function parseInspections(h: string, permitId: string): Inspection[] {
  const out: Inspection[] = [];
  const grids = [...h.matchAll(/<table[^>]*id="[^"]*gvList(Upcoming|Completed)"[^>]*>/gi)].map((m) => ({ upcoming: m[1] === "Upcoming", at: m.index }));
  grids.forEach((g, k) => {
    const part = h.slice(g.at, grids[k + 1]?.at);
    for (const [, tr] of part.matchAll(/<tr[^>]*class="[^"]*ACA_TabRow_(?:Odd|Even)[^"]*"[^>]*>([\s\S]*?)<\/tr>/gi)) {
      const lines = text(tr), row = lines.join(" ");
      // The number is "(10012345)" after the type, or "10012345 - Type".
      let id = "", type = "";
      for (const l of lines) {
        const m = l.match(/^(.*?)\s*\((\d{4,})\)/) ?? l.match(/^\(?(\d{4,})\)?\s*-\s*(.+)$/);
        if (m) { [id, type] = /^\d+$/.test(m[2]) ? [m[2], m[1]] : [m[1], m[2]]; break; }
      }
      if (!id) continue;
      const st = row.match(INSP_WORDS)?.[1] ?? "";
      const status = g.upcoming ? (/cancel/i.test(st) ? "cancelled" : "scheduled") : inspStatus(st || "completed");
      out.push({ id, permitId, type: type.replace(new RegExp(`^${INSP_WORDS.source}\\s*`, "i"), "").trim(), status, scheduledFor: isoDay(row), notes: st || undefined });
    }
  });
  return out.filter((x, i) => out.findIndex((y) => y.id === x.id) === i);
}

// ---- adapter
const base = (j: Jurisdiction) => j.baseUrl.replace(/\/+$/, "");
/** Logged out, ACA shows a "Login" link and no "Logout" (My Records does not redirect). */
export const signedIn = (h: string) => /Logout/i.test(h) && !/>\s*Login\s*</i.test(h);

async function signIn(j: Jurisdiction, c: Credentials, cl: Client): Promise<string | null> {
  await cl.req(`${base(j)}/Login.aspx`);
  const r = await cl.req(`${base(j)}/api/PublicUser/SignIn`, { json: { Name: c.username, Pwd: c.password, IsRemember: 0 } });
  let res: { type?: string; message?: string; forcePasswordChange?: boolean } = {};
  try { res = JSON.parse(r.html); } catch { return "The sign-in page answered in an unexpected way. Try again in a minute."; }
  if (res.type === "success" || res.type === "redirect") return res.forcePasswordChange ? "The portal wants a new password. Change it on the portal first." : null;
  if (/security question/i.test(res.message ?? "")) return "The portal is asking security questions. That is not supported yet.";
  return /invalid|incorrect|locked|disabled/i.test(res.message ?? "") ? "The portal says the username or password is wrong." : `Sign-in failed: ${res.message ?? "unknown reply"}`;
}

/** Runs fn with a signed-in client and the My Records page. Reuses saved cookies; signs in again when they went stale. */
const live = new Map<string, Record<string, string>>();
const withPortal = <T>(j: Jurisdiction, s: Session, fn: (cl: Client, records: Page) => Promise<T>) => serial(async () => {
  const sess = s as unknown as Sess, key = `${j.id}|${sess.user}`, url = `${base(j)}/Cap/MyRecordsCap.aspx`;
  let cl = new Client({ ...(live.get(key) ?? sess.cookies) });
  let p = await cl.req(url);
  if (!signedIn(p.html)) {
    cl = new Client();
    const err = await signIn(j, { username: sess.user, password: sess.pass }, cl);
    if (err) throw new Error(err);
    p = await cl.req(url);
    if (!signedIn(p.html)) throw new Error("Signed in, but the portal still shows you as logged out. Try again in a minute.");
  }
  try { return await fn(cl, p); } finally { live.set(key, cl.cookies); }
});

/** All of the user's records from My Records, every page. */
async function myRecords(cl: Client, first: Page): Promise<Row[]> {
  let p = first;
  const rows = parseRecordList(p.html);
  for (let i = 0, next = nextPage(p.html); next && i < 20; i++, next = nextPage(p.html)) {
    p = await cl.postBack(p, next);
    rows.push(...parseRecordList(p.html));
  }
  return rows.filter((r, i) => rows.findIndex((x) => x.id === r.id) === i);
}

/** Opens one record page: by its CapDetail link, else via global search (an exact number redirects to the record). */
async function openRecord(j: Jurisdiction, cl: Client, id: string, row?: Row): Promise<Page> {
  if (row?.link) return cl.req(new URL(row.link, `${base(j)}/`).href);
  const p = await cl.req(`${base(j)}/Cap/GlobalSearchResults.aspx?QueryText=${encodeURIComponent(id)}`);
  if (/CapDetail\.aspx/i.test(p.url)) return p;
  const hit = parseRecordList(p.html).find((r) => r.id.toLowerCase() === id.toLowerCase());
  if (hit?.link) return cl.req(new URL(hit.link, `${base(j)}/`).href);
  if (hit?.postBack) return cl.postBack(p, hit.postBack);
  throw new Error(`Record ${id} not found on the portal.`);
}

/** ASP.NET page method on the record page just opened (the server remembers which record). Returns the "d" HTML. */
async function pageMethod(cl: Client, rec: Page, name: string, args: Record<string, string>) {
  const r = await cl.req(`${rec.url.split("?")[0]}/${name}`, { json: args });
  try { return String((JSON.parse(r.html) as { d?: unknown }).d ?? ""); } catch { return ""; }
}
const moduleOf = (rec: Page) => new URL(rec.url).searchParams.get("Module") ?? "Permits";
const agencyOf = (j: Jurisdiction, rec: Page) => new URL(rec.url).searchParams.get("agencyCode") ?? base(j).split("/").pop() ?? "";

const done = (p: Permit) => /^(cancelled|finaled|expired|denied)$/.test(p.status);
const inspectable = (p: Permit) => p.status === "issued" || p.status === "inspection_phase";

/** A list row plus its record page: status, address, holds, review steps (Processing Status) and unpaid fees. */
async function readPermit(j: Jurisdiction, cl: Client, r: Row): Promise<Permit> {
  const p = toPermit(j, r);
  if (done(p)) return p;
  const rec = await openRecord(j, cl, r.id, r);
  const d = parseDetail(rec.html, r.id);
  const reviews = parseProcessing(await pageMethod(cl, rec, "GetProcessingData", { agencyCode: agencyOf(j, rec), moduleName: moduleOf(rec) }));
  const feesDue = parseFeesDue(await pageMethod(cl, rec, "DisplayFeeNoPaid", { pageNum: "1", moduleName: moduleOf(rec) }));
  return {
    ...p, status: d.status ? permitStatus(d.status) : p.status, type: p.type || d.type, address: p.address || d.address,
    description: p.description ?? d.description, expiresAt: p.expiresAt ?? d.expires, feesDue,
    ...(d.holds.length ? { holds: d.holds } : {}), ...(reviews.length ? { reviews } : {}),
  };
}

/** The record page's inspection grids are filled by a postback (what the page's own script does on load). */
async function readInspections(j: Jurisdiction, cl: Client, id: string, row?: Row) {
  const rec = await openRecord(j, cl, id, row);
  return parseInspections((await cl.postBack(rec, "ctl00$PlaceHolderMain$InspectionList$btnRefreshGridView")).html, id);
}

export const accela: PortalAdapter = {
  platform: "accela",
  // Not verified against a real account yet: "planned" keeps the city listed as coming soon. Flip to "ready" after a live test.
  maturity: "planned",
  bookingVerified: false,

  login: (j, c) => serial(async () => {
    const cl = new Client();
    const err = await signIn(j, c, cl);
    if (err) return { ok: false as const, reason: /wrong/.test(err) ? "bad_credentials" as const : /question/.test(err) ? "needs_2fa" as const : "unsupported" as const, message: err };
    const session: Sess = { cookies: cl.cookies, user: c.username, pass: c.password };
    return { ok: true as const, session: session as unknown as Session };
  }),

  // No cache here: src/service.ts owns freshness (ADR 0002). One record that fails to read keeps its list row.
  listPermits: (j, s) => withPortal(j, s, async (cl, page) => {
    const out: Permit[] = [];
    for (const r of await myRecords(cl, page)) out.push(await readPermit(j, cl, r).catch(() => toPermit(j, r)));
    return out;
  }),

  getPermit: (j, s, id) => withPortal(j, s, async (cl, page) => {
    const r = (await myRecords(cl, page)).find((x) => x.id.toLowerCase() === id.toLowerCase());
    return r ? readPermit(j, cl, r) : undefined;
  }),

  listInspections: (j, s, permitId) => withPortal(j, s, async (cl, page) => {
    const rows = await myRecords(cl, page);
    const ids = permitId ? [permitId] : rows.filter((r) => inspectable(toPermit(j, r))).map((r) => r.id);
    const out: Inspection[] = [], failed: string[] = [];
    for (const id of ids) {
      try { out.push(...await readInspections(j, cl, id, rows.find((r) => r.id.toLowerCase() === id.toLowerCase()))); }
      catch (e) { failed.push(`${id}: ${(e as Error).message}`); }
    }
    if (ids.length && failed.length === ids.length) throw new Error(`Could not read inspections. ${failed[0]}`);
    return out;
  }),

  // Inspector comments sit behind each inspection's detail popup; not mapped yet (needs a signed-in page).
  async getInspection(j, s, permitId, inspectionId) {
    return (await accela.listInspections(j, s, permitId)).find((i) => i.id === inspectionId);
  },

  async proposeInspection(j) { throw new Error(`Booking for ${j.name} is not built yet.`); },
  async commit() { throw new Error("Booking inspections on Accela is not enabled."); },
};
