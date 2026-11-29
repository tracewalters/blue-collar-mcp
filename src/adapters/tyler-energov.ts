import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium, type Page } from "playwright-core";
import type { Credentials, PortalAdapter, Session } from "../adapter.ts";
import type { Inspection, Jurisdiction, Permit } from "../schemas.ts";

/**
 * Tyler EnerGov self service (Scottsdale "SPUR"). Reads only. A headless browser signs in once through Tyler
 * Identity (Okta) and captures the headers the SPA sends to its JSON API; every read after that is a plain fetch.
 * The bearer token lasts an hour: when it is expired or refused, we sign in again from the stored login.
 * Tokens live only in memory and the encrypted vault. Never log them, the headers or the login.
 */
type Hdrs = Record<string, string>;
type Sess = { headers: Hdrs; user: string; pass: string };
const KEEP = ["authorization", "tenantid", "tenantname", "tyler-tenanturl", "tyler-tenant-culture"];

const chromePath = () => {
  if (process.env.PLAYWRIGHT_CHROMIUM) return process.env.PLAYWRIGHT_CHROMIUM;
  const root = join(homedir(), ".cache", "ms-playwright");
  const d = existsSync(root) ? readdirSync(root).filter((x) => x.startsWith("chromium-")).sort().at(-1) : undefined;
  return d ? join(root, d, "chrome-linux64", "chrome") : undefined;
};

class LoginError extends Error {
  reason: "bad_credentials" | "needs_2fa" | "unsupported";
  constructor(reason: LoginError["reason"], m: string) { super(m); this.reason = reason; }
}

/** Browser sign-in. Returns the API headers, or throws LoginError. */
async function browserSignIn(j: Jurisdiction, c: Credentials): Promise<Hdrs> {
  const browser = await chromium.launch({ executablePath: chromePath(), headless: true, args: ["--no-sandbox"] });
  try {
    const p = await (await browser.newContext({ viewport: { width: 1300, height: 900 } })).newPage();
    p.setDefaultTimeout(25_000);
    let hdr: Hdrs | null = null;
    p.on("request", (r) => {
      if (hdr || !r.url().includes("/selfservice/api/")) return;
      const h = r.headers();
      if (h.authorization?.startsWith("Bearer ")) hdr = Object.fromEntries(KEEP.filter((k) => h[k]).map((k) => [k, h[k]]));
    });
    await p.goto(`${j.baseUrl}#/home`, { waitUntil: "networkidle", timeout: 60_000 });
    await p.waitForTimeout(2500); // the first click after load can race the SPA
    await p.getByText("Login or Register").first().click();
    await p.getByRole("button", { name: "Continue" }).click({ timeout: 45_000 });
    const id = p.locator("input[name=identifier]");
    await id.waitFor({ timeout: 30_000 });
    await id.fill(c.username);
    await p.getByRole("button", { name: "Next" }).click();
    const pick = p.locator('[data-se="okta_password"]');
    const pw = p.locator("input[type=password]");
    for (let i = 0; i < 20 && !(await pick.count()) && !(await pw.count()); i++) {
      await p.waitForTimeout(500);
      if (/no account|not found|unable to sign in|is not valid/i.test(await p.locator("body").innerText().catch(() => ""))) throw new LoginError("bad_credentials", "Scottsdale says the email or password is wrong.");
    }
    if (await pick.count()) await pick.locator("a, .button").first().click().catch(() => pick.first().click());
    if (!(await pw.waitFor({ timeout: 15_000 }).then(() => true, () => false)))
      throw new LoginError("needs_2fa", "Scottsdale (Tyler Identity) is asking for a code or app approval instead of a password. That is not supported yet.");
    await pw.fill(c.password);
    await p.locator("input[type=submit], button[type=submit]").first().click();
    for (let i = 0; i < 40 && !p.url().includes("/selfservice"); i++) {
      await p.waitForTimeout(750);
      const t = await p.locator("body").innerText().catch(() => "");
      if (/password is incorrect|unable to sign in|invalid (password|credentials)|locked/i.test(t)) throw new LoginError("bad_credentials", "Scottsdale says the email or password is wrong.");
      if (/verify with|enter (a|the) code|verification code|okta verify|security method/i.test(t) && !(await pw.count())) throw new LoginError("needs_2fa", "Scottsdale (Tyler Identity) is asking for a verification code. That is not supported yet.");
    }
    if (!p.url().includes("/selfservice")) throw new Error("Sign-in did not finish.");
    for (let i = 0; i < 30 && !hdr; i++) {
      if (i === 10) await p.evaluate(() => { location.hash = "#/dashboard"; }).catch(() => {});
      await p.waitForTimeout(500);
    }
    if (!hdr) throw new Error("Signed in, but the portal never called its API.");
    return hdr;
  } finally { await browser.close().catch(() => {}); }
}

/** Test seam: the fixture-backed fake swaps these (test/fake-energov.mjs). */
export const energov = { signIn: browserSignIn, base: (j: Jurisdiction) => j.baseUrl };

// One sign-in at a time per process: the portal allows one live session per account.
let chain: Promise<unknown> = Promise.resolve();
const serial = <T>(fn: () => Promise<T>): Promise<T> => { const r = chain.then(fn, fn); chain = r.catch(() => {}); return r; };

/** Signs in, retrying once unless the login itself was refused. */
const signIn = (j: Jurisdiction, c: Credentials) => serial(async () => {
  try { return await energov.signIn(j, c); }
  catch (e) {
    if (e instanceof LoginError) throw e;
    console.error(`tyler-energov: sign-in failed once, retrying (${(e as Error).message.split("\n")[0].slice(0, 120)})`);
    return energov.signIn(j, c);
  }
});

const live = new Map<string, Hdrs>(); // fresh headers per city and user, so a re-login is reused by the next call
const expired = (h: Hdrs) => {
  try { return JSON.parse(Buffer.from(h.authorization.split(" ")[1].split(".")[1], "base64url").toString()).exp * 1000 < Date.now() + 60_000; }
  catch { return false; }
};

async function api<T>(j: Jurisdiction, s: Session, path: string, body?: unknown): Promise<T> {
  const sess = s as unknown as Sess, key = `${j.id}|${sess.user}`;
  const relogin = async (old: Hdrs) => {
    const now = live.get(key);
    if (now && now.authorization !== old.authorization && !expired(now)) return now; // someone else already signed in again
    const h = await signIn(j, { username: sess.user, password: sess.pass });
    live.set(key, h);
    return h;
  };
  let h = live.get(key) ?? sess.headers;
  if (expired(h)) h = await relogin(h);
  const call = (hd: Hdrs) => fetch(`${energov.base(j)}/api${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { ...hd, accept: "application/json", "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  let r = await call(h);
  // A bad or expired token comes back as 401, or as a bare 500 "An error has occurred."
  if ([401, 403, 500].includes(r.status)) r = await call(await relogin(h));
  if (!r.ok) throw new Error(`The ${j.name} portal answered ${r.status}. Try again in a minute.`);
  const x = await r.json() as { Success?: boolean; ErrorMessage?: string; Result?: unknown };
  if (x.Success === false) throw new Error(`The ${j.name} portal refused the read${x.ErrorMessage ? `: ${x.ErrorMessage}` : "."}`);
  return x as T;
}

// ---- portal shapes (only the fields we use)
export type EPermit = {
  PermitId: string; PermitNumber: string; PermitType: string; WorkClassName?: string; StatusName?: string; MainAddress?: string;
  ApplyDate?: string | null; IssueDate?: string | null; ExpireDate?: string | null; LastInspectionDate?: string | null;
  HasUnpaidFees?: boolean; HasFailedInspections?: boolean; HasActiveHolds?: boolean;
  StatusCompletedFlag?: boolean; StatusIssuedFlag?: boolean; StatusFailureFlag?: boolean; PermitStatusReasonCodes?: number[]; Reason?: string;
};
export type EInvoice = { InvoiceNumber: string; TotalDue: number; StatusName?: string; InvoiceDueDate?: string; EntityNumber?: string };
export type EInspection = {
  InspectionId: string | null; InspectionNumber?: string | null; InspectionType: string; InspectionStatus?: string | null; StatusName?: string | null;
  EntityNumber?: string; EntityId?: string; ModuleId?: number; RequestedDate?: string | null; ScheduledStartDate?: string | null; ActualDate?: string | null;
  WorkflowActionId?: string | null;
};
type List<T> = { Result: T[] | null };

const day = (s?: string | null) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) && !s.startsWith("0001") ? s.slice(0, 10) : undefined);
const clean = (s = "") => s.replace(/\s+/g, " ").trim();
const money = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ---- mapping portal wording to our schema
// Reason codes seen in the SPA's resources: 1 not approved, 2 on hold, 3 unpaid fees, 4 failed inspection, 5 failed submittal, 6 resubmit file.
export const permitStatus = (p: EPermit): Permit["status"] => {
  const s = (p.StatusName ?? "").toLowerCase(), codes = p.PermitStatusReasonCodes ?? [];
  if (/cancel|void|withdr/.test(s)) return "cancelled";
  if (s.includes("expire")) return "expired";
  if (p.StatusCompletedFlag || /complete|final|closed/.test(s)) return "finaled";
  if (p.StatusFailureFlag || /denied|reject|not approved/.test(s)) return "denied";
  if (codes.includes(5) || codes.includes(6) || /correction|resubmit|revision/.test(s)) return "corrections_required";
  if (p.StatusIssuedFlag || s.includes("issued")) return p.HasFailedInspections || p.LastInspectionDate ? "inspection_phase" : "issued";
  if (s.includes("approved")) return "approved";
  if (s.includes("draft")) return "draft";
  if (/submit|received|applied/.test(s)) return "submitted";
  return "in_review";
};

/** EnerGov puts the group (Closed, Scheduled) in one field and the result (Approved, Partial Pass) in another. */
export const inspStatus = (result: string, group = ""): Inspection["status"] => {
  const r = result.toLowerCase(), g = group.toLowerCase();
  if (r.includes("cancel")) return "cancelled";
  if (/partial|fail|not ready|correction|reinspect|disapprov|denied|not pass/.test(r)) return "failed";
  if (/^(approved|pass|passed)$/.test(r)) return "passed";
  if (/complete|closed/.test(r) || (!r && g === "closed")) return "completed";
  return "scheduled"; // Requested, Scheduled, In Progress
};

export function mapPermits(j: string, permits: EPermit[], invoices: EInvoice[], extra: { unpaid?: Record<string, number>; holds?: Record<string, string[]> } = {}): Permit[] {
  return permits.map((p) => {
    const inv = invoices.filter((i) => i.EntityNumber === p.PermitNumber && i.TotalDue > 0);
    const feesDue = Math.round((inv.reduce((a, i) => a + i.TotalDue, 0) || extra.unpaid?.[p.PermitNumber] || 0) * 100) / 100;
    const holds = extra.holds?.[p.PermitNumber] ?? [];
    const alerts = (p.Reason ?? "").split(",").map((x) => x.trim()).filter((x) => x && !(x === "On Hold" && holds.length));
    alerts.push(...holds.map((h) => `Hold: ${h}`));
    for (const i of inv) if (/past due/i.test(i.StatusName ?? "")) alerts.push(`Invoice ${i.InvoiceNumber} past due: ${money(i.TotalDue)}${day(i.InvoiceDueDate) ? ` (due ${day(i.InvoiceDueDate)})` : ""}`);
    return {
      id: p.PermitNumber, jurisdiction: j, type: p.PermitType, address: clean(p.MainAddress),
      description: p.WorkClassName && p.WorkClassName !== p.PermitType ? p.WorkClassName : undefined,
      status: permitStatus(p), appliedAt: day(p.ApplyDate), expiresAt: day(p.ExpireDate), feesDue,
      actions: feesDue > 0 ? ["Pay Fees"] : [], ...(alerts.length ? { alerts } : {}),
    };
  });
}

/** existing = requested, scheduled and closed inspections. remaining = workflow inspections not requested yet. */
export function mapInspections(existing: EInspection[], remaining: EInspection[], permitId?: string): Inspection[] {
  const out: Inspection[] = existing.filter((i) => i.InspectionNumber).map((i) => {
    const raw = i.StatusName || i.InspectionStatus || "";
    return {
      id: i.InspectionNumber!, permitId: i.EntityNumber || permitId || "", type: i.InspectionType,
      status: inspStatus(raw, i.InspectionStatus ?? ""),
      scheduledFor: day(i.ActualDate) ?? day(i.ScheduledStartDate) ?? day(i.RequestedDate), notes: raw || undefined,
    };
  });
  for (const i of remaining) {
    const pid = i.EntityNumber || permitId || "";
    out.push({ id: `${pid}/${i.InspectionType}`, permitId: pid, type: i.InspectionType, status: "needed" });
  }
  return out;
}

const ALL_PERMITS = { PageNumber: 1, PageSize: 2000, RecentNumberOfDays: 90, SortField: "permitNumber", FilterIndex: 5, IsSortedInAscendingOrder: true, Keyword: "", ExactMatch: false, CaseTypeIds: [], IncludeParentRecords: false, DateFilterField: 0, Duration: 0, StartDate: null, EndDate: null };
const UNPAID_INVOICES = { StatusOption: 2, PageNumber: 1, PageSize: 2000, Keyword: "", SortField: "TotalDue", IsSortedInAscendingOrder: true, ModuleId: 0, FilterOption: 1, ExactMatch: false };
const ALL_INSPECTIONS = { PageNumber: 1, PageSize: 2000, RecentNumberOfDays: 5000, SortField: "LinkNumber", Keyword: null, ExactMatch: false, FilterIndex: 3, IsSortedInAscendingOrder: true, CaseTypeIds: [], IncludeParentRecords: false, HiddenInspectionTypeIDs: null };
const REMAINING = { Keyword: "", ExactMatch: false, IsSortedInAscendingOrder: true, PageNumber: 1, PageSize: 2000, SortField: "EntityNumber", ModuleId: 0, EntityId: null, IncludeParentRecords: false };
const entity = (EntityId: string, more: object = {}, ModuleId = 1) => ({ PageNumber: 1, PageSize: 1000, SortField: "", IsSortedInAscendingOrder: true, ModuleId, EntityId, ...more });

const rawPermits = async (j: Jurisdiction, s: Session) => (await api<List<EPermit>>(j, s, "/energov/mypermits/search/", ALL_PERMITS)).Result ?? [];
const permitGuid = async (j: Jurisdiction, s: Session, id: string) => {
  const p = (await rawPermits(j, s)).find((x) => x.PermitNumber.toLowerCase() === id.toLowerCase());
  if (!p) throw new Error(`Permit ${id} not found in your ${j.name} account.`);
  return p;
};

export const tylerEnergov: PortalAdapter = {
  platform: "tyler-energov",
  maturity: "ready",
  bookingVerified: false,

  async login(j, c) {
    try {
      const headers = await signIn(j, c);
      live.set(`${j.id}|${c.username}`, headers);
      const session: Sess = { headers, user: c.username, pass: c.password };
      return { ok: true as const, session: session as unknown as Session };
    } catch (e) {
      if (e instanceof LoginError) return { ok: false as const, reason: e.reason, message: e.message };
      console.error(`tyler-energov sign-in failed: ${(e as Error).message.split("\n")[0].slice(0, 160)}`);
      return { ok: false as const, reason: "unsupported" as const, message: `Could not sign in to ${j.name}. Try again in a minute.` };
    }
  },

  // No cache here: src/service.ts owns freshness (ADR 0002).
  async listPermits(j, s) {
    const [permits, inv] = await Promise.all([rawPermits(j, s), api<List<EInvoice>>(j, s, "/energov/invoice/invoicesElastic", UNPAID_INVOICES)]);
    const invoices = inv.Result ?? [];
    const unpaid: Record<string, number> = {}, holds: Record<string, string[]> = {};
    await Promise.all(permits.map(async (p) => {
      // Fees not on an invoice yet: only for permits the list flags, one call each.
      if (p.HasUnpaidFees && !invoices.some((i) => i.EntityNumber === p.PermitNumber && i.TotalDue > 0)) {
        const f = await api<{ Result: { TotalUnpaidFee?: number } | null }>(j, s, "/energov/entity/fees/search/summary", entity(p.PermitId, { IsRemainingFee: true }));
        unpaid[p.PermitNumber] = f.Result?.TotalUnpaidFee ?? 0;
      }
      if (p.HasActiveHolds) {
        const h = await api<List<{ Name: string; Active?: boolean }>>(j, s, "/energov/entity/holds//search", entity(p.PermitId));
        holds[p.PermitNumber] = (h.Result ?? []).filter((x) => x.Active !== false).map((x) => x.Name);
      }
    }));
    return mapPermits(j.id, permits, invoices, { unpaid, holds });
  },

  getPermit: async (j, s, id) => (await tylerEnergov.listPermits(j, s)).find((x) => x.id.toLowerCase() === id.toLowerCase()),

  async listInspections(j, s, permitId) {
    if (!permitId) {
      const [ex, rem] = await Promise.all([
        api<List<EInspection>>(j, s, "/energov/dashboard/my/existinginspections/", ALL_INSPECTIONS),
        api<List<EInspection>>(j, s, "/energov/inspections/myremaininginspections/", REMAINING),
      ]);
      return mapInspections(ex.Result ?? [], rem.Result ?? []);
    }
    const p = await permitGuid(j, s, permitId);
    const q = (IsExistingInspection: boolean) => api<List<EInspection>>(j, s, "/energov/entity/inspections/search/search", entity(p.PermitId, { IsExistingInspection, IsOptionalInspection: false, IsFailed: false }));
    const [ex, rem] = await Promise.all([q(true), q(false)]);
    return mapInspections(ex.Result ?? [], rem.Result ?? [], p.PermitNumber);
  },

  async getInspection(j, s, permitId, inspectionId) {
    if (!/^[A-Z0-9-]{4,40}$/i.test(inspectionId)) throw new Error(`"${inspectionId}" is not a ${j.name} inspection number (like FE-UTL-012345-2026).`);
    const all = (await api<List<EInspection>>(j, s, "/energov/dashboard/my/existinginspections/", ALL_INSPECTIONS)).Result ?? [];
    const row = all.find((i) => i.InspectionNumber?.toLowerCase() === inspectionId.toLowerCase() && i.EntityNumber?.toLowerCase() === permitId.toLowerCase());
    if (!row?.InspectionId) return undefined;
    const [d, c] = await Promise.all([
      api<{ Result: { Comment?: string; StatusName?: string; AssignedInspectorName?: string } | null }>(j, s, `/energov/inspections/getById/${row.InspectionId}`),
      api<List<{ CheckListItem: string; Comments?: string; PassedString?: string }>>(j, s, "/energov/entity/checklist/search", entity(row.InspectionId, {}, row.ModuleId ?? 1)),
    ]);
    const [i] = mapInspections([{ ...row, StatusName: d.Result?.StatusName || row.StatusName }], []);
    const comments = [clean(d.Result?.Comment), ...(c.Result ?? []).filter((x) => clean(x.Comments)).map((x) => `${x.CheckListItem}: ${clean(x.Comments)}`)].filter(Boolean).join("\n");
    const who = clean(d.Result?.AssignedInspectorName);
    return { ...i, notes: [i.notes, who && `Inspector: ${who}`].filter(Boolean).join(". ") || undefined, comments: comments || undefined };
  },

  async proposeInspection(j) { throw new Error(`Booking inspections on ${j.name} is not enabled yet.`); },
  async commit(j) { throw new Error(`Booking inspections on ${j.name} is not enabled yet.`); },
};
