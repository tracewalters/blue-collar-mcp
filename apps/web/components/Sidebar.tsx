"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Icon, type IconName } from "@/components/Dash";

/**
 * The dashboard nav. Add a module = add one entry here. `soon: true` greys it into the "Coming soon" group;
 * remove `soon` to ship it. `bottom: true` pins it to the bottom (Settings). `also` = other paths that light it up.
 */
type Item = { icon: IconName; label: string; route: string; soon?: true; bottom?: true; short?: string; also?: string[] };
export const NAV: Item[] = [
  { icon: "grid", label: "Dashboard", route: "/dashboard", short: "Home" },
  { icon: "doc", label: "Permits", route: "/dashboard/permits", also: ["/dashboard/permit"] },
  { icon: "case", label: "Jobs", route: "/dashboard/jobs" },
  { icon: "spark", label: "Brain", route: "/dashboard/brain", soon: true },
  { icon: "bot", label: "Agents", route: "/dashboard/agents", soon: true },
  { icon: "sliders", label: "Settings", route: "/dashboard/settings", bottom: true, also: ["/dashboard/connect"] },
];

const isOn = (path: string, i: Item) =>
  i.route === "/dashboard" ? path === "/dashboard" : [i.route, ...(i.also ?? [])].some((r) => path === r || path.startsWith(`${r}/`));

/** Theme and sidebar state live on <html> so CSS can apply them before first paint. Keys: bc.theme, bc.sidebar. */
const PREPAINT = `try{var d=document.documentElement;d.setAttribute("data-theme",localStorage.getItem("bc.theme")||"light");if(localStorage.getItem("bc.sidebar")==="closed")d.setAttribute("data-bc-side","closed")}catch(e){}`;

function applyPrefs() {
  try {
    const d = document.documentElement;
    d.setAttribute("data-theme", localStorage.getItem("bc.theme") || "light");
    if (localStorage.getItem("bc.sidebar") === "closed") d.setAttribute("data-bc-side", "closed");
  } catch {}
}

/** Runs while the HTML is parsed (hard loads). On soft navigations the effect below does the same job. */
export function Prepaint() {
  return <script type={typeof window === "undefined" ? "text/javascript" : "text/plain"} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: PREPAINT }} />;
}

export function Sidebar() {
  const path = usePathname();
  useEffect(applyPrefs, []);
  const toggle = () => {
    const d = document.documentElement, closed = d.getAttribute("data-bc-side") !== "closed";
    if (closed) d.setAttribute("data-bc-side", "closed"); else d.removeAttribute("data-bc-side");
    try { localStorage.setItem("bc.sidebar", closed ? "closed" : "open"); } catch {}
  };
  const row = (i: Item) => i.soon ? (
    <span key={i.route} className="nv soon" aria-disabled="true" data-tip={`${i.label} · coming soon`}>
      <Icon name={i.icon} /><span className="lbl">{i.label}</span><span className="soonp lbl">Soon</span><span className="sdot" aria-hidden />
    </span>
  ) : (
    <Link key={i.route} href={i.route} className={`nv ${isOn(path, i) ? "on" : ""}`} aria-current={isOn(path, i) ? "page" : undefined} data-tip={i.label}>
      <Icon name={i.icon} /><span className="lbl">{i.label}</span>
    </Link>
  );
  return (
    <>
      <aside className="side" aria-label="Dashboard">
        <Link href="/" className="logo"><span className="mark" aria-hidden>/</span><span className="lbl">Blue Collar</span></Link>
        <nav className="contents" aria-label="Sections">
          {NAV.filter((i) => !i.soon && !i.bottom).map(row)}
          {NAV.some((i) => i.soon) && <p className="grp"><span className="lbl">Coming soon</span></p>}
          {NAV.filter((i) => i.soon).map(row)}
          <span className="fill" />
          {NAV.filter((i) => i.bottom && !i.soon).map(row)}
        </nav>
        <button type="button" className="nv" onClick={toggle} data-tip="Expand" aria-label="Collapse or expand the sidebar">
          <Icon name="chevL" className="side-chev" /><span className="lbl">Collapse</span>
        </button>
      </aside>
      <nav className="bbar" aria-label="Dashboard">
        {NAV.filter((i) => !i.soon).map((i) => (
          <Link key={i.route} href={i.route} className={isOn(path, i) ? "on" : ""} aria-current={isOn(path, i) ? "page" : undefined} aria-label={i.label}>
            <Icon name={i.icon} size={20} /><span>{i.short ?? i.label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
