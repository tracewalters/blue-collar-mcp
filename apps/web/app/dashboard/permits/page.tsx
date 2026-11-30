"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { DashShell, Head, Icon, Loading, Note, Problem, SignedOut, Spinner, StatusChip, useApi, useBoard } from "@/components/Dash";
import {
  api, daysFrom, fmtDay, forPermit, inspLabel, nextInspection, permitHref, permitName, pkey, shortStatus, stageOf, whenDay,
  type Inspection, type Me, type Permit, type Stage,
} from "@/lib/dash";

// Permits: the master list. Stage tabs, city chips, search, nickname column; a permit opens to its inspections,
// an inspection opens to the city result, the inspector comment and a disabled "Schedule inspection".

export default function PermitsPage() {
  return <Suspense fallback={<Loading />}><DashShell>{(me) => <List me={me} />}</DashShell></Suspense>;
}

type Tab = Stage | "archived";
const TABS: [Tab, string][] = [["pre", "Pre-issue"], ["active", "Active"], ["closed", "Closed"], ["archived", "Archived"]];

function List({ me }: { me: Me }) {
  const board = useBoard();
  const q = useSearchParams();
  const want = q.get("open");
  const [tab, setTab] = useState<Tab | null>(null);
  const [city, setCity] = useState("all");
  const [find, setFind] = useState("");
  const [open, setOpen] = useState<string | null>(want);
  const [hid, setHid] = useState<Set<string> | null>(null);
  const [nicks, setNicks] = useState<Record<string, string>>({});
  const [err, setErr] = useState("");
  const scrolled = useRef(false);

  useEffect(() => {
    if (!want || scrolled.current || !board.res?.ok) return;
    scrolled.current = true;
    requestAnimationFrame(() => document.getElementById(`p-${want}`)?.scrollIntoView({ block: "center" }));
  }, [want, board.res]);

  if (board.signedOut) return <SignedOut />;
  const cities = me.connections;
  const head = (sub?: string) => <Head me={me} title="Permits" sub={sub} fresh={board.fresh} />;
  if (!me.connections.length) return (
    <>{head()}
      <section className="tile py-12 text-center">
        <h2 className="text-2xl font-semibold tracking-tight">No cities yet</h2>
        <p className="mx-auto mt-2 max-w-md text-ink-2">Connect your city portal once. Your permits show up here.</p>
        <Link href="/dashboard/connect" className="btn btn-pri mt-6">Add cities</Link>
      </section>
    </>
  );
  if (!board.res) return <>{head()}<Loading slow /></>;
  if (!board.res.ok) return <>{head()}<Problem message={board.res.message} retry={board.fresh.onRefresh} /></>;

  const { permits: everything, inspections } = board;
  const names = { ...board.nicknames, ...nicks };
  const hiddenSet = hid ?? new Set(board.hidden);
  const visible = everything.filter((p) => !hiddenSet.has(pkey(p)));
  const inTab = (p: Permit, t: Tab) => (t === "archived" ? hiddenSet.has(pkey(p)) : !hiddenSet.has(pkey(p)) && stageOf(p.status) === t);
  const count = (t: Tab) => everything.filter((p) => inTab(p, t)).length;
  const opened = want ? everything.find((p) => pkey(p) === want) : undefined;
  const current: Tab = tab ?? (opened ? (hiddenSet.has(pkey(opened)) ? "archived" : stageOf(opened.status)) : count("active") ? "active" : count("pre") ? "pre" : "closed");
  const needle = find.trim().toLowerCase();
  const rows = everything
    .filter((p) => inTab(p, current))
    .filter((p) => city === "all" || p.jurisdiction === city)
    .filter((p) => !needle || [names[pkey(p)], p.address, p.id, p.type].some((s) => s?.toLowerCase().includes(needle)))
    .map((p) => ({ p, next: nextInspection(p, inspections), st: shortStatus(p, inspections) }))
    .sort((a, b) => (a.st[1] === "bad" ? 0 : a.st[1] === "warn" ? 1 : 2) - (b.st[1] === "bad" ? 0 : b.st[1] === "warn" ? 1 : 2)
      || (a.next?.scheduledFor ?? "9").localeCompare(b.next?.scheduledFor ?? "9") || permitName(a.p, names).localeCompare(permitName(b.p, names)));

  const archive = async (p: Permit, hidden: boolean) => {
    setErr("");
    const next = new Set(hiddenSet);
    if (hidden) next.add(pkey(p)); else next.delete(pkey(p));
    setHid(next);
    const r = await api("/hide", { city: p.jurisdiction, id: p.id, hidden });
    if (!r.ok) { setHid(hiddenSet); setErr(r.message); }
  };
  const rename = async (p: Permit, name: string) => {
    setErr("");
    const before = nicks;
    setNicks({ ...nicks, [pkey(p)]: name.trim() });
    const r = await api<{ name: string }>("/nickname", { city: p.jurisdiction, id: p.id, name });
    if (r.ok) setNicks({ ...before, [pkey(p)]: r.data.name }); else { setNicks(before); setErr(r.message); }
  };
  const cityName = (id: string) => me.cities.find((c) => c.id === id)?.name ?? id;
  const sub = `${visible.length} permit${visible.length === 1 ? "" : "s"} in ${cities.length} cit${cities.length === 1 ? "y" : "ies"}. Tap a name to rename it.`;

  return (
    <>
      {head(sub)}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="tabs no-scrollbar max-w-full overflow-x-auto" role="tablist" aria-label="Stage">
          {TABS.filter(([t]) => t !== "archived" || count("archived") > 0).map(([t, l]) => (
            <button key={t} type="button" role="tab" aria-selected={current === t} className={`tab ${current === t ? "on" : ""}`} onClick={() => { setTab(t); setOpen(null); }}>
              {l} <b>{count(t)}</b>
            </button>
          ))}
        </div>
        <div className="no-scrollbar flex min-w-0 max-w-full gap-2 overflow-x-auto p-1" aria-label="City">
          {cities.length > 1 && <button type="button" aria-pressed={city === "all"} className={`chip ${city === "all" ? "on" : ""}`} onClick={() => setCity("all")}>All cities <b>{visible.length}</b></button>}
          {cities.map((c) => (
            <button key={c.id} type="button" aria-pressed={city === c.id || cities.length === 1} className={`chip ${city === c.id || cities.length === 1 ? "on" : ""}`} onClick={() => setCity(c.id)}>
              {me.cities.find((x) => x.id === c.id)?.name ?? c.name} <b>{visible.filter((p) => p.jurisdiction === c.id).length}</b>
            </button>
          ))}
          <Link href="/dashboard/connect" className="chip add"><Icon name="plus" size={14} />Add cities</Link>
        </div>
        <label className="relative ml-auto w-full sm:w-64">
          <span className="sr-only">Search name or permit number</span>
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3"><Icon name="search" /></span>
          <input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search name or permit #" className="field" />
        </label>
      </div>
      {err && <div className="mb-3" role="alert"><Note tone="bad">{err}</Note></div>}

      <section className="tile !px-3 !py-4 sm:!px-4" aria-label="Permits">
        <div className="pt-h" aria-hidden><span /><span>Nickname</span><span>City</span><span>Status</span><span>Next inspection</span><span /></div>
        {rows.length === 0 && <p className="p-5 text-ink-2">{needle ? "No permit matches that search." : current === "archived" ? "Nothing archived." : "Nothing in this stage."}</p>}
        <ul className="flex flex-col gap-1">
          {rows.map(({ p, next, st }) => (
            <PermitRow key={pkey(p)} p={p} next={next} st={st} name={permitName(p, names)} named={!!names[pkey(p)]} city={cityName(p.jurisdiction)}
              insp={forPermit(p, inspections)} inspLoading={board.inspLoading} open={open === pkey(p)} toggle={() => setOpen(open === pkey(p) ? null : pkey(p))}
              archived={current === "archived"} archive={(h) => archive(p, h)} rename={(n) => rename(p, n)} />
          ))}
        </ul>
      </section>
    </>
  );
}

function PermitRow({ p, next, st, name, named, city, insp, inspLoading, open, toggle, archived, archive, rename }: {
  p: Permit; next?: Inspection; st: [string, ReturnType<typeof shortStatus>[1]]; name: string; named: boolean; city: string; insp: Inspection[]; inspLoading: boolean;
  open: boolean; toggle: () => void; archived: boolean; archive: (hidden: boolean) => void; rename: (name: string) => void;
}) {
  const [edit, setEdit] = useState(false);
  const failed = insp.some((i) => i.status === "failed") && !next;
  const nextText = next ? <>{whenDay(next.scheduledFor!).replace(/^t/, "T")} <span className="text-ink-3">· {next.type.toLowerCase()}</span></>
    : failed ? <span className="text-ink-3">Re-inspect needed</span>
    : insp.some((i) => i.status === "needed") ? <span className="text-ink-3">Needs booking</span>
    : <span className="text-ink-3">None booked</span>;
  return (
    <li id={`p-${pkey(p)}`} className={open ? "pt-x" : ""}>
      <div className="pt-r">
        <button type="button" className="icon-btn" onClick={toggle} aria-expanded={open} aria-label={`${open ? "Hide" : "Show"} inspections for ${name}`}><Icon name="chevR" className="chev" /></button>
        <div className="min-w-0">
          {edit ? <NickForm initial={named ? name : ""} placeholder={name} done={(n) => { setEdit(false); if (n !== null) rename(n); }} /> : (
            <button type="button" className="group flex max-w-full items-center gap-2 text-left" onClick={() => setEdit(true)} aria-label={`Rename ${name}`}>
              <span className={`truncate font-semibold ${named ? "" : "text-ink-2"}`}>{name}</span>
              <span className="text-ink-3 group-hover:text-ink"><Icon name="pencil" size={13} /></span>
            </button>
          )}
          <p className="mono truncate">{p.id}<span className="m-only"> · {city}</span></p>
        </div>
        <span><span className="pill neu">{city}</span></span>
        <span><StatusChip label={st[0]} tone={st[1]} /><span className="m-only text-[13px] text-ink-3">{next ? `Next ${whenDay(next.scheduledFor!)}` : ""}</span></span>
        <span className="text-[14px]">{nextText}</span>
        <button type="button" className="icon-btn" onClick={() => archive(!archived)} aria-label={`${archived ? "Restore" : "Archive"} ${p.id}`} title={archived ? "Restore" : "Archive"}>
          <Icon name={archived ? "restore" : "archive"} />
        </button>
      </div>
      {open && <Inspections p={p} insp={insp} loading={inspLoading} />}
    </li>
  );
}

function NickForm({ initial, placeholder, done }: { initial: string; placeholder: string; done: (name: string | null) => void }) {
  const [v, setV] = useState(initial);
  const submit = (e: FormEvent) => { e.preventDefault(); done(v.trim() === initial ? null : v); };
  return (
    <form onSubmit={submit} className="flex gap-2">
      <input autoFocus value={v} maxLength={60} placeholder={placeholder} aria-label="Nickname" className="inp min-w-0 flex-1"
        onChange={(e) => setV(e.target.value)} onBlur={() => done(v.trim() === initial ? null : v)} onKeyDown={(e) => { if (e.key === "Escape") done(null); }} />
    </form>
  );
}

function Inspections({ p, insp, loading }: { p: Permit; insp: Inspection[]; loading: boolean }) {
  const [picked, setOpen] = useState<string | null | undefined>(undefined);
  const open = picked === undefined ? insp.find((i) => i.status === "failed")?.id ?? null : picked; // a failed one opens by itself
  const sorted = [...insp].sort((a, b) => (a.scheduledFor ?? "9").localeCompare(b.scheduledFor ?? "9"));
  return (
    <div className="pt-in">
      <p className="mb-2 flex items-center justify-between gap-3 text-[12px] uppercase tracking-[.06em] text-ink-3">
        <span>Inspections · {insp.length}</span>
        <Link href={permitHref(p)} className="flex min-h-9 items-center gap-1 normal-case tracking-normal text-[13px] hover:text-ink">Permit details<Icon name="chevR" size={14} /></Link>
      </p>
      {loading && !insp.length ? <p className="flex items-center gap-2 text-ink-2" role="status"><Spinner />Reading inspections from the city portal…</p>
        : !sorted.length ? <p className="text-ink-2">No inspections on this permit yet.</p> : (
        <ul className="flex flex-col">
          {sorted.map((i) => <InspRow key={i.id} i={i} p={p} open={open === i.id} toggle={() => setOpen(open === i.id ? null : i.id)} />)}
        </ul>
      )}
    </div>
  );
}

function InspRow({ i, p, open, toggle }: { i: Inspection; p: Permit; open: boolean; toggle: () => void }) {
  const [label, tone] = i.status === "needed" ? ["Not scheduled", "warn" as const] : inspLabel[i.status];
  return (
    <li className={open ? "ib" : ""}>
      <button type="button" className="ir" onClick={toggle} aria-expanded={open}>
        <span className="text-[14px] text-ink-3">{i.scheduledFor ? fmtDay(i.scheduledFor).replace(/, \d{4}$/, "") : "No date"}</span>
        <span className="min-w-0 truncate text-[14px] font-semibold">{i.type}</span>
        <StatusChip label={label} tone={tone} />
        <Icon name="chevR" className="chev" />
      </button>
      {open && <InspDetail i={i} p={p} />}
    </li>
  );
}

function InspDetail({ i, p }: { i: Inspection; p: Permit }) {
  const done = i.status === "passed" || i.status === "failed";
  const { res, reload } = useApi<Inspection>(done ? `/inspection?city=${encodeURIComponent(p.jurisdiction)}&permit=${encodeURIComponent(p.id)}&id=${encodeURIComponent(i.id)}` : null);
  const note = i.notes && i.notes.toLowerCase() !== inspLabel[i.status][0].toLowerCase() ? i.notes : "";
  const when = i.scheduledFor ? `${fmtDay(i.scheduledFor)}${daysFrom(i.scheduledFor) > 0 ? " (booked)" : ""}` : "No date yet";
  return (
    <div className="grid gap-4 px-3 pb-4 pt-1 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="min-w-0">
        <p className="text-[13px] text-ink-3">City result · {when}</p>
        {note && <p className="mt-1 text-[15px] text-ink-2">{note}</p>}
        {done ? (
          !res ? <p className="quote mt-2 flex items-center gap-2 text-[14px] text-ink-2" role="status"><Spinner />Reading the inspector's comment from the city. This can take a minute…</p>
          : !res.ok ? <p className="quote mt-2 text-[14px] text-ink-2">{res.message} <button type="button" onClick={reload} className="font-semibold text-ink underline underline-offset-4">Try again</button></p>
          : <blockquote className="quote mt-2"><p className="whitespace-pre-line text-[15px]">{res.data.comments ? `“${res.data.comments}”` : "The inspector left no comments."}</p></blockquote>
        ) : !note && <p className="mt-1 text-[15px] text-ink-2">{i.status === "scheduled" ? "Booked. The city posts the result after the visit." : i.status === "needed" ? "Not booked yet." : "No result from the city."}</p>}
      </div>
      <div className="flex flex-col items-stretch gap-2">
        <button type="button" disabled className="btn btn-off min-h-12 w-full" aria-describedby={`soon-${i.id}`}><Icon name="lock" />Schedule inspection</button>
        <p id={`soon-${i.id}`} className="text-center text-[13px] text-ink-3">Coming soon. Book on the city portal for now.</p>
      </div>
    </div>
  );
}
