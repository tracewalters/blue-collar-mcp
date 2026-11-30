"use client";
// Marketing hero, option 3 "Ask your AI" (docs/design/2026-11-hero-v2, Track 1 "Head to system").
// Plain canvas + DOM overlays, no dependency. Desktop: pinned scroll scrub across 4 scenes.
// Phones: scene cards in a horizontal scroll-snap row. Reduced motion: still house, no scrub, no ripple.
// Always dark: the light CSS sits behind an unused "hero-light" class (see hero.css).
import { useEffect, useRef, useState } from "react";
import { Caveat } from "next/font/google";
import "./hero.css";

const caveat = Caveat({ subsets: ["latin"], weight: "700", variable: "--font-caveat" });

type Msg = { who: "u"; text: string } | { who: "a"; kind: "hello" | "tools" | "approve" | "list" | "text"; text?: string };
type NodeId = "permit" | "inspection" | "schedule" | "sub" | "materials";

const SCENES = [
  { l1: "Ask your AI.", l2: "The job ", acc: "runs itself.", sub: "Your jobs live in your head. Say them in Claude, ChatGPT or any MCP agent.", learned: 0, short: "Ask" },
  { l1: "Say it once.", l2: "It ", acc: "stays said.", sub: "Every ask lands on the house. Permit, inspection, schedule. One place.", learned: 3, short: "Say it once" },
  { l1: "Every button", l2: "", acc: "pushes itself.", sub: "You ask. Your AI pushes the buttons. You approve every write.", learned: 41, short: "It runs" },
  { l1: "Ten jobs.", l2: "Same ", acc: "calm.", sub: "Better every job. Your AI learns each city and gets faster.", learned: 247, short: "Ten jobs" },
];
const TOASTS = ["", "Learned: permit # is BLD-24-1182", "Learned: Mesa needs 3 days notice for framing", ""];
const BOOK = "book my framing inspection";
const DUE = "what is due this week?";
const sceneChat = (s: number): Msg[] =>
  s === 0 ? [{ who: "a", kind: "hello" }]
  : s === 1 ? [{ who: "u", text: BOOK }, { who: "a", kind: "tools" }]
  : s === 2 ? [{ who: "u", text: BOOK }, { who: "a", kind: "approve" }]
  : [{ who: "u", text: DUE }, { who: "a", kind: "list" }];

// House model: x across, y up, z toward the viewer. Gables at the front and back.
const W = 0.9, D = 1.15, H = 1, R = 1.6;
type V3 = [number, number, number];
const NODES: { id: NodeId; label: string; live: boolean; at: V3; cmd: string; ask?: string }[] = [
  { id: "permit", label: "Permit", live: true, at: [0, R, D], cmd: "/ permit-status", ask: "is my permit issued?" },
  { id: "inspection", label: "Inspection", live: true, at: [W, H, D], cmd: "/ book-inspection", ask: BOOK },
  { id: "schedule", label: "Schedule", live: false, at: [0, R, -D], cmd: "Coming soon" },
  { id: "sub", label: "Sub", live: false, at: [-W, H * 0.45, D], cmd: "Coming soon" },
  { id: "materials", label: "Materials", live: false, at: [W, 0, -D], cmd: "Coming soon" },
];
const NOTES: { t: string; node: NodeId; at: [number, number]; r: number }[] = [
  { t: "framing insp. thu?", node: "inspection", at: [0.1, 0.1], r: -4 },
  { t: "call roofer", node: "sub", at: [0.74, 0.06], r: 5 },
  { t: "Mesa: 3 days notice?", node: "schedule", at: [0.58, 0.38], r: -3 },
  { t: "lumber for Fri", node: "materials", at: [0.04, 0.5], r: 3 },
  { t: "permit # ???", node: "permit", at: [0.76, 0.68], r: -5 },
  { t: "text electrician", node: "sub", at: [0.16, 0.82], r: 2 },
];
const MOBILE_NOTES: [number, number][] = [[0.02, 0.02], [0.52, 0.24], [0.1, 0.52]];
const TRADES: [string, number, number][] = [["Framer", 0.3, 0.2], ["Plumber", 0.42, 0.62], ["Electrician", 0.82, 0.86]];
const JOBS = [
  ["1831 N Alma", "Final insp. Fri 1:00", "Sub: Valley Electric"], ["77 W Pecos", "Permit in review", "Day 6 of 10"], ["950 E Baseline", "Rough plumbing passed", "Learned: 2 day lead"],
  ["210 S Hall", "Corrections due Fri", "Sent to drafter"], ["4412 E Chulla St", "Framing insp. Thu 9:00", "Sub: Ruiz Framing, confirmed"], ["19 W Pecos", "Final insp. Fri 1:00", "Avondale"],
  ["3305 E Mckellips", "Permit issued", "Inspection next"], ["66 N Gilbert", "Footing insp. passed", "Framing next week"], ["5120 W Elm", "Permit submitted", "Waiting on city"],
];

const VX: V3[] = [[-W, 0, -D], [W, 0, -D], [W, 0, D], [-W, 0, D], [-W, H, -D], [W, H, -D], [W, H, D], [-W, H, D], [0, R, -D], [0, R, D]];
// Solid faces for the small houses (hidden lines removed by painting far faces first).
const FACES = [[0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5], [4, 5, 8], [7, 6, 9], [4, 7, 9, 8], [5, 6, 9, 8]];
function edges(): [V3, V3, boolean][] {
  const v = VX;
  const major = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [1, 5], [2, 6], [3, 7], [4, 5], [6, 7], [5, 6], [7, 4], [4, 8], [8, 5], [7, 9], [9, 6], [8, 9]];
  const e: [V3, V3, boolean][] = major.map(([a, b]) => [v[a], v[b], true]);
  for (let i = 1; i < 4; i++) { const x = -W + (2 * W * i) / 4; e.push([[x, 0, D], [x, H, D], false], [[x, 0, -D], [x, H, -D], false]); }
  for (let i = 1; i < 6; i++) { const z = -D + (2 * D * i) / 6; e.push([[W, 0, z], [W, H, z], false], [[-W, 0, z], [-W, H, z], false], [[W, H, z], [0, R, z], false], [[-W, H, z], [0, R, z], false]); }
  e.push([[0, H, D], [0, R, D], false], [[0, H, -D], [0, R, -D], false]);
  return e;
}
const EDGES = edges();
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function reply(text: string): { msg: Msg; fire: NodeId; learned: string } {
  const t = text.toLowerCase();
  if (/due|week|today|next|left/.test(t)) return { msg: { who: "a", kind: "list" }, fire: "inspection", learned: "Learned: you check the week on Mondays" };
  if (/book|inspect|schedul|framing/.test(t)) return { msg: { who: "a", kind: "approve" }, fire: "inspection", learned: "Learned: Mesa needs 3 days notice for framing" };
  if (/permit|status|issued|bld/.test(t)) return { msg: { who: "a", kind: "text", text: "Permit BLD-24-1182 is issued. Next up: the framing inspection." }, fire: "permit", learned: "Learned: permit # is BLD-24-1182" };
  return { msg: { who: "a", kind: "text", text: "Permits and inspections are live today. Schedule, subs and materials are coming soon. Try “what is due this week?”" }, fire: "permit", learned: "" };
}

export function Hero() {
  const [scene, setScene] = useState(0);
  const [custom, setCustom] = useState<Msg[] | null>(null);
  const [draft, setDraft] = useState("");
  const [touched, setTouched] = useState(false);
  const [typed, setTyped] = useState(0);
  const [fired, setFired] = useState<NodeId | null>(null);
  const [toast, setToast] = useState("");
  const [tip, setTip] = useState<NodeId | null>(null);
  const [job, setJob] = useState(4);

  const root = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null), leftCol = useRef<HTMLDivElement>(null), chatBox = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLDivElement>(null), learnedEl = useRef<HTMLElement>(null), pctEl = useRef<HTMLSpanElement>(null);
  const nodeEls = useRef<(HTMLDivElement | null)[]>([]), noteEls = useRef<(HTMLDivElement | null)[]>([]), tradeEls = useRef<(HTMLDivElement | null)[]>([]);
  const jobEls = useRef<(HTMLButtonElement | null)[]>([]), cardEl = useRef<HTMLDivElement>(null), glowEl = useRef<HTMLDivElement>(null), scenesRow = useRef<HTMLOListElement>(null);
  const st = useRef({ scene: 0, fired: null as NodeId | null, job: 4, extra: 0, draw: () => {} });
  st.current.scene = scene; st.current.fired = fired; st.current.job = job;

  // Chat follows the scene until the visitor types their own ask.
  useEffect(() => { setCustom(null); setToast(TOASTS[scene]); st.current.extra = 0; st.current.draw(); }, [scene]);
  useEffect(() => { st.current.draw(); }, [fired, job]);
  useEffect(() => { log.current?.scrollTo({ top: 1e5 }); }, [custom, scene]);
  // Type the demo ask into the box once, while scene 1 is on screen.
  useEffect(() => {
    if (scene !== 0 || touched || typed >= BOOK.length) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { setTyped(BOOK.length); return; }
    const id = setTimeout(() => setTyped((n) => n + 1), typed === 0 ? 900 : 65);
    return () => clearTimeout(id);
  }, [scene, typed, touched]);

  function fire(id: NodeId) { setFired(id); setTimeout(() => setFired((f) => (f === id ? null : f)), 2600); }
  function send(text: string) {
    text = text.trim(); if (!text) return;
    const r = reply(text), base: Msg[] = [...(custom ?? sceneChat(st.current.scene)), { who: "u", text }];
    setCustom(base); setDraft(""); setTouched(true);
    const now = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => { setCustom([...base, r.msg]); fire(r.fire); if (r.learned) { setToast(r.learned); st.current.extra += 1; } }, now ? 0 : 650);
  }
  function approve() {
    setCustom([...(custom ?? sceneChat(st.current.scene)), { who: "a", kind: "text", text: "This is a demo, so nothing was booked. In your AI, this is where it books with the city, only after you approve." }]);
    fire("inspection"); st.current.extra += 1; setToast("Learned: you book framing first thing Thursday");
  }

  // Canvas engine. One effect, refs only, React re-renders never touch the frame loop.
  useEffect(() => {
    const cv = canvas.current!, ctx = cv.getContext("2d")!, wr = wrap.current!, sec = root.current!;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)"), pinQ = matchMedia("(min-width: 1024px) and (prefers-reduced-motion: no-preference)");
    let w = 0, h = 0, dpr = 1, raf = 0, running = false, visible = true, last = 0, slow = 0, low = false;
    let col = { wire: "", wire2: "", dot: "", glow: "", bg: "", lime: "#d4ff1f", ink: "" };
    let ptr: { x: number; y: number } | null = null, drag: { x: number; yaw: number; moved: boolean } | null = null, dragYaw = 0;
    const rings: { x: number; y: number; t: number }[] = [];
    let dock = 0, zoom = 0, learned = 0, p = 0, boost = 0;
    if (reduce.matches) setScene(2); // still version: the wired house with every node showing

    type Pt = { sx: number; sy: number; ph: number; a: V3; b: V3; t: number; ox: number; oy: number; r: number };
    let pts: Pt[] = [];
    const build = (n: number) => {
      const lens = EDGES.map(([a, b, m]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * (m ? 3 : 0.6));
      const total = lens.reduce((s, x) => s + x, 0);
      pts = Array.from({ length: n }, () => {
        let r = Math.random() * total, i = 0; while (r > lens[i] && i < lens.length - 1) r -= lens[i++];
        return { sx: Math.random(), sy: Math.random(), ph: Math.random() * 6.28, a: EDGES[i][0], b: EDGES[i][1], t: Math.random(), ox: 0, oy: 0, r: 0.8 + Math.random() * 1.1 };
      });
    };
    const mobile = () => w < 700;
    build(mobile() ? 90 : 220);

    const readColors = () => {
      const cs = getComputedStyle(sec);
      const g = (k: string) => cs.getPropertyValue(k).trim();
      col = { wire: g("--h-wire"), wire2: g("--h-wire2"), dot: g("--h-dot"), glow: g("--h-glow"), bg: g("--h-bg"), lime: "#d4ff1f", ink: g("--h-ink") };
    };
    const resize = () => {
      const r = wr.getBoundingClientRect(); w = r.width; h = r.height; dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + "px"; cv.style.height = h + "px";
      if (!low && pts.length !== (mobile() ? 90 : 220)) build(mobile() ? 90 : 220);
      draw(performance.now());
    };
    // Where the house sits: right of the chat column on desktop, centered in its box on phones.
    const frame = () => {
      const lc = leftCol.current!.getBoundingClientRect(), wrr = wr.getBoundingClientRect();
      const side = w >= 1000 ? lc.right - wrr.left + 24 : 0, areaW = w - side;
      const S = side ? Math.min(areaW / 4.1, h / 4.4) : Math.min(w / 4.6, h / 3.8);
      return { side, areaW, cx: side + areaW * (side ? 0.45 : 0.5), cy: side ? h * 0.55 : h * 0.5, S };
    };
    const proj = (v: V3, yaw: number, cx: number, cy: number, S: number): [number, number] => {
      const c = Math.cos(yaw), s = Math.sin(yaw), X = v[0] * c + v[2] * s, Z = -v[0] * s + v[2] * c, y = v[1] - 0.8, cp = 0.97, sp = 0.25;
      const Y = y * cp - Z * sp, f = 7 / (7 - (Z * cp + y * sp));
      return [cx + X * f * S, cy - Y * f * S];
    };

    function draw(now: number) {
      const sc = st.current.scene, still = reduce.matches, t = still ? 0 : now / 1000;
      // Progress: pinned scrub on desktop, scene steps elsewhere.
      if (pinQ.matches) {
        const r = sec.getBoundingClientRect(), span = r.height - (stage.current?.offsetHeight ?? 0);
        p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
        const s = p < 0.18 ? 0 : p < 0.4 ? 1 : p < 0.6 ? 2 : 3;
        if (s !== sc) setScene(s);
        dock = ss(0.03, 0.26, p); zoom = ss(0.58, 0.76, p);
        if (pctEl.current) pctEl.current.textContent = `${Math.round(p * 100)}%`;
      } else {
        const k = still ? 1 : 0.08;
        dock = lerp(dock, sc >= 1 ? 1 : 0, k); zoom = lerp(zoom, sc === 3 ? 1 : 0, k);
      }
      // A visitor's own ask pulls the notes into the house for a moment, even on scene 1.
      boost = still ? (st.current.fired ? 1 : 0) : lerp(boost, st.current.fired ? 1 : 0, 0.06);
      if (zoom < 0.5) dock = Math.max(dock, boost);
      const target = SCENES[st.current.scene].learned + st.current.extra;
      learned = still || Math.abs(target - learned) < 0.6 ? target : learned + (target - learned) * 0.1;
      if (learnedEl.current) learnedEl.current.textContent = String(Math.round(learned));

      const { side, areaW, cx, cy, S } = frame();
      const yaw = -0.62 + (still ? 0 : Math.sin(t * 0.25) * 0.1) + dragYaw;
      const hs = S * (1 - 0.72 * zoom), hcy = cy - zoom * S * 0.2, houseA = 1 - zoom;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);

      // Soft lime bloom behind the stage.
      if (glowEl.current) { const r = Math.max(areaW, h) * 0.5; glowEl.current.style.transform = `translate(${cx - r}px, ${cy - r}px)`; glowEl.current.style.width = glowEl.current.style.height = `${2 * r}px`; }

      // Wires fade in as the notes dock.
      if (dock > 0.02 && houseA > 0.02) {
        ctx.lineCap = "round";
        for (const major of [false, true]) {
          ctx.globalAlpha = ss(0.4, 1, dock) * houseA * (major ? 1 : 0.55); ctx.strokeStyle = major ? col.wire : col.wire2; ctx.lineWidth = major ? 1.4 : 1;
          ctx.beginPath();
          for (const [a, b, m] of EDGES) { if (m !== major) continue; const A = proj(a, yaw, cx, hcy, hs), B = proj(b, yaw, cx, hcy, hs); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      const at = (id: NodeId) => proj(NODES.find((n) => n.id === id)!.at, yaw, cx, hcy, hs);

      // Lime pulse Permit -> Inspection when the job runs, or when a visitor fires a node.
      const f = st.current.fired, run = (sc === 2 || f) && dock > 0.6 && houseA > 0.3;
      if (run) {
        const A = at("permit"), B = at("inspection"), k = still ? 1 : (t * 0.7) % 1;
        ctx.globalAlpha = houseA; ctx.strokeStyle = col.lime; ctx.lineWidth = 3; ctx.shadowColor = col.lime; ctx.shadowBlur = still || low ? 0 : 12;
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); ctx.shadowBlur = 0;
        if (!still) { ctx.fillStyle = col.lime; ctx.beginPath(); ctx.arc(lerp(A[0], B[0], k), lerp(A[1], B[1], k), 5, 0, 7); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
      // Dashed signal from the chat to the node it fires (desktop only).
      if (side && chatBox.current && (sc === 1 || sc === 2 || f) && dock > 0.5 && houseA > 0.3) {
        const cb = chatBox.current.getBoundingClientRect(), wrr = wr.getBoundingClientRect();
        const x0 = cb.right - wrr.left, y0 = cb.top - wrr.top + cb.height * 0.42, B = at(f ?? "inspection");
        ctx.setLineDash([5, 7]); ctx.lineDashOffset = -t * 30; ctx.strokeStyle = col.lime; ctx.globalAlpha = 0.65 * houseA; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + B[0]) / 2, Math.max(y0, B[1]) + 40, B[0], B[1]); ctx.stroke();
        ctx.setLineDash([]); ctx.globalAlpha = 1;
      }

      // Dots: scattered thoughts that snap onto the frame. They dodge the pointer.
      ctx.fillStyle = col.dot; ctx.globalAlpha = 0.35 + 0.65 * (1 - zoom * 0.6); ctx.beginPath();
      for (const q of pts) {
        const T: V3 = [lerp(q.a[0], q.b[0], q.t), lerp(q.a[1], q.b[1], q.t), lerp(q.a[2], q.b[2], q.t)];
        const P = proj(T, yaw, cx, hcy, hs);
        const fx = side + q.sx * areaW + Math.sin(t * 0.5 + q.ph) * 8, fy = q.sy * h + Math.cos(t * 0.4 + q.ph) * 8;
        const k = dock * (1 - zoom * 0.85);
        let x = lerp(fx, P[0], k), y = lerp(fy, P[1], k), px = 0, py = 0;
        if (!still) {
          if (ptr) { const dx = x - ptr.x, dy = y - ptr.y, d = Math.hypot(dx, dy); if (d < 130 && d > 0.1) { const m = ((1 - d / 130) ** 2) * 34; px += (dx / d) * m; py += (dy / d) * m; } }
          for (const g of rings) { const age = (now - g.t) / 1000, rad = age * 420, dx = x - g.x, dy = y - g.y, d = Math.hypot(dx, dy); if (Math.abs(d - rad) < 50 && d > 0.1) { const m = (1 - Math.abs(d - rad) / 50) * 26 * (1 - age); px += (dx / d) * m; py += (dy / d) * m; } }
          q.ox += (px - q.ox) * 0.14; q.oy += (py - q.oy) * 0.14;
        }
        ctx.moveTo(x + q.ox + q.r, y + q.oy); ctx.arc(x + q.ox, y + q.oy, q.r, 0, 7);
      }
      ctx.fill(); ctx.globalAlpha = 1;
      for (let i = rings.length - 1; i >= 0; i--) {
        const age = (now - rings[i].t) / 1000; if (age > 0.9) { rings.splice(i, 1); continue; }
        ctx.strokeStyle = col.lime; ctx.globalAlpha = (1 - age / 0.9) * 0.7; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(rings[i].x, rings[i].y, age * 420, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
      }

      // Ten jobs: the house steps back into a block of nine.
      const jobs: [number, number][] = [];
      if (zoom > 0.02) {
        const ms = S * 0.24 * (0.6 + 0.4 * zoom), gx = S * 0.66, gy = S * 0.4;
        const my = 0.62, c = Math.cos(my), s = Math.sin(my), depth = (v: V3) => (-v[0] * s + v[2] * c) * 0.97 + (v[1] - 0.8) * 0.25;
        const faces = [...FACES].sort((f, g) => f.reduce((t, k) => t + depth(VX[k]), 0) / f.length - g.reduce((t, k) => t + depth(VX[k]), 0) / g.length);
        for (let i = 0; i < 9; i++) { const a = (i % 3) - 1, b = Math.floor(i / 3) - 1; jobs.push([cx + (a - b) * gx, cy + (a + b) * gy - S * 0.05]); }
        [0, 1, 3, 2, 4, 6, 5, 7, 8].forEach((i) => {
          const [ox, oy] = jobs[i], hot = i === st.current.job;
          ctx.globalAlpha = zoom; ctx.strokeStyle = hot ? col.lime : col.wire; ctx.lineWidth = hot ? 2 : 1.3; ctx.lineJoin = "round";
          for (const f of faces) {
            ctx.beginPath(); f.forEach((k, j) => { const P = proj(VX[k], my, ox, oy, ms); if (j) ctx.lineTo(P[0], P[1]); else ctx.moveTo(P[0], P[1]); }); ctx.closePath();
            ctx.fillStyle = col.bg; ctx.fill(); if (hot) { ctx.fillStyle = "rgba(212,255,31,.14)"; ctx.fill(); }
            ctx.stroke();
          }
        });
        ctx.globalAlpha = 1;
      }

      // DOM overlays: nodes, notes, trade tags, job buttons and the job card.
      NODES.forEach((n, i) => {
        const el = nodeEls.current[i]; if (!el) return;
        let [x, y] = proj(n.at, yaw, cx, hcy, hs);
        if (ptr && !still) { const dx = x - ptr.x, dy = y - ptr.y, d = Math.hypot(dx, dy); if (d < 110 && d > 1) { const m = ((1 - d / 110) ** 2) * 14; x += (dx / d) * m; y += (dy / d) * m; } }
        const a = ss(0.5, 0.9, dock) * houseA, flip = x > cx + S * 0.75;
        el.classList.toggle("flip", flip); if (flip) x -= el.offsetWidth - 28;
        el.style.transform = `translate(${x}px, ${y}px)`; el.style.opacity = String(a); el.style.visibility = a < 0.05 ? "hidden" : "visible";
      });
      NOTES.forEach((n, i) => {
        const el = noteEls.current[i]; if (!el) return;
        const [tx, ty] = at(n.node), k = ss(0.05, 0.85, dock), m = side ? n.at : MOBILE_NOTES[i] ?? n.at, x = lerp(side + m[0] * areaW * (side ? 0.82 : 1), tx, k), y = lerp((side ? 20 : 56) + m[1] * (h - (side ? 80 : 110)), ty, k);
        const dx = still ? 0 : Math.sin(t * 0.6 + i) * 4, a = 1 - ss(0.55, 0.95, dock);
        el.style.transform = `translate(${x + dx}px, ${y}px) rotate(${n.r}deg) scale(${1 - 0.6 * k})`; el.style.opacity = String(a); el.style.visibility = a < 0.05 ? "hidden" : "visible";
      });
      TRADES.forEach(([, fx, fy], i) => {
        const el = tradeEls.current[i]; if (!el) return;
        el.style.transform = `translate(${side + fx * areaW}px, ${fy * h}px)`; el.style.opacity = String(1 - ss(0, 0.3, dock));
      });
      jobs.forEach(([x, y], i) => { const el = jobEls.current[i]; if (el) { el.style.transform = `translate(${x - 40}px, ${y - 40}px)`; el.style.visibility = zoom > 0.6 ? "visible" : "hidden"; } });
      if (cardEl.current) {
        const j = jobs[st.current.job];
        cardEl.current.style.opacity = String(ss(0.6, 1, zoom)); cardEl.current.style.visibility = zoom > 0.6 && j ? "visible" : "hidden";
        if (j) cardEl.current.style.transform = side ? `translate(${Math.min(j[0] + S * 0.35, w - 210)}px, ${Math.max(56, j[1] - S * 1.3)}px)` : "translate(0px, 0px)";
      }
    }

    const loop = (now: number) => {
      if (!running) return;
      const dt = now - (last || now); last = now;
      // Auto-drop the dot count if we stay under 40 fps for 2 s.
      if (!low && dt > 25) { slow += dt; if (slow > 2000) { low = true; pts = pts.slice(0, 90); } } else if (dt < 22) slow = Math.max(0, slow - dt);
      draw(now);
      raf = requestAnimationFrame(loop);
    };
    const start = () => { if (running || reduce.matches || !visible || document.hidden) return; running = true; last = 0; raf = requestAnimationFrame(loop); };
    const stop = () => { running = false; cancelAnimationFrame(raf); };
    st.current.draw = () => { if (!running) requestAnimationFrame((n) => draw(n)); };

    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); else stop(); });
    io.observe(sec);
    const ro = new ResizeObserver(resize); ro.observe(wr);
    const mo = new MutationObserver(() => { readColors(); st.current.draw(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    const onVis = () => (document.hidden ? stop() : start());
    const onScroll = () => { if (!running) st.current.draw(); };
    const onMotion = () => { stop(); start(); st.current.draw(); };
    document.addEventListener("visibilitychange", onVis);
    addEventListener("scroll", onScroll, { passive: true });
    reduce.addEventListener("change", onMotion);

    const rel = (e: PointerEvent) => { const r = wr.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const isUi = (e: PointerEvent) => (e.target as HTMLElement).closest("button, a, input");
    const down = (e: PointerEvent) => { if (isUi(e)) return; drag = { x: e.clientX, yaw: dragYaw, moved: false }; };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "mouse") ptr = rel(e);
      if (drag) { const dx = e.clientX - drag.x; if (Math.abs(dx) > 5) drag.moved = true; dragYaw = drag.yaw + dx * 0.006; if (!running) st.current.draw(); }
    };
    const up = (e: PointerEvent) => { if (drag && !drag.moved && !reduce.matches) rings.push({ ...rel(e), t: performance.now() }); drag = null; };
    const leave = () => { ptr = null; drag = null; };
    wr.addEventListener("pointerdown", down); wr.addEventListener("pointermove", move); wr.addEventListener("pointerup", up); wr.addEventListener("pointerleave", leave);

    readColors(); resize(); start();
    return () => {
      stop(); io.disconnect(); ro.disconnect(); mo.disconnect();
      document.removeEventListener("visibilitychange", onVis); removeEventListener("scroll", onScroll); reduce.removeEventListener("change", onMotion);
      wr.removeEventListener("pointerdown", down); wr.removeEventListener("pointermove", move); wr.removeEventListener("pointerup", up); wr.removeEventListener("pointerleave", leave);
    };
  }, []);

  // Phones: the scene row is a scroll-snap strip; the card in view sets the scene.
  function onRowScroll() {
    const el = scenesRow.current; if (!el || matchMedia("(min-width: 1024px)").matches) return;
    const card = el.firstElementChild as HTMLElement | null; if (!card) return;
    const i = Math.round(el.scrollLeft / (card.offsetWidth + 12));
    if (i !== scene) setScene(Math.max(0, Math.min(3, i)));
  }
  function pickScene(i: number) {
    const el = scenesRow.current, card = el?.children[i] as HTMLElement | undefined;
    if (el && card && el.scrollWidth > el.clientWidth) el.scrollTo({ left: card.offsetLeft - el.offsetLeft, behavior: "smooth" });
    setScene(i);
  }

  const S = SCENES[scene], msgs = custom ?? sceneChat(scene);
  const hot = (id: NodeId) => fired === id || (!fired && ((scene === 1 && id === "inspection") || (scene === 2 && (id === "permit" || id === "inspection"))));
  const warm = (id: NodeId) => !hot(id) && scene === 1 && id === "permit";
  const shown = touched ? draft : BOOK.slice(0, scene === 0 ? typed : 0);

  return (
    <section ref={root} className={`mkt-hero ${caveat.variable} relative mb-16 -mx-5 sm:-mx-8`} aria-labelledby="hero-h">
      <div ref={stage} className="hero-stage relative px-5 sm:px-8">
        <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden />
        <div ref={wrap} className="hero-wrap" aria-hidden={false}>
          <div ref={glowEl} className="hero-glow" aria-hidden />
          <canvas ref={canvas} className="absolute inset-0" aria-hidden />
          {TRADES.map(([t], i) => <div key={t} ref={(el) => { tradeEls.current[i] = el; }} className="hero-trade" aria-hidden>{t}</div>)}
          {NOTES.map((n, i) => <div key={n.t} ref={(el) => { noteEls.current[i] = el; }} className={`hero-note${i > 2 ? " extra" : ""}`} aria-hidden>{n.t}</div>)}
          {NODES.map((n, i) => (
            <div key={n.id} ref={(el) => { nodeEls.current[i] = el; }} className={`hero-node ${hot(n.id) ? "hot" : warm(n.id) ? "warm" : ""} ${n.live ? "" : "dim"} ${n.id === "sub" || n.id === "materials" ? "extra" : ""}`}>
              <button type="button" className="hero-bub" aria-label={`${n.label}: ${n.live ? "live" : "coming soon"}`} aria-describedby={tip === n.id ? `tip-${n.id}` : undefined}
                onMouseEnter={() => setTip(n.id)} onMouseLeave={() => setTip(null)} onFocus={() => setTip(n.id)} onBlur={() => setTip(null)}
                onClick={() => { if (n.ask) send(n.ask); }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 5h16v11H9l-5 4z" /></svg>
              </button>
              <span className="hero-lab">{n.label}<span className={`hero-pill ${n.live ? "live" : "soon"}`}>{n.live ? "Live" : "Soon"}</span></span>
              {tip === n.id && <span id={`tip-${n.id}`} role="tooltip" className="hero-tip">{n.cmd}</span>}
            </div>
          ))}
          {JOBS.map((j, i) => (
            <button key={j[0]} type="button" ref={(el) => { jobEls.current[i] = el; }} className="hero-job" aria-label={`${j[0]}: ${j[1]}`}
              onMouseEnter={() => setJob(i)} onFocus={() => setJob(i)} onClick={() => setJob(i)} />
          ))}
          <div ref={cardEl} className="hero-card" aria-live="polite">
            <b>{JOBS[job][0]}</b><span>{JOBS[job][1]}</span><span>{JOBS[job][2]}</span>
          </div>
          <div className="hero-learned" aria-label="Things learned"><span>Learned</span><b ref={learnedEl}>0</b></div>
          {toast && <div key={toast} className="hero-toast"><i />{toast}</div>}
        </div>

        <div ref={leftCol} className="hero-left relative z-10">
          <h1 id="hero-h" className="hero-h1 display">
            <span className="sr-only">Ask your AI. The job runs itself.</span>
            <span aria-hidden key={scene} className="hero-swap block">{S.l1}<br />{S.l2}<span className="hero-acc">{S.acc}</span></span>
          </h1>
          <p className="hero-sub">{S.sub}</p>

          <div ref={chatBox} className="hero-chat">
            <div className="hero-ch"><i className="ok" /><b>Your AI agent</b><span className="hidden sm:inline">Claude · ChatGPT · any MCP agent</span><span className="r hidden sm:inline">MCP connected</span></div>
            <div ref={log} className="hero-log no-scrollbar" aria-live={custom ? "polite" : "off"}>
              {msgs.map((m, i) => m.who === "u" ? <p key={i} className="hero-u">{m.text}</p> : (
                <div key={i} className="hero-a"><span className="hero-av" aria-hidden>AI</span><div className="min-w-0 flex-1">
                  {m.kind === "hello" && <><p>Morning. What do you need on the job?</p>
                    <div className="mt-2 flex flex-wrap gap-2">{[DUE.replace("?", ""), BOOK].map((c) => <button key={c} type="button" className="hero-tool" onClick={() => send(c)}><b>/</b> {c}</button>)}</div></>}
                  {m.kind === "tools" && <><span className="hero-tool">✓ get_permit</span><span className="hero-tool run">↻ propose_inspection</span>
                    <p className="mt-1 flex items-center gap-2 text-[15px] text-[var(--h-ink2)]">Checking Mesa for open Thursday slots <span className="hero-dots" aria-hidden><i /><i /><i /></span></p></>}
                  {m.kind === "approve" && <><p>Thursday 9:00 works. Permit BLD-24-1182 is issued, and Mesa needs 3 days notice.</p>
                    <div className="hero-cardin"><b>Framing inspection · Thu 9:00</b><span>4412 E Chulla St · Mesa</span>
                      <div className="mt-2.5 flex gap-2"><button type="button" className="hero-btn lime" onClick={approve}>Approve and book</button><button type="button" className="hero-btn ghost" onClick={() => send("change the time to Friday")}>Change time</button></div></div>
                    <p className="mt-1.5 text-[15px] text-[var(--h-ink2)]">Nothing is sent until you approve.</p></>}
                  {m.kind === "list" && <><p>Three things, all permits and inspections.</p>
                    <ul className="hero-lst">
                      <li><em>Thu 9:00</em><i className="bg-ok" />Framing insp. · 4412 E Chulla<span>Mesa</span></li>
                      <li><em>Fri 1:00</em><i className="bg-warn" />Final insp. · 19 W Pecos<span>Avondale</span></li>
                      <li><em>Fri</em><i className="bg-bad" />PMT-3302 corrections due<span>Avondale</span></li>
                    </ul></>}
                  {m.kind === "text" && <p>{m.text}</p>}
                </div></div>
              ))}
            </div>
            <form className={`hero-inp ${shown ? "foc" : ""}`} onSubmit={(e) => { e.preventDefault(); send(shown); }}>
              <label htmlFor="hero-ask" className="sr-only">Ask your AI</label>
              <input id="hero-ask" autoComplete="off" placeholder="Ask your AI…" value={shown}
                onFocus={() => { if (!touched) { setTouched(true); setDraft(""); } }} onChange={(e) => { setTouched(true); setDraft(e.target.value); }} />
              <button type="submit" className={`hero-send ${shown ? "" : "off"}`} aria-label="Send">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 19V5M5 12l7-7 7 7" /></svg>
              </button>
            </form>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <a href="/signup" className="hero-btn lime big">Start with permits</a>
            <a href="/how-it-works" className="hero-btn dark big hero-desk">See it in chat</a>
            <span className="hero-chip hero-desk"><b>/</b> permits-setup</span>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2.5 text-sm text-[var(--h-ink3)]">
            <span>Works in</span>
            <span className="hero-hp"><svg viewBox="0 0 24 24" fill="#d4ff1f" aria-hidden><path d="M12 2l2 8 8 2-8 2-2 8-2-8-8-2 8-2z" /></svg>Claude</span>
            <span className="hero-hp"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></svg>ChatGPT</span>
            <span className="hero-hp"><svg viewBox="0 0 24 24" fill="none" stroke="#d4ff1f" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M8 7l-5 5 5 5M16 7l5 5-5 5" /></svg>Any MCP agent</span>
          </div>
        </div>

        <ol ref={scenesRow} className="hero-scenes no-scrollbar" onScroll={onRowScroll} aria-label="How it works, in four steps">
          {SCENES.map((s, i) => (
            <li key={i}><button type="button" aria-current={i === scene ? "step" : undefined} className={i === scene ? "on" : ""} onClick={() => pickScene(i)}>
              <span>0{i + 1}</span>{s.short}<small>{s.sub}</small></button></li>
          ))}
        </ol>
        <p className="hero-pct" aria-hidden><i />Scroll <span ref={pctEl}>0%</span></p>
      </div>
    </section>
  );
}
