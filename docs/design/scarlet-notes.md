# Scarlet (Behance, finance SaaS) - structure notes
Source: 9 tall images in /tmp/scarlet (s1..s9.webp). App UI is LIGHT (pale cool-grey page); marketing site is DARK. We borrow structure only.

## Layers / elevation
- Page: very pale tinted wash with soft radial colour bloom bottom-right and top (not flat).
- Sidebar: same wash, no panel box; separated by space, not a border.
- Tiles: near-white, translucent feel (glass-ish), NO visible border, very soft diffuse shadow, big radii. Tiles float.
- Hero tiles (1-2 per row): full saturated gradient fill (light-to-deep, top-left bright -> bottom-right deep) + faint translucent stacked-card shapes as decoration. Only these are colour; all else neutral.
- Popover/tooltip: solid near-black pill (chart tooltip). Primary buttons: solid near-black pill.
- Inner rows (table rows, role cards): tinted fill slightly darker than tile, no lines.
- Dark marketing site: black page, one big blurred glow arc/orb at edge, thin 1px low-contrast outline frames, glass cards with gradient fill.

## Spacing / grid
- ~12-column bento: hero tile ~50% wide + two small tiles ~20% each; below: wide chart (~65%) + side card (~30%); below: full-width table.
- Gutter ~16px. Tile padding ~20-24px. Radius: tiles ~24-28px, inner rows/chips pill (9999), buttons pill.
- Density: airy but data-forward; tables 3-6 rows, row height ~40px, no dividers.
- Page title (28-32px, light weight) + one-line grey subtitle top-left; date filter + primary button pill top-right.

## Tiles
- Header: small round icon container (28-32px, light grey circle) + 14px label; action pill top-right ("View agents ->", small arrow circle).
- Numbers: very large (48-64px), light/regular weight, unit small beside it in grey; caption below.
- Progress: segmented tick bar (thin vertical ticks) + percent pill; 3-segment pill bars for "2 of 3".
- Chart: soft bars, many thin, rounded tops, faded colour; ONE bar highlighted full colour with dark tooltip; minimal axis (4 y labels, 3-4 x labels), no gridlines.
- Status: dot + word in tinted pill (green Active, amber Paused).
- Approval card: big amount, meta chip, two full-width pill buttons (primary dark, secondary white).
- Toggles: dark pill switches in permissions table. Avatars: overlapping initials circles.
- Dashed-outline "+ Create" card for add actions. Empty/active: inactive = grey/faint, active = dark fill.

## Sidebar
- ~190-200px wide at 1440 design (about 14% of screen). No collapsed state shown (mobile uses bottom pill tab bar with 5 icons, active = dark pill with label).
- Top: logo mark + wordmark; below it a workspace switcher pill (building icon, name, chevron).
- Groups: main nav (5 items), thin divider, secondary group (Team, Activity log). No section labels. Bottom: Settings, Help, then profile pill (avatar initials, name, email, chevron).
- Active item: solid near-black pill with white text + icon. Inactive: grey text, icon only. Count badge: small tinted circle.
- Row height ~30-32px, icon 14-16px, label ~12-13px.

## Icons / logo
- Thin stroke (~1.5px) line icons, 14-16px, rounded caps; inside 28-32px soft circle containers in tile headers; bare in sidebar.
- Logo: small bold glyph in a dark rounded square + lowercase wordmark; giant faded wordmark used as background art on hero.

## Backgrounds / gradients
- Light page: two or three very soft, large blurred colour blobs (opacity ~20-40%) behind tiles, never behind text-heavy rows.
- Hero tiles: linear gradient ~135deg, light edge to deep; a faint inner bright highlight top-left; translucent glass shapes at 15-25% white.
- A tile on the right (pending approvals) uses a softer mesh/radial gradient with a wave shape: lower intensity than the hero tile.
- Dark site: big blurred radial glow at one edge, curved horizon arc with bright edge line, fading to pure black. Subtle.
- No noise seen. Photo/3D renders used only on marketing, not in app.

## Typography
- Geometric rounded sans (Outfit-like) for app display + numbers, light/regular weight for big numbers and titles; Inter-like for body/marketing.
- Scale: page title ~30, big KPI ~56, secondary KPI ~36, tile label 14, body/table 13, meta/axis 11-12, grey for secondary.
- Hierarchy by size and grey tone, not bold. Bold only in names within tables (600) and buttons.
- Marketing headlines: 2-line, first line white, second line muted or accent colour.

## Gaps vs our TASTE.md
- Ours: borders 1px, no shadows, no gradients except hero glow. Scarlet: borderless tiles, big radii, colour gradient hero tiles, soft bloom.
- Ours: uppercase bold Space Grotesk. Scarlet: light-weight lowercase-ish, big thin numbers.
- Ours has no light-mode app spec; Scarlet app is light-first, marketing dark.
