"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DashShell, Icon, Tile } from "@/components/Dash";
import { api, fmtDay, pendingCities, type Me } from "@/lib/dash";

// Settings: look, city logins, account. City logins live here (not in the nav); "Add cities" on Permits lands on the same page.

export default function Settings() {
  return <DashShell title="Settings" sub="Your look, your city logins and your account.">{(me) => <Body me={me} />}</DashShell>;
}

function Body({ me }: { me: Me }) {
  const [theme, setTheme] = useState("light");
  const [out, setOut] = useState(false);
  useEffect(() => setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light"), []);
  const pick = (t: string) => {
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem("bc.theme", t); } catch {}
    setTheme(t);
  };
  const signOut = async () => { await api("/signout", {}); setOut(true); window.location.href = "/signin"; };
  const pending = pendingCities(me);
  return (
    <div className="tgrid">
      <Tile icon="sun" title="Look" className="s6">
        <p className="text-ink-2">Light is easier to read outside. Dark is easier at night.</p>
        <div className="tabs mt-4" role="radiogroup" aria-label="Theme">
          {["light", "dark"].map((t) => (
            <button key={t} type="button" role="radio" aria-checked={theme === t} className={`tab ${theme === t ? "on" : ""}`} onClick={() => pick(t)}>{t === "light" ? "Light" : "Dark"}</button>
          ))}
        </div>
      </Tile>

      <Tile icon="case" title="Account" className="s6">
        <p className="text-ink-2">{me.account?.email ?? "No email on this company yet."}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/account" className="btn btn-sec">Connector link and sign-in</Link>
          <Link href="/billing" className="btn btn-sec">Billing</Link>
          <button type="button" className="btn btn-dark" onClick={signOut} disabled={out}>{out ? "Signing out…" : "Sign out"}</button>
        </div>
      </Tile>

      <Tile icon="pin" title="City logins" more={<Link href="/dashboard/connect" className="more">Add cities<Icon name="chevR" size={14} /></Link>}>
        <ul className="stack">
          {me.connections.map((c) => (
            <li key={c.id} className="row in"><span className="dot ok" aria-hidden /><b className="min-w-0 truncate font-semibold">{me.cities.find((x) => x.id === c.id)?.name ?? c.name}</b><span className="m hidden sm:inline">Connected {fmtDay(c.connectedAt)}</span>
              <span className="end"><Link href={`/dashboard/connect?city=${encodeURIComponent(c.id)}`} className="more">Manage<Icon name="chevR" size={14} /></Link></span></li>
          ))}
          {pending.map((c) => (
            <li key={c.id} className="row in"><span className="dot warn" aria-hidden /><b className="font-semibold">{c.name}</b><span className="m">Needs a login</span>
              <span className="end"><Link href={`/dashboard/connect?city=${encodeURIComponent(c.id)}`} className="btn btn-pri btn-pill">Connect</Link></span></li>
          ))}
          {!me.connections.length && !pending.length && <li className="text-ink-2">No cities yet. <Link href="/dashboard/connect" className="font-semibold text-ink underline underline-offset-4">Add one</Link>.</li>}
        </ul>
      </Tile>
    </div>
  );
}
