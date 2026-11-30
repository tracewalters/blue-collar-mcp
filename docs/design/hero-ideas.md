# Hero ideas (ideas only, nothing built)

Status: brainstorm for Trace to pick from. Marketing side only (dashboard out of scope). Black + lime, light/dark, blueprint grid ON (per TASTE.md).

## What exists today
- `apps/web/app/page.tsx`: centered hero. "Every permit, one place, right in [rotating AI]". Blueprint grid + soft glow behind. Trades pill row. Then 3 steps, setup-command catalog, rule packs, pricing CTA.
- Static. Only motion is the `HarnessRotator` word. Permit-only story.

## The story the hero must tell
- Today: the job lives in the owner's head. Every button needs the owner.
- Tomorrow: the system holds it, runs it, and learns. Each job makes the next one smoother.
- Product name idea: Agentic Residential Construction System. Permits are just the first node.

## Shared kit (all concepts)
- Lime = the one live thing (the node that just fired). Everything else white at 35-60%.
- One noun set: house, frame, trade, permit, inspection, schedule, sub, material, job.
- A small "Learned" counter ticks up as you play. It is the getting-better-with-use hook.

---

## 1. Four hero centrepieces

### A. Living house wireframe (my pick)
- **Looks like:** A 3D-ish line drawing of a house, framing exposed (studs, rafters, joists), slowly turning. Each member is a thin white line. ~40 glowing nodes sit at joints, each tagged with a tiny label (Permit, Framing insp., Electrician, Lumber, Roof sub, Final).
- **Cursor:** Nodes ripple away from the cursor like Scarlet's globe (lines bend, brighten). Drag to rotate. Hover a node: lime pulse travels along the lines to connected nodes (permit lights framing inspection, which lights the schedule). Click a node: a small chip shows the command, e.g. `/ book-inspection`.
- **Says:** Everything about one house is connected, and the system moves it without you.
- **Tech:** Canvas 2D with hand-rolled 3D projection (about 150 lines). Or SVG for lines + canvas for glow. No dependency. Three.js is optional and not needed.
- **Mobile:** Static-ish: auto-rotates slowly, drag still works, touch drag = ripple. Drop to ~20 nodes, no labels except 4.
- **Perf risk:** Medium. ~400 lines at 60fps is fine on canvas. Risk is label overdraw and retina canvas size. Cap DPR at 2, pause when off-screen (IntersectionObserver).

### B. Neighbourhood of houses (the "subdivision" graph)
- **Looks like:** Top-down isometric block of ~12 small house outlines on a blueprint street grid. Thin lines connect them to floating nodes: city hall, supplier, sub, inspector. Network feels like a living map.
- **Cursor:** A circular "ripple" distorts the grid and lifts nearby houses (parallax). Hover a house: it lights lime, shows job card (address, next inspection, who is coming). Cursor trail leaves a faint dotted survey line.
- **Says:** One owner, many jobs, nothing dropped. Scales from 1 house to 12.
- **Tech:** SVG with CSS transforms (iso via `transform: rotateX(60deg) rotateZ(-45deg)`), tiny JS for pointer distance. No dependency.
- **Mobile:** Smaller 6-house crop, tap to light a house, no hover. Cursor ripple becomes a tap ripple.
- **Perf risk:** Low-medium. SVG with ~300 nodes and live filters (blur) gets heavy. Avoid SVG filters; use opacity + transform only.

### C. Plan sheet that builds itself (blueprint-to-built)
- **Looks like:** A floor-plan drawing filling the hero. Walls, doors, dimension lines, title block. As you move, rooms fill with finished materials (framing, drywall, tile) in lime-edged layers, like an X-ray scrubber.
- **Cursor:** A round "loupe" follows the cursor and shows the built version of whatever is under it (plan outside, finished house inside the circle). Scroll or drag = time slider from plan to framed to done.
- **Says:** Drawing becomes house. The system carries the job from plan to final inspection.
- **Tech:** Two stacked SVGs (plan and built) with a CSS `clip-path: circle()` that follows the pointer. No dependency.
- **Mobile:** No loupe. Auto-play a sweep left to right once, then a slider the user can drag.
- **Perf risk:** Low. `clip-path` on large SVG can repaint; keep layers `will-change: clip-path` and under ~2k path nodes.

### D. Job-site constellation (nodes become a house)
- **Looks like:** ~200 loose dots drifting like a star field. On load or scroll they snap into a house silhouette; on pointer move they scatter, then re-form. Dots colored by type are all white, only active ones lime. Labels fade in for trades (Plumber, Framer, Roofer, Electrician).
- **Cursor:** Strong ripple/repel. Click = shockwave that re-forms the house. Hold = pull dots toward cursor and spell the nearest label.
- **Says:** Chaos (owner's head) becomes order (system). Best "head to system" metaphor of the four.
- **Tech:** Canvas 2D particles, target positions from a sampled SVG path. No dependency.
- **Mobile:** 80 dots, no repel, auto re-form loop every 6s, tap = shockwave.
- **Perf risk:** Medium. Particles are cheap; per-frame pair distance is the cost. Use a grid or skip lines. Cap at 300 dots.

---

## 2. Four scroll tracks

Each scene: trigger, visual, transition, one-line message. Every scene carries (a) head to system, (b) better with use.

### Track 1: "Head to system" (best story, my pick)
1. **Pinned hero (0%)**: Trigger: load. Visual: house wireframe (concept A) as scattered lime sticky notes and dots floating. Transition: dots drift. Message: "Your jobs live in your head."
2. **Capture (20%)**: Trigger: scroll. Visual: notes fly into the house and become nodes (permit, sub, material). Transition: scroll-scrubbed snap into place. Message: "Say it once. The system holds it." Better-with-use: a "Learned" counter starts at 0.
3. **Run (40%)**: Trigger: pinned, scrub. Visual: lime pulse runs permit, inspection, schedule, sub, materials on a timeline, no cursor needed. Transition: nodes light in order. Message: "Every button now pushes itself." Better-with-use: each step shows "Learned: your city needs 3 days notice."
4. **Many jobs (60%)**: Trigger: scroll. Visual: house duplicates into a neighbourhood (concept B). Transition: zoom out. Message: "Ten jobs, same calm." Better-with-use: counter climbs, steps get faster.
5. **Proof (80%)**: Trigger: in view. Visual: real permit table + Claude chat answer (per TASTE principle 1). Transition: card slides up. Message: "Ask in plain English. See it on your dashboard."
6. **CTA (100%)**: Visual: house finished, lime roof. Message: "Start with permits. Free." Button + command chip.

### Track 2: "Blueprint to built"
1. Hero: plan sheet, loupe on cursor. "Start with the plan."
2. Plan lines draw in (stroke-dashoffset on scroll). "Drawings stop living in a folder."
3. Foundation and framing layers stack up as you scroll (3D tilt). "Each phase wakes the next trade."
4. Trades arrive as chips on the frame: plumber, electrician, roofer. "Subs get told without a phone call."
5. Inspections: green check stamps land on walls. "The system books it and reads the result."
6. Final: the plan turns to a photo-real-ish line house, "Learned" ledger lists 12 things it now knows. "Next house is faster."
- Better-with-use: the ledger at the end and a small "v1 to v12" slider that makes steps disappear.

### Track 3: "A day on the job, owner on the couch"
1. Hero: phone clock 6:00 AM on a house. "Your day starts without you."
2. 6:40: inspection time moved by the city. Node ripples. System rebooks. "It saw it. You didn't have to."
3. 9:15: lumber short. Material node flashes, order drafted, owner taps approve. "You only approve."
4. 1:00: sub late. Schedule slides, next trade pinged. "Plans change. Nobody phones."
5. 5:30: corrections arrive, fixed list posted. "Problems first."
6. Night: owner's phone shows one line "All 8 jobs on track." Counter: "62 things handled, 9 learned today."
- Transition: clock hand scrubbed by scroll, house shifts light (day to dusk).
- Better-with-use: each scene ends with a "Learned" toast that shows it will not need asking next time.

### Track 4: "Zoom from nail to city"
1. Hero: one framing node (a stud). "One nail."
2. Zoom out to a wall, a room, a house (scroll = camera pull-back). "One house."
3. Zoom to a street. "One crew."
4. Zoom to city portals (the 5 cities). "One permit desk."
5. Zoom to the whole metro, nodes pulsing. "Every job. Every city."
6. Zoom back into one node, now with a history trail. "Better each time."
- Transition: continuous camera scrub, sticky stage, no section breaks.
- Better-with-use: the pulsing metro gets denser as you scroll (more data = brighter).
- Head to system: scene 1 is "in the owner's head", final scene is "in the system".

---

## 3. Ten transitions and micro-interactions
1. **Blueprint to built morph:** line drawing fills with solid shapes as you scroll (stroke-dashoffset then fill fade, scroll-linked).
2. **Cursor ripple on the grid:** blueprint background dots/lines bend and brighten near the pointer.
3. **Lime pulse along wires:** hover a node, a pulse runs down connected lines. Click fires the command chip.
4. **Number counters:** "Learned: 0 to 247", "Jobs held", "Calls you did not make". Count when in view, ease-out.
5. **Cursor trail as survey chain:** faint dots with tiny tick marks, fades in 600ms. Looks like a chalk line.
6. **Command chip typing:** `/ book-inspection` types itself under the hero, then the right node lights lime.
7. **Pinned scrub timeline:** one sticky stage, a thin progress rule on the left with scene dots (like a story).
8. **Magnetic CTA:** the primary button leans 6px toward the cursor. Lime glow on hover only.
9. **Stamp landing:** inspection "Passed" stamp scales from 1.4 to 1 with a small bounce and a paper shake.
10. **Day/night scene shift:** hero tint swaps with the site light/dark toggle, house windows turn on in dark mode.
Bonus (small): scroll-snap to scenes on mobile; tab title changes "Foundation... Framing... Done" as you scroll.

---

## 4. Top picks
- **Centrepiece:** A, living house wireframe. It is the clearest "this is residential construction" shape, and every node can stand for a feature we add later.
- **Scroll track:** Track 1, "Head to system". It tells the whole story in 6 scenes and ends on the real permit proof and CTA.
- **Micro-interaction:** Lime pulse along wires (3). It shows the product doing the work with no click, which is the point.

## Reduced motion and mobile
- `prefers-reduced-motion`: no auto-rotate, no ripple, no trail, no pinned scrub. Show a still house with all nodes visible and Track 1 as stacked normal sections. Counters show final numbers. Keep hover/focus highlights (colour only, no movement).
- Keyboard: nodes are focusable; focus shows the same chip as hover.
- Mobile: fewer nodes, no hover, tap = ripple, scroll-snap instead of pinned scrub, canvas pauses off-screen, DPR capped at 2, test `scrollWidth == 390`.
- Light mode: line colour flips to `#111` at 60%, lime stays as highlight block behind a label, never as line colour on white.
- Rule: if frame rate drops under 40fps for 2s, drop to the mobile node count automatically.

---

# Round 2: more futuristic, architects + drafting included (Trace, 2026-11-30)

Feedback: round 1 leans builder. Add architects, drafters, designers. More sci-fi, same black + lime + blueprint grid. Still ideas only.

New story: one idea moves from sketch, to drawing, to permit, to built, with no one retyping it. Design and construction share one model.

## Five new centrepieces

### E. Sketch to house (my pick)
- **Looks like:** A hand pencil sketch of a house on the grid. As you move, linework snaps clean (CAD), then extrudes into a glowing 3D wireframe, then framing appears inside. Four states in one object: sketch, drawing, model, built.
- **Cursor:** A drafting "snap cursor" (crosshair with osnap squares) that locks to corners and midpoints. Drag across the house to scrub through the four states. Click a wall to drop a dimension line that measures itself.
- **Says:** Architect draws once. Permit set, framing, schedule and materials all come from that drawing.
- **Tech:** Two or three SVGs (sketch w/ rough stroke filter baked into paths, clean, extruded via CSS 3D). Scrub = one `--t` CSS variable. No dependency.
- **Mobile:** Auto-plays sketch to model on load, then a drag slider. No snap cursor.
- **Perf risk:** Low-medium. Bake the "rough pencil" into paths; do not use live SVG turbulence filters.

### F. Holographic model with section cut
- **Looks like:** Translucent lime-edged house model floating above a grid floor, rotating slowly. A glowing section plane slices through it.
- **Cursor:** The cut plane follows the cursor Y. Above the plane: roof and envelope. Below: framing, MEP runs, slab. Hover a layer to ghost the rest.
- **Says:** Design and trades see the same house. Everything has a place.
- **Tech:** Canvas 2D wireframe with depth sort, or CSS 3D cubes. No dependency.
- **Mobile:** Slider replaces cursor Y. Fewer MEP lines.
- **Perf risk:** Medium. Cap line count (~600) and skip glow blur; fake glow with a second wider low-alpha stroke.

### G. Drawing sheet that talks (AI redline)
- **Looks like:** A big sheet set (A1.0 plan, A2.1 elevation, S1 structural) fanned like cards. Title blocks, revision clouds, callout bubbles.
- **Cursor:** Hover a sheet: it lifts and a lime revision cloud appears with a note ("Header too small for span", "Egress window 5.0 sq ft short"). Click: note becomes a task for the drafter. Cursor is a markup pen.
- **Says:** The system reads drawings, catches problems before the city does, and sends them to the right person.
- **Tech:** Plain CSS 3D transforms on divs/SVG. No dependency.
- **Mobile:** Vertical stack, tap to reveal the cloud.
- **Perf risk:** Low. Static SVG sheets only.

### H. Parametric house that reshapes
- **Looks like:** A house wireframe with draggable handles (width, depth, roof pitch, bays). Dimension lines and a live ticker beside it: sq ft, studs, sheets of ply, permit fee, inspections count.
- **Cursor:** Drag a handle, the whole house stretches, numbers tick, lime pulse shows which permits and trades change.
- **Says:** Change the design and the schedule, materials and permit follow. Visitors design with it in 5 seconds.
- **Tech:** SVG, ~30 lines of math for the numbers (fake but plausible). No dependency.
- **Mobile:** Two sliders under the house instead of handles.
- **Perf risk:** Low. Most fun per line of code.

### I. Digital twin x-ray (tiny city scan)
- **Looks like:** A point-cloud scan of a house (dots, not lines), scanline sweeping across it like a LiDAR pass. Dots then resolve into walls, then labelled parts (stud, header, duct, panel).
- **Cursor:** A scanner ring follows the pointer and resolves the dots under it into real parts, with callouts.
- **Says:** The job site becomes data. As-built matches the plan, and the system learns where they drift.
- **Tech:** Canvas particles with positions from a pre-sampled model JSON (~3k points). No dependency.
- **Mobile:** 800 points, auto scanline, tap to scan.
- **Perf risk:** Medium. Pre-bake points, one draw call per frame, pause off-screen.

## Two new scroll tracks

### Track 5: "One model" (my pick, architect-friendly)
1. Hero: pencil sketch on grid. "It starts as an idea in someone's head."
2. Sketch cleans into CAD linework. "The drawing stops being a file on one laptop."
3. Extrude into 3D model; section cut sweeps. "One model, every trade reads it."
4. Sheet set fans out, revision clouds catch two issues. "Problems found before the city finds them." Better with use: "Learned: this city rejects 9-ft headers on this span."
5. Permit stamps and inspection ticks climb the model. "Permits and inspections start themselves."
6. Model fills to built, schedule and materials ticker on the side. "Each job teaches the next."
7. CTA: model finished, lime roof, command chip. "Start with permits. Design and build come next."
- Transitions: all scrub one `--t` variable; sticky stage; no cuts.

### Track 6: "Prompt to permit-ready" (most futuristic)
1. Hero: a chat box types "3 bed ranch, 1,800 sq ft, Mesa." "You say it once."
2. Sketch draws itself on the grid. "A drafter's start, in seconds."
3. Plan, then model, then sheet set fan out. "Architect edits it, not retypes it."
4. System checks it against Mesa's rules, redlines appear. "It knows your city."
5. Submit, track, schedule, order. Nodes fire without a click. "Nothing waits on you."
6. Counter: "Learned 214 rules from 40 jobs." "More use, fewer mistakes."
- Note: keep the copy honest. Say "start" and "check", never "design the house for you". Architects stay in charge.

## Ten more micro-interactions
1. **Snap cursor:** crosshair with osnap squares that lock to corners and midpoints, with a tiny coordinate readout in mono.
2. **Self-measuring dimensions:** hover two corners, a dimension line draws with tick marks and the length counts up.
3. **Revision cloud draw-on:** scalloped cloud strokes around a problem, lime, 400ms.
4. **Layer toggles:** pill chips (Arch, Struct, MEP, Permit) switch layers on the model, like CAD layers.
5. **Pencil-to-ink:** rough sketch strokes crossfade to clean strokes along the scroll.
6. **Title-block flip:** sheet title block revision letter ticks A to B to C as you scroll, "Learned" counter beside it.
7. **Scale bar breathing:** a scale bar under the model resizes as you zoom, a small detail that reads "real tool".
8. **Section-cut scrub:** vertical lime plane follows cursor or scroll, reveals the inside.
9. **Command palette hint:** press `/` anywhere on the hero to open a fake palette (`/ draw`, `/ check`, `/ permit`, `/ schedule`) that triggers the matching scene.
10. **Ghost cursor of the system:** a second lime cursor moves on its own doing steps; yours is white. Message: "It works while you don't."

## Round 2 top picks
- **Centrepiece:** E, sketch to house. It fits architects, drafters and builders in one object, and it is cheap (SVG + one CSS variable).
- **Scroll track:** Track 5, "One model". Honest to what we can ship, and it grows as design tools arrive.
- **Micro-interaction:** Snap cursor (1). It instantly says "drafting tool" and makes the page feel like software.
- **Best bold combo:** E as the hero, H (parametric) as the playful scene in the middle of Track 5.

## Notes
- Reduced motion: show the four states as a still 4-up strip (sketch, drawing, model, built). Counters show final values. Snap cursor stays (it is a pointer, not motion), without easing.
- Mobile: no custom cursor. Slider scrub. Fewer lines. One scene per screen with scroll-snap.
- Honesty: keep claims to what exists. Permits live now. Design and drafting are "coming", mark with the grey `Soon` pill on each node that is not built yet.
- Risk: sci-fi can drift from the foreman voice in TASTE.md. Keep headlines plain ("One drawing. Every permit.") and let the visuals carry the future.
