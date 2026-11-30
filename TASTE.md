# TASTE.md

How Blue Collar MCP looks and sounds. Use this for the website, dashboards, PDFs, reports, and anything Claude or the MCP makes for a user.
This is a living file. Add to it when you learn something. Keep it short.

Starting point: the Higgsfield MCP site (higgsfield.ai/mcp). We borrow its *principles*, not its logo, art, or copy.

## Principles
1. **Show the output, not the pitch.** Every feature gets a real-looking preview of what it makes: a chat answer, a permit table, a P&L. Pictures of results beat sentences about results.
2. **One accent, used sparingly.** Hi-vis lime marks the single most important thing on screen: the main button, the selected item, a "New" tag. If everything is lime, nothing is.
3. **Black canvas, white ink, three tones.** Text is white at 100% (titles), 60% (body), 35% (hints). No grays invented on the fly.
4. **Loud headline, quiet everything else.** One big, bold, uppercase headline per page. Everything under it is calm, small-ish, and regular weight.
5. **Commands are first-class.** Show the exact thing to type (`/brain-setup`) as a chip, everywhere. It's the product.
6. **Catalog, not brochure.** Group features into a sidebar with counts ("Packages 6") and rows on the right. Easy to scan, easy to add to.
7. **Plain words.** Short sentences a busy GC reads on a phone in a truck. No AI hype, no jargon.
8. **Dense but breathable.** Tight inside components, generous space between sections.

## Tokens
| Token | Value | Use |
|---|---|---|
| `bg` | `#000000` | page |
| `panel` | `#0f1012` | cards, menus |
| `panel-2` | `#17191c` | inputs, hovered rows, secondary buttons |
| `line` | `rgba(255,255,255,.08)` | borders, dividers |
| `ink` | `#f7f7f8` | titles |
| `ink-2` | `rgba(255,255,255,.6)` | body text |
| `ink-3` | `rgba(255,255,255,.35)` | hints, counts, inactive tabs |
| `lime` | `#d4ff1f` (hi-vis) | primary action, active state, "New" |
| `lime-ink` | `#141414` | text on lime |
| `ok` / `warn` / `bad` | `#4ade80` / `#fbbf24` / `#f87171` | status dots only, never big fills |

**Type**
- Display: Space Grotesk 700, UPPERCASE, letter-spacing -0.04em, line-height 0.95. Hero 48 to 88px. Accent words in lime.
- Body/UI: Inter. 16px body (never below 15px for our audience), 14px for chips and meta. Titles 600 weight, -0.01em.
- Mono: for commands only, inside chips.

**Shape**
- Radius: 10 to 12px buttons and inputs, 16 to 20px cards and media, pill (9999) for tabs, chips, and tags.
- Borders: 1px `line`. No shadows on dark, except a soft glow behind the hero.
- Spacing: 4px grid. Sections 96 to 128px apart on desktop, 64px on mobile.

## Components
- **Primary button:** lime fill, `lime-ink` text, 600 weight. One per view.
- **White button:** white fill, black text. "Try now" or "Add to Claude". Can sit next to primary.
- **Dark button:** `panel-2` fill, white text. "Learn more" or "How it works".
- **Tag:** tiny lime pill with black text: `New`, `Ready`. Grey pill for `Soon`.
- **Command chip:** pill, 1px `line` border, lime slash then mono text: `/ brain-setup`.
- **Pill tabs:** inactive `ink-3` text, active white text on `rgba(255,255,255,.1)`.
- **Underline tabs:** second nav row, active item white with a 2px white underline.
- **Sidebar:** icon tile (32px, rounded 8px) + label. Active row: `panel-2` background, lime icon tile, lime label. Section headings show a count in `ink-3`.
- **Feature row:** preview (16:10, radius 16) on the left. Title, then a 2-line description in `ink-2`, then chips, then buttons pinned to the bottom.
- **Mega menu:** `panel` sheet, radius 20, grid of icon tiles, bottom upsell bar (`panel-2`, radius 14, text + "→").
- **Background texture:** a faint blueprint grid (lines at 4% white), fading out at the edges. It's our version of their code rain: it reads "plans and drawings".

## Layout
- Max width 1280px. Center hero. Catalog: 300px sticky sidebar plus a flexible column.
- Mobile first: the sidebar becomes a horizontal pill scroller. Feature rows stack (preview on top). Tap targets at least 44px.
- Fixed aspect ratios on previews are desktop only; on mobile let them grow, or content gets clipped.
- Status chips inside a grid stretch to full width on phones. Give them `w-fit`.
- Grid children that hold horizontal scrollers need `min-w-0`, or the page scrolls sideways on phones. Always check `scrollWidth == 390` at mobile width.

## Voice
- Talk like a good foreman: direct, specific, friendly. "Type `/permits-setup`. Pick your city. Done."
- Name the trade and the real task: "Which inspections are this week?", not "unlock insights".
- Never: "revolutionize", "AI-powered", "seamless", "leverage", emoji in UI copy.

## Applying it elsewhere
- **Dashboards:** same dark tokens. Numbers big and white, labels `ink-3` uppercase 12px. Charts: white or lime lines on black, gridlines at `line`. Status as small colored dots plus words. Sort problems first (corrections, failed inspections, expiring soon). Problem counts get a red dot, not lime.
- **PDFs and print:** flip to light. White paper, `#111` ink, grey `#666` body. Lime only as a highlight band behind a word or a thin rule, never as text on white. Display headline stays Space Grotesk uppercase. Put the command or job name in a mono chip in the header.
- **Chat replies (MCP output):** short. Lead with the answer, then a small table if needed. Show the next command to run.

## Don'ts
- No second accent color. No gradients except the soft hero glow.
- No stock photos of hard hats and handshakes. Show the product working.
- No walls of text. If a block passes 3 lines, cut it or make it a list.
- Don't copy Higgsfield's logo, art, or wording.

## Dashboard (Scarlet-inspired)
Structure borrowed from Scarlet (see `docs/design/scarlet-notes.md`). Our colours stay: black + lime. **Light is the default, dark is a toggle** (saved per user). Where this section conflicts with the dark-only rules above (borders, shadows, gradients, uppercase numbers), this section wins for `/dashboard`. Marketing site keeps the rules above.

**Tiles**
- Borderless. Dark: `panel` fill + faint top highlight (`inset 0 1px 0 rgba(255,255,255,.06)`). Light: white fill + soft shadow (`0 1px 2px rgba(0,0,0,.04), 0 8px 24px rgba(16,24,40,.06)`).
- Radius 24. Padding 20 to 24. Gutter 16. Inner rows and chips: pill (9999).
- One **hero tile** per page: gradient 135deg, dark to lime tint (`#0f1012` to `#2a3300`), lime numbers. Light mode: same tile, still dark. Everything else neutral.
- Header: 14px label, plus a 28px soft circle (`panel-2` dark, `#f2f3f5` light) holding a 16px icon, 1.5px stroke, round caps. Icons only in tile headers (sidebar icons are bare).
- Big numbers: 48px, weight 300, `ink`. Unit and caption 14px `ink-3`. Hierarchy by size and grey, not bold. Space Grotesk stays for page titles and marketing.

**Background**
- Dark: black page, one soft lime bloom (8 to 12% opacity, blurred ~120px) behind the hero tile only. Never behind text-heavy rows.
- Light: page `#f2f3f5` (pale grey). Lime only as a highlight block (a word, a tag, the active pill), never as text on white.
- Blueprint grid: marketing only. Not in the dashboard.

**Tables**
- No row lines. Row height 44px. Hover: tint (`panel-2` dark, `#f6f7f9` light). Status = dot + word in a pill (`ok` / `warn` / `bad`, small tinted fill). Problems first.

**Tile mode / Customize**
- Default view is a set of tiles on a 12-column grid. A **Customize** button (dark, top right) switches to edit mode: drag handle on each tile, remove (x), and a dashed "+ Add tile" card at the end. Done saves.
- Tile layout and visible tiles are saved per user. New users get the default set.
- **Recent activity is on top** (first tile or strip under the title), newest first. "Needs you" (corrections, failed inspections) comes right after. Not at the bottom.

### Collapsible sidebar template
- Width: 200px open, 64px collapsed (icons only, label in a tooltip). Toggle at the bottom of the sidebar. No border; separated by space.
- Row 36px, icon 16px, label 14px. Active: lime-tinted pill (lime at 14% fill, lime icon and label; light mode: lime-ink text on a lime 30% block). Inactive: `ink-3`.
- **Core items:** Dashboard, Permits, Jobs, Settings (Settings pinned at the bottom). No Cities item: cities are an "Add cities" button on the Permits page, and city logins live in Settings.
- **Coming soon group:** Brain, Agents. Greyed, not clickable, grey `Soon` pill (hidden when collapsed, dot instead).
- **Add a module = one entry** in the nav list (one file): `{ icon, label, route, soon?: true }`. `soon: true` greys it and moves it to the Coming soon group. Remove `soon` to ship it. No other edits.
- **Collapse state** is saved per user (localStorage, key `bc.sidebar`), applied before first paint so it doesn't flash. On phones the sidebar becomes a bottom bar with the core items; the toggle is hidden.

## Changelog
- 2026-11-30: Dashboard v2 built (`apps/web/app/dashboard/`). Tokens and motion live in `app/dashboard/dashboard.css`, scoped to `.dash`, so the marketing site is untouched. Theme is `<html data-theme>` (shared with the site; dashboard defaults to light, saved as `bc.theme`); sidebar state is `<html data-bc-side>` (`bc.sidebar`); tile layout is `bc.tiles`. All three are applied by an inline script before first paint. Lessons: never name a dashboard class after a Tailwind utility (`grid`, `grow`): unlayered CSS beats Tailwind's layer and breaks every `grid` on the page. A blurred bloom pseudo-element widens the page on phones: clip it (`overflow-x: clip` on the column, not `hidden`, so sticky still works). Status pills in rows: the worst problem wins, else "Inspection set", else the city status. Nicknames are saved per company on the server (`/api/nickname`), so Claude can use them too.
- 2026-11-30: Sidebar core items are Dashboard, Permits, Jobs, Settings. Cities is an "Add cities" button on Permits, not a nav item.
- 2026-11-30: Added "Dashboard (Scarlet-inspired)" and the collapsible sidebar template. Trace chose all starred options (borderless tiles, radius 24, one hero gradient tile, one lime bloom, grid on marketing only, light 48px numbers, 200/64 sidebar, 28px icon circles, light-first, rowless tables).
- 2026-11-22: First version, from the Higgsfield MCP page. Hi-vis lime chosen because it is already safety-vest color.
- 2026-11-22: Website rebuilt on these rules. Added the mobile layout lessons.
- 2026-11-26: Permit dashboard (`/dashboard`) built on these rules. Added status chip and problem-first notes.
- 2026-11-26: Setup checklist (`/dashboard/connect`): one card per city, slow steps (portal login ~30 s) show a named progress state in place, success flips the card without a reload.
- 2026-11-26: Freshness row on the dashboard and permit page: "Updated 4 min ago" on the left, a dark Refresh button on the right (never lime). While a refresh runs, old data stays on screen with "Checking the city portal…". After a city login, the card says "Go back to Claude" and shows the paste-back key as a mono pill.
- 2026-11-26: Inspector comments on the permit page: a dark "Inspector comments" button on passed and failed rows (a real portal read is slow, so it is on demand), "Reading the city portal…" while it loads, then a full-width `panel-2` box under the row. Keep long text out from beside a status chip, or it is squeezed on phones.
- 2026-11-26: Jobs section on `/dashboard`: one row per site, worst problem as a dot note, permits as small status-dot pills, one dark Edit button that opens rename and "Same site as" merge in place. Rows with no address say "No site address" instead of a blank title.
- 2026-11-26: Dashboard unified. Every dashboard page: eyebrow (name · company), one display title, underline tabs (Permits, Jobs, Cities; warn dot on Cities when a login is missing), then the same order: freshness row ("Checked with the city 4 min ago" + Refresh), summary, lists, Ask Claude last. Features not built yet get a dashed panel with a grey `Soon` pill in the spot they will live. Next.js bakes the `/api` proxy target at build time: set `BCMCP_API` before `next build` when testing locally.
