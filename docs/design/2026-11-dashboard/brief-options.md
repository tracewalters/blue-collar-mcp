Make 4 DIFFERENT dashboard layout options for Blue Collar MCP (permits for residential contractors who work in 2-3 cities), as static PNG images. CHEAP: no Next.js, no server, no clicking, no tests, no git. One standalone HTML file per option, rendered to one PNG each with playwright-core (Chromium; see how /code/Permit-MCP uses it; launch with args ['--no-sandbox']; viewport 1300 wide, full page). Output to /tmp/ui-options/option-a.png ... option-d.png (and the .html next to them). At most one fix round per option. Keep your replies very short.

Read only: /code/Permit-MCP/TASTE.md (dark theme, lime accent #d9ff00-ish, Inter, big bold headings) and /code/Permit-MCP/VISION.md section "Dashboard direction". Match that look.

Problem to solve: the current dashboard is messy: permits listed by recency guess, recent activity buried at the bottom, inspections a long pile. Contractor needs at a glance: what needs me now, what is coming up (inspections this week), what changed recently (activity feed, TOP not bottom), money owed, and each permit under a job nickname they chose. Permits can be archived. 2-3 cities, shown as small labels not pages.

Use the SAME fake data in all four so they compare fairly: company "Ridgeline Builders"; cities Phoenix, Scottsdale, Mesa; ~10 permits across 4 jobs with nicknames ("Miller kitchen remodel", "Oak St addition", "Pine Ave deck", "Camelback solar"); real-looking permit numbers; one failed inspection with inspector comment, one permit with corrections, one inspection tomorrow, one with $1,240 fees due, ~6 recent activity items (e.g. "Rough electrical failed, Phoenix, 2h ago"), 2 upcoming inspections.

The four options must differ in structure, not color:
A. Inbox / triage: top "Needs you" cards, then "Coming up", then activity feed; jobs below collapsed.
B. Jobs-first: a grid/board of job cards (nickname, city labels, progress through permit -> inspections -> final, next step, a red/yellow/green state).
C. Timeline/calendar-first: a week strip of inspections on top with permits and an activity rail on the right.
D. One dense table (Linear-style): single list grouped by job, sticky filters (city chips, status), activity as a slim right column.

Each image must show a header with the city chips and an Archive affordance somewhere. Final reply: 4 lines, one per option: file name + one sentence on what it is best at. Nothing else.
