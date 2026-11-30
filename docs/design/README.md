# Dashboard redesign (Trace, 2026-11-30)

Status: **BUILT AND LIVE (PR #51, 2026-11-30); style decisions answered: all stars (see TASTE.md).** Notes below are history. Images and HTML in `2026-11-dashboard/` are static mockups (fake data "Ridgeline Builders"). `scarlet-notes.md` = structure notes from the Behance project "Scarlet AI Agent Finance SaaS" (inspiration for layers, spacing, tiles, sidebar, icons, gradients; **our colour scheme stays**: dark black + lime, plus light mode). The third-party Scarlet images are NOT in the repo.

## What Trace liked
- **Tiles/widgets**, customizable: a "Customize" mode to add/remove/drag tiles (`tiles-dashboard.png`, `tiles-customize.png`).
- **All permits** master list: nickname column (editable), city chips, search, Archive; a permit opens to its inspections drop-down; an inspection opens to city result + inspector comment + a big **Schedule inspection** button (`all-permits.png`). Booking is not enabled yet: ship it disabled ("Coming soon") until verified with Trace's account.
- **Light mode** (`*-light.png`): recommended default (used outdoors/phone), dark as a toggle.
- Prefer **simplicity without losing details that matter**.
- **Collapsible sidebar** with core items; basic template so later modules (Brain, Agents, Jobs, Design, ...) are easy to add. Suggested v1: Dashboard, All permits, Jobs, Cities, Settings, and a greyed "Coming soon" group (Brain, Agents).
- Recent activity at the TOP of the dashboard (not the bottom).

## Ideas still to fold in
- Permits stage tabs in All permits: **Pre-issue** (draft, submitted, in review, corrections, approved), **Active** (issued, inspections), **Closed**; plus an **In review** tile (count + oldest waiting). Corrections stay in "Needs you".
- NEXT column should show the next inspection date, not "—".
- Nickname leads, permit number small. Show "Schedule inspection" on the row for inspections needing one.
- Onboarding: after connecting a city, list ALL permits so the user can nickname, show/archive, and choose tiles.

## Pending: 10 style decisions for TASTE.md (★ = recommendation). Answered: all stars.
1. Tile edges (dark): A 1px border, B ★ borderless + faint top highlight, C border on hover only
2. Tile radius: A 16-20, B ★ 24, C 28+
3. Hero gradient tile: A none, B ★ one per page, soft dark-to-lime-tint, lime numbers, C full lime fill
4. Background glow: A ★ one soft lime bloom (8-12%) behind hero tile, B 2-3 blooms, C none
5. Blueprint grid: A ★ marketing only, B faint in dashboard, C drop
6. Big numbers: A ★ large light 48px, B large bold (as now), C large light mono
7. Sidebar: A ★ 200px open / 64px icon-only collapsed, lime-tinted active pill, B fixed 240 no collapse, C solid white active pill
8. Icons: A ★ 1.5px stroke, 16px, in 28px soft circles on tile headers only, B rounded-square containers, C bare
9. Light mode: A ★ pale grey page, white borderless tiles + soft shadow, lime only as highlight block, B inverted dark, C PDFs only
10. Tables: A ★ no row lines, hover tint, status dot+word pill, B dividers, C zebra

## Agreed process (cheap first)
1. Trace answers the 10 questions ("all stars" or changes). 2. A cheap Sonnet agent writes the Scarlet-inspired section in `TASTE.md` from `scarlet-notes.md` + his answers. 3. Trace and the parent draft a prompt. 4. Opus draws static PNG screens of the new UI (incl. collapsed sidebar). 5. Trace confirms. 6. Opus 5.5 rebuilds the front end (one step at a time; state cost first). 7. Sonnet 5.5 checks Opus's work. Rules: see `AGENTS.md` ("Cheap design iteration", "Protect Trace's usage limit").
