"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ago, api, pendingCities, type Fresh, type Inspections, type Me, type Permits, type Result, type Tone } from "@/lib/dash";

// Dashboard building blocks. Follows /TASTE.md "Dashboard (Scarlet-inspired)". Styles: app/dashboard/dashboard.css.

const PATHS = {
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /></>,
  doc: <><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M16 13H8M16 17H8M10 9H8" /></>,
  case: <><rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></>,
  spark: <><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" /><path d="M19 17v4M17 19h4" /></>,
  bot: <><rect x="3" y="8" width="18" height="12" rx="3" /><path d="M12 8V4M9 13v2M15 13v2" /></>,
  sliders: <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />,
  chevL: <path d="m15 18-6-6 6-6" />,
  chevR: <path d="m9 18 6-6-6-6" />,
  clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  refresh: <path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5" />,
  moon: <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  pulse: <path d="M22 12h-4l-3 9L9 3l-3 9H2" />,
  alert: <><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></>,
  cal: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>,
  glass: <path d="M5 22h14M5 2h14M17 22v-4.2a2 2 0 0 0-.6-1.4L12 12l-4.4 4.4a2 2 0 0 0-.6 1.4V22M7 2v4.2a2 2 0 0 0 .6 1.4L12 12l4.4-4.4a2 2 0 0 0 .6-1.4V2" />,
  check: <path d="M20 6 9 17l-5-5" />,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  plus: <path d="M12 5v14M5 12h14" />,
  drag: <><circle cx="9" cy="6" r="1" /><circle cx="15" cy="6" r="1" /><circle cx="9" cy="12" r="1" /><circle cx="15" cy="12" r="1" /><circle cx="9" cy="18" r="1" /><circle cx="15" cy="18" r="1" /></>,
  pencil: <path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />,
  archive: <><rect x="2" y="3" width="20" height="5" rx="1" /><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4" /></>,
  restore: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></>,
  lock: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></>,
  dollar: <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />,
  chat: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  pin: <><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></>,
};
export type IconName = keyof typeof PATHS;

/** 16px line icon, 1.5px-looking stroke, round caps (TASTE: tile headers and nav). */
export function Icon({ name, size = 16, className = "" }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg className={`ico ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {PATHS[name]}
    </svg>
  );
}

export const dot: Record<Tone, string> = { ok: "dot ok", warn: "dot warn", bad: "dot bad", idle: "dot idle" };

/** Status = dot + word in a tinted pill. When the tone changes (a city result lands), it crossfades and pulses once. */
export function StatusChip({ label, tone }: { label: string; tone: Tone }) {
  const prev = useRef(tone);
  const [pulse, setPulse] = useState(false);
  useEffect(() => {
    if (prev.current === tone) return;
    prev.current = tone;
    setPulse(true);
    const t = setTimeout(() => setPulse(false), 600);
    return () => clearTimeout(t);
  }, [tone]);
  return <span className={`pill ${tone} ${pulse ? "pulse" : ""}`}><span className="d" aria-hidden />{label}</span>;
}

export function Note({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-[15px] text-ink-2">
      <span className={`mt-2 ${dot[tone]}`} aria-hidden />{children}
    </p>
  );
}

export function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" onClick={onClick} aria-pressed={active} className={`chip ${active ? "on" : ""}`}>{children}</button>;
}

export const darkBtn = "btn btn-sec";
export const limeBtn = "btn btn-pri";

/** A tile: borderless card, radius 24. Optional header with a 28px icon circle. */
export function Tile({ icon, title, extra, more, className = "", children }: { icon?: IconName; title?: ReactNode; extra?: ReactNode; more?: ReactNode; className?: string; children?: ReactNode }) {
  return (
    <section className={`tile ${className}`}>
      {title && <h2 className="th">{icon && <span className="ic"><Icon name={icon} /></span>}{title}{extra}{more && <span className="ml-auto">{more}</span>}</h2>}
      {children}
    </section>
  );
}

export function More({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="more">{children}<Icon name="chevR" size={14} /></Link>;
}

export function SignedOut() {
  return (
    <section className="tile mx-auto mt-16 max-w-xl p-10 text-center">
      <h1 className="title">Sign in to see your permits</h1>
      <p className="mx-auto mt-4 max-w-md text-ink-2">Your dashboard is private to your company.</p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/signin" className={limeBtn}>Sign in</Link>
        <Link href="/signup" className="btn btn-dark">Start free</Link>
      </div>
    </section>
  );
}

export function Problem({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="tile my-10 text-center">
      <p className="text-lg">{message}</p>
      {retry && <button type="button" onClick={retry} className={`${darkBtn} mt-5`}>Try again</button>}
    </div>
  );
}

export function Loading({ slow }: { slow?: boolean }) {
  return (
    <div className="tile py-16 text-center" role="status">
      <p className="text-ink-2">Loading your permits…</p>
      {slow && <p className="mx-auto mt-2 max-w-sm text-[15px] text-ink-3">The first read from a city portal can take about a minute. After that it's quick.</p>}
    </div>
  );
}

/** Loads one API path. Any 401 flips the whole page to the signed-out view. */
export function useApi<T>(path: string | null) {
  const [res, setRes] = useState<Result<T> | null>(null);
  const load = useCallback(() => { if (path) { setRes(null); api<T>(path).then(setRes); } }, [path]);
  useEffect(load, [load]);
  return { res, reload: load };
}

/**
 * Loads a portal read and keeps it fresh. The server answers at once from its cache; when it says a refresh
 * is running, we ask our server again every few seconds until the new data lands. `refresh()` forces a portal read.
 * Old data stays on screen the whole time.
 */
export function useFresh<T extends Fresh>(path: string) {
  const [res, setRes] = useState<Result<T> | null>(null);
  const [forcing, setForcing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const load = useCallback(async (force = false) => {
    clearTimeout(timer.current);
    if (force) setForcing(true);
    const r = await api<T>(`${path}${force ? `${path.includes("?") ? "&" : "?"}refresh=1` : ""}`);
    setForcing(false);
    setRes((old) => (!r.ok && old?.ok && !r.signedOut ? old : r)); // keep old data if a refresh call fails
    if (r.ok && r.data.refreshing) timer.current = setTimeout(() => load(), 5000);
  }, [path]);
  useEffect(() => { load(); return () => clearTimeout(timer.current); }, [load]);
  const busy = forcing || (res?.ok === true && res.data.refreshing);
  return { res, busy, refresh: () => load(true) };
}

export type FreshRow = { at: string | null; busy: boolean; error?: string; onRefresh: () => void };

const freshText = (f: FreshRow) => (f.busy ? "Checking the city portal…" : f.at ? `Checked with the city ${ago(f.at)}` : "Not checked with the city yet");

/** Light/dark toggle. Sets <html data-theme>, shared with the marketing site; saved as bc.theme. */
export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.getAttribute("data-theme") === "dark"), []);
  const flip = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("bc.theme", next); } catch {}
    setDark(!dark);
  };
  return (
    <button type="button" onClick={flip} className="btn btn-sec btn-round" aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"}>
      <Icon name={dark ? "sun" : "moon"} />
    </button>
  );
}

/**
 * Page header for every dashboard page: eyebrow (name · company), one display title, a one-line subtitle,
 * and on the right the freshness note, Refresh, any page actions and the theme toggle. On phones the logo leads.
 */
export function Head({ me, title, sub, fresh, actions }: { me?: Me; title: ReactNode; sub?: ReactNode; fresh?: FreshRow; actions?: ReactNode }) {
  const pending = me ? pendingCities(me).length : 0;
  return (
    <>
      <header className="hd">
        <Link href="/" className="m-logo"><span className="mark" aria-hidden>/</span>Blue Collar</Link>
        <div className="hd-t">
          {me && <p className="eb">{me.userName ? `${me.userName} · ` : ""}{me.company}{fresh && <span className="eb-fr"> · {fresh.busy ? "checking…" : fresh.at ? `checked ${ago(fresh.at)}` : "not checked yet"}</span>}</p>}
          <h1 className="title">{title}</h1>
          {sub && <p className="sub">{sub}</p>}
        </div>
        <div className="hd-a">
          {fresh && (
            <>
              <p className="fr" role="status" aria-live="polite">
                <Icon name="clock" />{freshText(fresh)}
                {!fresh.busy && fresh.error && <span className="flex items-center gap-2"><span className="dot warn" aria-hidden />Last check failed</span>}
              </p>
              <button type="button" onClick={fresh.onRefresh} disabled={fresh.busy} className="btn btn-sec" aria-label="Refresh from the city">
                <Icon name="refresh" className={fresh.busy ? "spin" : ""} /><span className="bl">{fresh.busy ? "Refreshing…" : "Refresh"}</span>
              </button>
            </>
          )}
          {actions}
          <ThemeToggle />
        </div>
      </header>
      {pending > 0 && <NeedsLogin n={pending} />}
    </>
  );
}

export const Spinner = () => <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-[var(--line)] border-t-[var(--ink)]" aria-hidden />;

/**
 * Page frame for every dashboard page: loads /api/me and handles signed-out and server-down.
 * With `title`, it draws a plain header too; pages with a freshness row draw their own <Head>.
 */
export function DashShell({ children, title, sub }: { title?: ReactNode; sub?: ReactNode; children: (me: Me, reloadMe: () => void) => ReactNode }) {
  const { res, reload } = useApi<Me>("/me");
  if (res && !res.ok && res.signedOut) return <SignedOut />;
  if (!res) return <><Head title={title ?? " "} /><Skeleton /></>;
  if (!res.ok) return <><Head title={title ?? "Dashboard"} /><Problem message={res.message} retry={reload} /></>;
  return <>{title && <Head me={res.data} title={title} sub={sub} />}{children(res.data, reload)}</>;
}

export function Skeleton() {
  return (
    <div className="tgrid" role="status" aria-label="Loading">
      <div className="skel" /><div className="skel s5" /><div className="skel s4" /><div className="skel s3" />
    </div>
  );
}

function NeedsLogin({ n }: { n: number }) {
  return (
    <Link href="/dashboard/connect" className="tile mb-4 flex min-h-12 items-center justify-between gap-3 !py-3">
      <span className="flex items-center gap-3 text-[15px]"><span className="dot warn" aria-hidden />{n} {n === 1 ? "city still needs" : "cities still need"} a login</span>
      <span className="flex shrink-0 items-center gap-1 text-[15px] font-semibold">Connect <Icon name="chevR" size={14} /></span>
    </Link>
  );
}

/** Permits and inspections for the whole company, each kept fresh, with one freshness row for both. */
export function useBoard() {
  const permits = useFresh<Permits>("/permits?includeHidden=1");
  const insp = useFresh<Inspections>("/inspections");
  const signedOut = [permits.res, insp.res].some((r) => r && !r.ok && r.signedOut);
  const p = permits.res?.ok ? permits.res.data : null;
  const i = insp.res?.ok ? insp.res.data : null;
  return {
    signedOut,
    res: permits.res,
    permits: p?.permits ?? [],
    hidden: p?.hidden ?? [],
    nicknames: p?.nicknames ?? {},
    inspections: i?.inspections ?? [],
    inspLoading: !insp.res,
    inspFailed: insp.res?.ok === false,
    fresh: {
      at: [p?.fetchedAt, i?.fetchedAt].filter((x): x is string => !!x).sort()[0] ?? null, // the older of the two
      busy: permits.busy || insp.busy,
      error: p?.refreshError ?? i?.refreshError,
      onRefresh: () => { permits.refresh(); insp.refresh(); },
    } satisfies FreshRow,
  };
}

export function AskClaude({ prompts }: { prompts: string[] }) {
  return (
    <Tile icon="chat" title="Ask Claude">
      <p className="text-ink-2">Claude reads the same permits. Try one of these in chat:</p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {prompts.map((p) => <li key={p} className="min-w-0"><span className="pill neu !text-[14px] !py-1.5">{p}</span></li>)}
      </ul>
    </Tile>
  );
}

/** Counts up from 0 on the first load of a session (motion-f). Whole numbers, 600ms ease-out; skipped for reduced motion. */
export function useCountUp(n: number) {
  const [v, setV] = useState(n);
  useEffect(() => {
    let seen = true;
    try { seen = sessionStorage.getItem("bc.counted") === "1"; } catch {}
    if (seen || n <= 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(n); return; }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 600);
      setV(Math.round(n * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step); else try { sessionStorage.setItem("bc.counted", "1"); } catch {}
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  return v;
}

export function Toast({ children }: { children: ReactNode }) {
  return <div className="toast" role="status"><span className="tk"><Icon name="check" size={14} /></span>{children}</div>;
}
