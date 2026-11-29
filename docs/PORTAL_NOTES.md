# Portal notes

Lessons per portal platform. Add an entry after every adapter fix or build.

Format: `## <platform>` then dated bullets: what changed, how it was found, how it was fixed.

## shape-phx (City of Phoenix, Salesforce/Clariti)
- 2026-11-26: first adapter built from Stanley 1.0's playbook (vault `Knowledge/sops/shapephx-cli.md`). No API; headless Chromium via `playwright-core` signed in as the user. Needs a Chromium install (`~/.cache/ms-playwright` or `PLAYWRIGHT_CHROMIUM`).
- Login: dismiss the whatfix "Alright!" modal (it lives in an iframe and blocks clicks), click `Login` with JS, then email and password on the Microsoft B2C page (`phxadb2c.b2clogin.com`). No CAPTCHA or MFA seen from a datacenter IP. Takes about 25 s. The saved session is reused; if it expired the adapter signs in again with the stored login.
- Permits: `/s/permits`, rows are `li.bgccApplicationWidgetItem` (number, address, applicant, type, work, status, action links). "Permits Shared With Me" is a plain table. Action links like `Request Inspection` and `Corrections Required` are exposed as `actions`.
- Inspections: open the permit with `View` to get `recordId` (cached), then `/s/inspection-scheduler?permitId=<rid>`. Three `lightning-datatable`s in order: Request Inspection (Pending), Scheduled, History. Tables render empty first; wait for an `INS-` row. Use Playwright locators (they see through shadow DOM); `document.querySelectorAll` does not.
- Permit numbers can contain a space (`CTR-102608432- SME`); we strip it for ids and match with `-\s*`.
- 2026-11-26: Jobs group permits by site address. "Permits Shared With Me" rows carry no address, so they stay ungrouped. Addresses are matched after normalizing case, punctuation, directions (E/East), street types (St/Street) and unit labels (Unit/Ste/Apt/# keep their number, so different units are different jobs).
- Booking (`request-inspection`) is not enabled yet. Stanley's notes: click Request with JS, date format "Oct 26, 2026", site contact is required, verify the INS appears under Scheduled after Save, never on weekends or past dates.
- 2026-11-26: the adapter no longer caches. Freshness lives in `src/service.ts` (ADR 0002: 15 min, served from a per-Company `cache.json`, stale data refreshed in the background for the dashboard, while Claude waits for the fresh read and gets cached data marked `stale` only on error or timeout). Reading all inspections now reads the permit list in the same browser session first, so one refresh is one sign-in.
- 2026-11-26: booking dry run (`proposeInspection`) built from Stanley's `request-inspection --stop-before-save`. **Not yet run live: no test login.** Steps: open the Inspection Scheduler, refuse if that type is already in Scheduled, find exactly one Pending row of the type, JS-click its `Request` button (it sits in a scrolled datatable, a normal click misses), wait for `section.slds-modal`, check its `Name` input is the INS, then for each field JS-focus + select, type with the real keyboard, fire `change` and blur. Fields: `SHPE_Preferred_Date__c` ("Oct 26, 2026"), `SHPE_Site_Contact_Name__c`, `SHPE_Site_Contact_Phone_Number__c`, `SHPE_Site_Contact_Email_Address__c`. Read the values back and check `.slds-form-element__help` for "required"/"invalid", then always press `Cancel`. The preview is the read-back values.
- Site contact comes from the Company profile (`userName`, `phone`, `email`). The portal says "Require either email or phone number", so we refuse up front if the profile has neither.
- Weekend, past-date and already-scheduled refusals live in `src/service.ts`, so every city gets them. Commit (Save, then confirm the INS moved to Scheduled) is ticket 05.
- If the first live dry run fails: likely suspects are the field names, the `Name` check in the modal, or the date picker not taking typed text.
- 2026-11-26: inspector comments (`getInspection`, MCP `get_inspection`). Follows Stanley's `inspection <P> <INS>`: related list `/s/permit2/related/<rid>/MUSW__Inspections__r` (lazy-loads, scroll until the `INS-` link shows), open its `/s/inspection/<id>` record and read label/value pairs (`Inspection Comments`, `Status`, `Inspection Type`, `Completed Date`). Read on demand only, never in the inspection list (one browser session per inspection). **Not yet verified live**: built without credentials; the label parsing is covered by `test/shape-phx.test.ts` on made-up page text.
- 2026-11-26: booking is gated per adapter (`bookingVerified`). Shape PHX is `false` until the dry run works once against the real portal; until then `proposeInspection` says "Booking for Phoenix is being tested; not available yet." Flip it in `src/adapters/shape-phx.ts` after a live test. The "already scheduled" check lives only in `src/service.ts` now and compares by inspection number when the caller passes one (`inspectionId`), otherwise by type. `pressModalCancel` throws if it cannot press Cancel on an open form, so a dry run never leaves a form that could be saved. Found in the integration review.

## Parity checklists

One checklist per **Portal**: every page and action the city portal has, ticked when Blue Collar MCP can do it. Tick a box only when it works through the **Adapter** (CLI, MCP and dashboard). Add a dated note above when you tick one.

Template for a new portal (copy it, keep the groups, drop what the portal lacks):
```md
### <platform> parity (<city>) — updated YYYY-MM-DD
Source: <SOP, recording or how the map was found>. Built = what src/adapters/<platform>.ts does today.

**Sign in** (`<path>`)
- [ ] Sign in
- [ ] Reuse the saved session, sign in again when stale

**Permits list** (`<path>`)
- [ ] Permit number, address, type, status
- [ ] Action buttons per permit
- [ ] Permits shared with me
- [ ] Applied, issued and expiry dates

**Permit record** (`<path>`)
- [ ] Fields and alerts
- [ ] Reviews and review comments
- [ ] Corrections
- [ ] Fees
- [ ] Files and download
- [ ] Milestones / timeline

**Inspections** (`<path>`)
- [ ] Needed
- [ ] Scheduled
- [ ] History
- [ ] Inspector comments
- [ ] Request (two-phase, dry run first)
- [ ] Cancel
- [ ] Reschedule

**Money** (`<path>`)
- [ ] Balance
- [ ] Invoices
- [ ] Receipts
- [ ] Pay

**Other records** (`<path>`)
- [ ] Applications
- [ ] Licenses and registrations
- [ ] Requests
- [ ] Complaints
- [ ] Profile

**New work** (`<path>`)
- [ ] New application
- [ ] Revision or cancellation request
- [ ] Upload
```

### shape-phx parity (City of Phoenix) — updated 2026-11-26
Source: the portal map in Stanley's SOP (`Knowledge/sops/shapephx-cli.md`) and `scripts/bin/shapephx.py`. Built = what `src/adapters/shape-phx.ts` does today.

**Sign in**
- [x] Sign in (whatfix modal, B2C email + password)
- [x] Reuse the saved session, sign in again when stale

**Home `/s/`**
- [ ] User name and account balance
- [ ] Menu map (PAY, DATA/REPORTS, SHARE APPLICATION, REQUESTS, INVOICES, MORE)

**Permits `/s/permits`**
- [x] Permit number, address, type, work, status
- [x] Action buttons per permit (`Request Inspection`, `Corrections Required`)
- [x] Permits Shared With Me (no address, so not in a **Job**)
- [ ] Applied, issued and expiry dates (only shared permits carry a date today)

**Permit record `/s/application-reviewer?recordId=<rid>`**
- [x] Record id lookup (`View`, cached)
- [ ] Record fields
- [ ] Alerts
- [ ] Sharing Log
- [ ] File History
- [ ] Permit Request button (revision or cancellation, see below)
- [x] Schedule Inspection button (opens the scheduler, used to read inspections)

**Permit related lists `/s/permit2/related/<rid>/...`**
- [ ] Milestones (`MUSW__Milestones__r`)
- [ ] Submissions (`MUSW__Submissions__r`)
- [ ] Reviews and review comments (`MUSW__Reviews__r`, `/s/review/<id>`)
- [x] Inspections related list (`MUSW__Inspections__r`, used to find one inspection's record; unverified live)
- [ ] Clearances (`Clearances__r`)
- [ ] Files (`AttachedContentDocuments`)
- [ ] Download a file (PDF previewer)
- [ ] Related permits (`Permits__r`)

**Inspection Scheduler `/s/inspection-scheduler?permitId=<rid>`**
- [x] Request Inspection table (needed)
- [x] Scheduled Inspections table
- [x] Inspection History table (result and comment text)
- [x] One inspection record `/s/inspection/<id>` (status, source, result, inspector comments; unverified live)
- [x] Request dry run: Preferred Date, Site Contact Name, Phone, Email, then Cancel (**unverified live**; refused until `bookingVerified`)
- [ ] Request Save (ticket 05) and Site Specific Instructions
- [ ] Cancel a scheduled inspection (24 h notice)
- [ ] Reschedule (cancel, then request again: the portal has no reschedule)

**Money**
- [ ] Balance
- [ ] Invoices `/s/invoices`
- [ ] Receipts `/s/receipts`
- [ ] PAY search `/s/search-pay` (Invoice #, Permit #, Application #, Registration #), read only
- [ ] Pay (not planned to automate)

**My records (MORE menu)**
- [ ] Applications `/s/applications`
- [ ] Registrations `/s/registrations`
- [ ] Licenses `/s/licenses`
- [ ] Requests `/s/request`
- [ ] Complaints `/s/complaints`
- [ ] Profile: contact, company, registered contractor (`/s/contact/<id>`, `/s/account/<id>`, `/s/shpe-registered-contractor/<id>`)
- [ ] Address and parcel records (`/s/address/<id>`, `/s/parcel/<id>`)

**Other pages**
- [ ] DATA/REPORTS search `/s/advanced-search` (12 categories)
- [ ] Share an application `/s/shpeapplicationshare`
- [ ] Revision/Cancellation request form `/s/revision-application?...` (preview only)
- [ ] New applications: `/s/permit-navigation`, `/s/site-development-applications`, `/s/Zoning-Application`, `/s/license-application`, `/s/registration-application`, `/s/code-modification-application`, `/s/complaint-form` (preview only)
- [ ] Upload to a submission slot (not planned to automate)

**Ours, built on top of the portal**
- [x] **Jobs**: permits grouped by site address, rename and merge (2026-11-26)

## tyler-energov (City of Scottsdale "SPUR", Tyler EnerGov self service)
- 2026-11-28: adapter built (`src/adapters/tyler-energov.ts`), reads only, live-verified with Trace's account through the real server: 4 permits, 7 closed inspections plus 5 still to request, the past-due invoice ($7,167.70) as fees due, 3 inspections with inspector comments. Re-verified 2026-11-29 (same counts).
- Portal: `https://cityofscottsdaleaz-energovweb.tylerhost.net/apps/selfservice` (AngularJS SPA, tenant `scottsdaleazprod`). New permits since 2026-01-06 live here. Older projects stay on legacy eServices (`https://eservices.scottsdaleaz.gov/bldgresources/BuildingPermit`, needs the keycode from the permit receipt; Inspection Services 480-312-5750). Legacy is **out of scope**: a user with old permits sees only their SPUR ones.
- Login (headless Chromium, ~50 s): open `#/home`, wait 2.5 s (the first click races the SPA), click text `Login or Register`, modal button `Continue` (45 s timeout), Tyler Identity (Okta, `identity.tylerportico.com`): `input[name=identifier]`, `Next`, pick the password authenticator `[data-se="okta_password"]`, `input[type=password]`, submit, back on the portal. No MFA on this account; a code/app prompt returns `needs_2fa`. The whole sign-in is retried once unless the login itself was refused.
- After sign-in the SPA calls `/apps/selfservice/api/...` with headers `authorization` (Bearer, Okta JWT, **1 hour**), `tenantid`, `tenantname`, `tyler-tenanturl`, `tyler-tenant-culture`. We capture them from the first outgoing `/api/` request and then use plain `fetch`. A refused token comes back as **500 "An error has occurred."** (not 401), so 401/403/500 trigger one re-login; an expired JWT (`exp`) re-logs before the call. Sign-ins are serialized in-process (one live session per account).
- Endpoints (all `{Result, Success, ...}`):
  - Permits: `POST /api/energov/mypermits/search/` with `FilterIndex: 5` (All) and `StartDate`/`EndDate` **null**: that returns every permit (a date range filters by date). Fields: `PermitNumber`, `PermitType`, `WorkClassName`, `StatusName`, `MainAddress`, dates, `HasUnpaidFees`, `HasFailedInspections`, `HasActiveHolds`, `Status*Flag`, `PermitStatusReasonCodes` (1 not approved, 2 on hold, 3 unpaid fees, 4 failed inspection, 5 failed submittal, 6 resubmit file), `Reason` text.
  - Unpaid invoices: `POST /api/energov/invoice/invoicesElastic` `{StatusOption: 2, FilterOption: 1, ...}` -> `InvoiceNumber`, `TotalDue`, `StatusName` ("Invoiced, Past Due"), `InvoiceDueDate`, `EntityNumber` (the permit). Fees not yet invoiced: `POST /api/energov/entity/fees/search/summary` -> `TotalUnpaidFee` (only for permits flagged `HasUnpaidFees` without an invoice).
  - Holds: `POST /api/energov/entity/holds//search` (double slash is real) `{ModuleId: 1, EntityId: <PermitId guid>}` -> `Name`, `Active`.
  - All my inspections: `POST /api/energov/dashboard/my/existinginspections/` with `FilterIndex: 3` (0 requested, 1 scheduled, 2 closed, 3 all). `InspectionStatus` is the group (Closed), `StatusName` the result (Approved, Partial Pass, Canceled).
  - Still to request: `POST /api/energov/inspections/myremaininginspections/` (workflow inspections with no number; we list them as `needed` with id `<permit>/<type>`).
  - One permit: `POST /api/energov/entity/inspections/search/search` `{EntityId, IsExistingInspection: true|false}`; here the result sits in `InspectionStatus` and `EntityNumber` is empty.
  - Inspector comments: `GET /api/energov/inspections/getById/<InspectionId>` -> `Comment`, `AssignedInspectorName`; plus `POST /api/energov/entity/checklist/search` `{ModuleId, EntityId: <InspectionId>}` -> per-item `Comments`.
- Mapping: "Partial Pass" counts as failed (the permit then carries "Inspection Not Passed"). "Plan Approval Expired" -> expired. Holds, reasons and past-due invoices go in the new `Permit.alerts` (shown on the dashboard permit page).
- Security: the login lives only in the Company vault (sealed with the session). The token sits in memory and the vault, never in logs, errors or fixtures. Fixtures in `test/fixtures/tyler-energov/` are recorded responses with fake numbers, addresses, names and guids.
- Tests: `test/fake-energov.mjs` serves the fixtures and replaces the browser sign-in (`energov.signIn`, `energov.base`); `test/audit-scottsdale.test.mjs` drives the real server through MCP and `/api/*`, including a revoked token. Live check, by hand: `node --env-file=<user file> --env-file=<password file> scripts/live-scottsdale.mjs` (one real sign-in).
- Gotchas: each sign-in may end the user's own browser session on the portal, so keep live runs rare. The canary needs Chromium on the runner (same as Shape PHX). Booking is "not enabled yet" (`bookingVerified: false`); the SPA's request/cancel/reschedule live under `/api/energov/inspections/` (`schedule`, `cancel`, `reschedule`) and are never called.

### tyler-energov parity (Scottsdale) — updated 2026-11-28
Source: live recording of the SPA's API calls (dashboard, My Work, permit and inspection pages) and its `app/energov` bundle. Built = what `src/adapters/tyler-energov.ts` does today.

**Sign in** (Tyler Identity / Okta)
- [x] Sign in (email, password authenticator)
- [x] Reuse the token, sign in again when expired or refused

**Permits list** (`#/myWork?tab=MyPermits`)
- [x] Permit number, address, type, work class, status
- [x] Status reasons (on hold, unpaid fees, inspection not passed)
- [x] Applied and expiry dates
- [ ] Action buttons per permit (only "Pay Fees" is derived)
- [ ] Plans, projects, licenses, requests (Trace has none)

**Permit record** (`#/permit/<guid>`)
- [x] Holds (names)
- [x] Fees due (unpaid invoices, uninvoiced fees)
- [ ] Description, parcel, workflow steps (`permits/permitdetail`, `workflow/summary/activities`)
- [ ] Reviews and review comments (`ereviews/project`)
- [ ] Attachments and download
- [ ] Contacts, sub-records, conditions

**Inspections** (`#/myWork?tab=MyExistingInspections`, `#/inspectionDetail/inspection/<guid>`)
- [x] Needed (remaining workflow inspections)
- [x] Scheduled / requested (mapped, none on the test account)
- [x] History with results
- [x] Inspector comments (comment and checklist comments)
- [ ] Request (two-phase, dry run first)
- [ ] Cancel
- [ ] Reschedule

**Money** (`#/myInvoices`)
- [x] Balance (as fees due per permit)
- [x] Invoices (unpaid, past due as an alert)
- [ ] Receipts
- [ ] Pay (not planned to automate)

**New work**
- [ ] New application, upload (not planned)

**Legacy eServices** (`eservices.scottsdaleaz.gov`, permits before 2026-01-06)
- [ ] Not supported
