"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { DashShell, Head, Icon, Loading, More, Problem, SignedOut, StatusChip, Tile, Toast, limeBtn, useApi, useBoard, useCountUp, type IconName } from "@/components/Dash";
import {
  activity, agoDay, day, daysFrom, forPermit, money, permitName, pkey, problem, shortStatus, stageOf, today, whenDay,
  type Inspection, type Jobs, type Me, type Permit,
} from "@/lib/dash";

// The dashboard: tiles on a 12-column grid. Recent activity on top, then Needs you. Customize = drag, remove, add; saved per user.

type Key = "activity" | "needs" | "week" | "review" | "jobs" | "active" | "fees" | "ask";
const TILES: Record<Key, { label: string; icon: IconName; span: string }> = {
  activity: { label: "Recent activity", icon: "pulse", span: "" },
  needs: { label: "Needs you", icon: "alert", span: "s5" },
  week: { label: "Inspections this week", icon: "cal", span: "s4" },
  review: { label: "In review", icon: "glass", span: "s3" },
  jobs: { label: "Jobs", icon: "case", span: "" },
  active: { label: "Active permits", icon: "doc", span: "s4" },
  fees: { label: "Fees due", icon: "dollar", span: "s4" },
  ask: { label: "Ask Claude", icon: "chat", span: "s4" },
};
const DEFAULT: Key[] = ["activity", "needs", "week", "review", "jobs"];
const STORE = "bc.tiles";

function loadLayout(): Key[] {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? "null");
    if (Array.isArray(v)) return v.filter((k): k is Key => k in TILES);
  } catch {}
  return DEFAULT;
}

export default function Dashboard() {
  return <DashShell>{(me) => (me.connections.length ? <Board me={me} /> : <NoCities me={me} />)}</DashShell>;
}

function NoCities({ me }: { me: Me }) {
  return (
    <>
      <Head me={me} title="Dashboard" sub="Connect a city to see your permits." />
      <Tile className="py-12 text-center">
        <h2 className="text-2xl font-semibold tracking-tight">Connect your first city</h2>
        <p className="mx-auto mt-2 max-w-md text-ink-2">Sign in to your city permit portal once. Then your permits and inspections show up here and in Claude.</p>
        <Link href="/dashboard/connect" className={`${limeBtn} mt-6`}>Connect a city</Link>
      </Tile>
    </>
  );
}

function Board({ me }: { me: Me }) {
  const board = useBoard();
  const jobs = useApi<Jobs>("/jobs");
  const [layout, setLayout] = useState<Key[]>(DEFAULT);
  const [editing, setEditing] = useState(false);
  const [toast, setToast] = useState(false);
  const [adding, setAdding] = useState(false);
  useEffect(() => setLayout(loadLayout()), []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(false), 2600); return () => clearTimeout(t); }, [toast]);

  if (board.signedOut) return <SignedOut />;
  const head = (sub?: string) => (
    <Head me={me} title="Dashboard" sub={sub} fresh={editing ? undefined : board.fresh} actions={editing ? (
      <>
        <span className="fr hidden lg:flex">Drag tiles to move. Tap × to hide.</span>
        <button type="button" className="btn btn-sec" onClick={() => setLayout(DEFAULT)} aria-label="Reset tiles"><Icon name="restore" /><span className="bl">Reset</span></button>
        <button type="button" className={limeBtn} onClick={() => { try { localStorage.setItem(STORE, JSON.stringify(layout)); } catch {} setEditing(false); setAdding(false); setToast(true); }}>
          <Icon name="check" className="ck" /><span className="bl">Done</span>
        </button>
      </>
    ) : (
      <button type="button" className="btn btn-dark" onClick={() => setEditing(true)} aria-label="Customize tiles"><Icon name="sliders" /><span className="bl">Customize</span></button>
    )} />
  );
  if (!board.res) return <>{head()}<Loading slow /></>;
  if (!board.res.ok) return <>{head()}<Problem message={board.res.message} retry={board.fresh.onRefresh} /></>;

  const hidden = new Set(board.hidden);
  const permits = board.permits.filter((p) => !hidden.has(pkey(p)));
  const { inspections, nicknames } = board;
  const needs = permits.map((p) => ({ p, x: problem(p, inspections) })).filter(({ x }) => x.rank < 9).sort((a, b) => a.x.rank - b.x.rank);
  const sub = needs.length ? `${needs.length} thing${needs.length === 1 ? "" : "s"} need${needs.length === 1 ? "s" : ""} you.` : "Nothing needs you right now.";

  const ctx: Ctx = { me, permits, inspections, nicknames, needs, jobs: jobs.res?.ok ? jobs.res.data : null, inspLoading: board.inspLoading };
  const remove = (k: Key) => setLayout(layout.filter((x) => x !== k));
  const spare = (Object.keys(TILES) as Key[]).filter((k) => !layout.includes(k));

  return (
    <>
      {head(sub)}
      <Grid layout={layout} setLayout={setLayout} editing={editing} remove={remove} ctx={ctx}>
        {editing && (
          <div className="addt s4">
            {adding && spare.length ? (
              <div className="flex w-full flex-col gap-2">
                {spare.map((k) => (
                  <button key={k} type="button" className="row in w-full" onClick={() => { setLayout([...layout, k]); setAdding(false); }}>
                    <span className="ic"><Icon name={TILES[k].icon} /></span>{TILES[k].label}<span className="end"><Icon name="plus" /></span>
                  </button>
                ))}
              </div>
            ) : (
              <button type="button" className="flex min-h-24 w-full items-center justify-center gap-2" onClick={() => setAdding(true)} disabled={!spare.length}>
                <Icon name="plus" size={18} />{spare.length ? "Add tile" : "Every tile is on"}
              </button>
            )}
          </div>
        )}
      </Grid>
      {toast && <Toast>Layout saved</Toast>}
    </>
  );
}

type Ctx = {
  me: Me; permits: Permit[]; inspections: Inspection[]; nicknames: Record<string, string>;
  needs: { p: Permit; x: ReturnType<typeof problem> }[]; jobs: Jobs | null; inspLoading: boolean;
};

/** The tile grid. In edit mode each tile gets a drag handle (pointer or arrow keys) and a remove button. */
function Grid({ layout, setLayout, editing, remove, ctx, children }: { layout: Key[]; setLayout: (k: Key[]) => void; editing: boolean; remove: (k: Key) => void; ctx: Ctx; children: ReactNode }) {
  const [drag, setDrag] = useState<Key | null>(null);
  const order = useRef(layout);
  order.current = layout;
  const move = (k: Key, to: number) => {
    const cur = order.current.filter((x) => x !== k);
    cur.splice(Math.max(0, Math.min(to, cur.length)), 0, k);
    setLayout(cur);
  };
  const down = (k: Key) => (e: RPointerEvent) => { e.preventDefault(); (e.target as Element).setPointerCapture?.(e.pointerId); setDrag(k); };
  const over = (e: RPointerEvent) => {
    if (!drag) return;
    const el = document.elementsFromPoint(e.clientX, e.clientY).map((n) => n.closest<HTMLElement>("[data-tile]")).find((n) => n && n.dataset.tile !== drag);
    if (el) move(drag, order.current.indexOf(el.dataset.tile as Key));
  };
  const key = (k: Key) => (e: KeyboardEvent) => {
    const i = order.current.indexOf(k);
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); move(k, i - 1); }
    if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); move(k, i + 1); }
  };
  return (
    <div className={`tgrid ${editing ? "editing" : ""}`} onPointerMove={over} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}>
      {layout.map((k) => (
        <div key={k} data-tile={k} className={`tile lift ${TILES[k].span} ${k === "week" ? "hero" : ""} ${drag === k ? "dragging" : ""}`}>
          {editing && (
            <>
              <button type="button" className="handle" onPointerDown={down(k)} onKeyDown={key(k)} aria-label={`Move ${TILES[k].label}. Use arrow keys.`}><Icon name="drag" size={14} /></button>
              <button type="button" className="rm" onClick={() => remove(k)} aria-label={`Hide ${TILES[k].label}`}><Icon name="x" size={14} /></button>
            </>
          )}
          <div className={editing ? "pointer-events-none select-none" : ""}><TileBody k={k} ctx={ctx} /></div>
        </div>
      ))}
      {children}
    </div>
  );
}

const H = ({ k, extra, more }: { k: Key; extra?: ReactNode; more?: ReactNode }) => (
  <h2 className="th"><span className="ic"><Icon name={TILES[k].icon} /></span>{TILES[k].label}{extra}{more}</h2>
);
const openHref = (p: Permit) => `/dashboard/permits?open=${encodeURIComponent(pkey(p))}`;

function TileBody({ k, ctx }: { k: Key; ctx: Ctx }) {
  switch (k) {
    case "activity": return <ActivityTile ctx={ctx} />;
    case "needs": return <NeedsTile ctx={ctx} />;
    case "week": return <WeekTile ctx={ctx} />;
    case "review": return <ReviewTile ctx={ctx} />;
    case "jobs": return <JobsTile ctx={ctx} />;
    case "active": return <ActiveTile ctx={ctx} />;
    case "fees": return <FeesTile ctx={ctx} />;
    case "ask": return <AskBody />;
  }
}

function ActivityTile({ ctx }: { ctx: Ctx }) {
  const [all, setAll] = useState(false);
  const items = activity(ctx.permits, ctx.inspections, ctx.nicknames);
  const fresh = items.filter((a) => daysFrom(a.date) >= -1).length;
  const shown = items.slice(0, all ? 16 : 4);
  return (
    <>
      <H k="activity" extra={fresh > 0 && <span className="pill limeb">{fresh} new</span>}
        more={items.length > 4 && <button type="button" className="more" onClick={() => setAll(!all)}>{all ? "Show less" : "See all"}<Icon name={all ? "chevL" : "chevR"} size={14} /></button>} />
      {ctx.inspLoading && !items.length ? <p className="text-ink-3">Reading inspections from the city…</p> : !items.length ? <p className="text-ink-3">Nothing has happened yet.</p> : (
        <ul className="acts">
          {shown.map((a) => (
            <li key={a.key} className="min-w-0">
              <Link href={a.href} className="act h-full">
                <span className={`dot ${a.tone}`} aria-hidden />
                <span className="min-w-0"><span className="t1 block truncate">{a.title}</span><span className="t2 block truncate">{a.who} · {agoDay(a.date)}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function NeedsTile({ ctx }: { ctx: Ctx }) {
  const n = ctx.needs.length;
  return (
    <>
      <H k="needs" extra={n > 0 && <span className="pill bad"><span className="d" aria-hidden />{n}</span>} more={<More href="/dashboard/permits">All</More>} />
      {!n ? <p className="text-ink-3">You're clear. Nothing waits on you.</p> : (
        <ul className="stack">
          {ctx.needs.slice(0, 3).map(({ p, x }, i) => (
            <li key={pkey(p)}>
              <Link href={openHref(p)} className="row in">
                <span className={`dot ${x.tone}`} aria-hidden />
                <span className="min-w-0 flex-1 truncate"><b className="font-semibold">{x.rank === 0 ? "Plan corrections" : x.rank === 4 ? `Fees due ${money(p.feesDue)}` : x.why}</b> <span className="m">· {permitName(p, ctx.nicknames)}</span></span>
                {i === 0 && <span className="end"><span className={`${limeBtn} btn-pill`}>See why</span></span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {n > 3 && <p className="mt-3 text-[13px] text-ink-3">+{n - 3} more on the Permits page</p>}
    </>
  );
}

function WeekTile({ ctx }: { ctx: Ctx }) {
  const t = today(), mon = new Date(t); mon.setDate(t.getDate() - ((t.getDay() + 6) % 7));
  const off = (s: string) => Math.round((day(s).getTime() - mon.getTime()) / 864e5);
  const week = ctx.inspections.filter((i) => i.status !== "cancelled" && i.scheduledFor && off(i.scheduledFor) >= 0 && off(i.scheduledFor) < 7);
  const days = new Set(week.map((i) => off(i.scheduledFor!)));
  const next = ctx.inspections.filter((i) => i.status === "scheduled" && i.scheduledFor && daysFrom(i.scheduledFor) >= 0).sort((a, b) => a.scheduledFor!.localeCompare(b.scheduledFor!))[0];
  const p = next && ctx.permits.find((x) => x.id === next.permitId && (!next.jurisdiction || x.jurisdiction === next.jurisdiction));
  const n = useCountUp(week.length);
  return (
    <>
      <H k="week" />
      <p className="num">{n}<span className="unit">{week.length === 1 ? "inspection" : "scheduled"}</span></p>
      <p className="cap">{ctx.inspLoading ? "Reading the city portal…" : next ? `Next: ${next.type} · ${p ? permitName(p, ctx.nicknames) : next.permitId} · ${whenDay(next.scheduledFor!)}` : "Nothing booked yet."}</p>
      <div className="seg" aria-hidden>{[0, 1, 2, 3, 4, 5, 6].map((d) => <i key={d} className={days.has(d) ? "on" : ""} />)}</div>
      <div className="seg-l" aria-hidden><span>Mon</span><span>Sun</span></div>
    </>
  );
}

function ReviewTile({ ctx }: { ctx: Ctx }) {
  const list = ctx.permits.filter((p) => p.status === "submitted" || p.status === "in_review");
  const oldest = Math.max(0, ...list.map((p) => (p.appliedAt ? -daysFrom(p.appliedAt) : 0)));
  const n = useCountUp(list.length);
  const city = (id: string) => ctx.me.cities.find((c) => c.id === id)?.name ?? id;
  return (
    <>
      <H k="review" />
      <p className="num">{n}<span className="unit">permit{list.length === 1 ? "" : "s"}</span></p>
      <p className="cap">{list.length ? (oldest ? `Oldest waiting ${oldest} day${oldest === 1 ? "" : "s"}` : "Waiting on the city") : "Nothing waiting on the city."}</p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {list.slice(0, 2).map((p) => <li key={pkey(p)} className="min-w-0"><Link href={openHref(p)} className="pill neu max-w-full"><span className="truncate">{permitName(p, ctx.nicknames)}{ctx.me.connections.length > 1 ? ` · ${city(p.jurisdiction)}` : ""}</span></Link></li>)}
      </ul>
    </>
  );
}

function JobsTile({ ctx }: { ctx: Ctx }) {
  if (!ctx.jobs) return <><H k="jobs" more={<More href="/dashboard/jobs">All jobs</More>} /><p className="text-ink-3">Loading your jobs…</p></>;
  const full = (id: string, c: string) => ctx.permits.find((p) => p.id === id && p.jurisdiction === c);
  const city = (id: string) => ctx.me.cities.find((c) => c.id === id)?.name ?? id;
  const rows = ctx.jobs.jobs.map((j) => {
    const ps = j.permits.map((jp) => full(jp.id, jp.jurisdiction)).filter((p): p is Permit => !!p);
    const worst = ps.map((p) => ({ p, x: problem(p, ctx.inspections) })).sort((a, b) => a.x.rank - b.x.rank)[0];
    const next = ps.flatMap((p) => forPermit(p, ctx.inspections)).filter((i) => i.status === "scheduled" && i.scheduledFor && daysFrom(i.scheduledFor) >= 0).sort((a, b) => a.scheduledFor!.localeCompare(b.scheduledFor!))[0];
    return { j, ps, worst, next };
  }).filter((r) => r.ps.length).sort((a, b) => (a.worst?.x.rank ?? 9) - (b.worst?.x.rank ?? 9) || a.j.name.localeCompare(b.j.name));
  return (
    <>
      <H k="jobs" extra={<span className="text-ink-3">{rows.length}</span>} more={<More href="/dashboard/jobs">All jobs</More>} />
      {!rows.length ? <p className="text-ink-3">No jobs yet. Permits with a site address show up here.</p> : (
        <ul className="stack">
          {rows.slice(0, 4).map(({ j, worst, next }) => {
            const [label, tone] = worst && worst.x.rank < 9 ? shortStatus(worst.p, ctx.inspections) : next ? [`${next.type} ${whenDay(next.scheduledFor!)}`, "ok" as const] : worst ? shortStatus(worst.p, ctx.inspections) : ["", "idle" as const];
            return (
              <li key={j.id}>
                <Link href="/dashboard/jobs" className="row">
                  <span className={`dot ${tone}`} aria-hidden />
                  <b className="min-w-0 truncate font-semibold sm:w-56 sm:flex-none">{j.name}</b>
                  <span className="m hidden truncate sm:inline">{j.cities.map(city).join(", ")} · {j.permits.length} permit{j.permits.length === 1 ? "" : "s"}</span>
                  {label && <span className="end"><StatusChip label={label} tone={tone} /></span>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function ActiveTile({ ctx }: { ctx: Ctx }) {
  const list = ctx.permits.filter((p) => stageOf(p.status) === "active");
  const cities = new Set(list.map((p) => p.jurisdiction)).size;
  const n = useCountUp(list.length);
  return (
    <Link href="/dashboard/permits" className="block">
      <H k="active" />
      <p className="num">{n}<span className="unit">permit{list.length === 1 ? "" : "s"}</span></p>
      <p className="cap">across {cities} cit{cities === 1 ? "y" : "ies"}</p>
    </Link>
  );
}

function FeesTile({ ctx }: { ctx: Ctx }) {
  const owing = ctx.permits.filter((p) => p.feesDue > 0);
  const sum = owing.reduce((s, p) => s + p.feesDue, 0);
  const n = useCountUp(Math.round(sum));
  return (
    <>
      <H k="fees" />
      <p className="num">{money(n)}</p>
      <p className="cap">{owing.length ? `On ${owing.length} permit${owing.length === 1 ? "" : "s"}. Pay on the city portal.` : "Nothing owed to the city."}</p>
    </>
  );
}

function AskBody() {
  return (
    <>
      <H k="ask" />
      <p className="text-ink-2">Claude reads the same permits. Try in chat:</p>
      <ul className="mt-3 flex flex-wrap gap-2">
        {["Which permits need me this week?", "What did the inspector say?", "What fees do I owe?"].map((q) => <li key={q} className="pill neu">{q}</li>)}
      </ul>
    </>
  );
}
