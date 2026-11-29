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

## Scottsdale (found 2026-11-28, not built yet)
- New permits since Jan 6, 2026 go through **SPUR**: Tyler EnerGov self service at `https://cityofscottsdaleaz-energovweb.tylerhost.net/apps/selfservice`. Users register an account there; guide linked from https://www.scottsdaleaz.gov/planning-development/scottsdale-spur.
- Older projects stay on the legacy eServices (`https://eservices.scottsdaleaz.gov/bldgresources/BuildingPermit`); online inspection scheduling there needs the keycode printed on the permit receipt. Inspection Services: 480-312-5750.
- Next: probe EnerGov's own JSON endpoints first (playbook step 2), then browser automation only if needed. Needs a real SPUR login to test.

## accela (Mesa, Accela Citizen Access)
- 2026-11-28: Mesa's portal ("Mesa E-Permit Online Portal", help at mesaaz.gov/business/dimes-help) is **Accela Citizen Access**, agency `MESA`: `https://aca-prod.accela.com/MESA`. mesaaz.gov answers bots with Akamai "Access Denied"; the ACA host does not.
- One `accela` adapter (`src/adapters/accela.ts`) for every ACA city: the jurisdiction's `baseUrl` is the agency root. Plain HTTP with a cookie jar, no browser.
- **Login** (from the CommunityView Angular bundle; tried only with a made-up user): GET `Login.aspx` for cookies, then `POST api/PublicUser/SignIn` JSON `{"Name","Pwd","IsRemember":0}`. Reply `{"type":"success"|"redirect"|"error","message","forcePasswordChange",...}`; a wrong login gives `"Invalid Username or Password."`. Mesa: `api/Settings/GetRecaptchaInfo` says no CAPTCHA on login (only on registration), `GetLoginSettings` `Enable:false` (no security questions). No SSO or MFA. Logged out, pages show a `Login` link and no `Logout`.
- **Public search** (logged out): `GET Cap/GlobalSearchResults.aspx?QueryText=<text>`. An exact record number 302s to `Cap/CapDetail.aspx?Module=Permits&TabName=Permits&capID1=..&capID2=..&capID3=..&agencyCode=MESA`. Fuzzy text gives a `gdvPermitList` grid (Date, Record Number, Record Type, Status, Short Notes, Related Records), newest first; row links and the pager ("Next >") are `__doPostBack`.
- **Postbacks need `Referer` and `Origin`**, or ACA answers Error.aspx "Potential cross-site request forgery attacks". Send every hidden field (`ACA_CS_FIELD`, `__VIEWSTATE`...) plus `__EVENTTARGET`.
- **Record page** (public on Mesa): number `lblPermitNumber`, type `lblPermitType`, status `lblRecordStatus`, Work Location, Project Description, Permit Expiration Date, and Conditions (`lblGeneralConditionsInfo`: name, description, `Applied | Lock | 02/19/2026`). We call a condition a hold when it is Applied and its severity is Lock/Hold or its name says hold; Notice conditions are not holds.
- **Review comments**: page method `POST CapDetail.aspx/GetProcessingData` JSON `{"agencyCode":"MESA","moduleName":"Permits"}` returns `{"d":"<html>"}`: each step (Application Submittal, Building Review, Planning Review...) with "Marked as <status> on <date> by <who>" and "Comment:". Public. The server remembers the record from the page just opened, so call it right after the record page with the same cookies. "Updated by DUA event" comments are system noise.
- **Fees**: page method `DisplayFeeNoPaid` `{"pageNum":"1","moduleName":"Permits"}`, public: rows plus "Total outstanding fees: $343.20". Statuses seen: In Review, Issued, Fees Due, Incomplete, Assigned, Closed, Withdrawn. Payment is on `payments.mesaaz.gov`.
- **Inspections are hidden logged out** (two issued pool permits showed "You have not added any inspections"). The grids (`gvListUpcoming`, `gvListCompleted`) fill via postback `ctl00$PlaceHolderMain$InspectionList$btnRefreshGridView`. The row parser is a guess at ACA's usual layout until a signed-in page is seen. Inspector comments (each inspection's detail popup) are not mapped yet.
- **My Records** (signed in): `Cap/MyRecordsCap.aspx`, read with the same grid reader by column header. **Not seen live**; `test/fixtures/accela/my-records.html` is modeled on ACA's standard grid. Replace it with a scrubbed real page after the first login.
- Mesa numbers: building `PMT26-19016`, temp `26TMP-054567`, also `ENVB`, `COD`, `TTCM`, `LICA`, `COS`. Not every number exists.
- **Gotcha: hard rate limit.** About 8 quick requests from one IP got HTTP 429 for about 4 minutes. The client sends one request at a time with a 2 s gap (`BCMCP_ACCELA_GAP_MS`) and backs off on 429. A permit costs 3 requests (page, processing, fees); finaled, cancelled and expired ones only use the list row.
- No official API: Accela's Construct API (`apis.accela.com`) needs a registered app and the agency to turn it on.
- Booking is not built (`bookingVerified: false`). Adapter `maturity` stays `planned` (Mesa shows as coming soon) until a live login works; then flip to `ready`.

### accela parity (Mesa) — updated 2026-11-28
Source: logged-out recon of aca-prod.accela.com/MESA. Built = what `src/adapters/accela.ts` does today. Nothing below is verified signed in.

**Sign in** (`api/PublicUser/SignIn`)
- [ ] Sign in (built, not verified)
- [ ] Reuse the saved session, sign in again when stale (built, not verified)

**Permits list** (`Cap/MyRecordsCap.aspx`)
- [ ] Permit number, address, type, status (built from public grid markup)
- [ ] Action buttons per permit
- [ ] Applied and expiry dates

**Permit record** (`Cap/CapDetail.aspx`)
- [ ] Fields and holds (conditions) (built, verified logged out)
- [ ] Reviews and review comments (Processing Status) (built, verified logged out)
- [ ] Fees due (built, verified logged out)
- [ ] Files and download
- [ ] Related records

**Inspections** (record page Inspections section)
- [ ] Upcoming
- [ ] Completed with result
- [ ] Inspector comments
- [ ] Request (`Cap/CapHome.aspx?IsToShowInspection=yes&module=Permits`)
- [ ] Cancel
- [ ] Reschedule

**Money**
- [ ] Balance (fees due per permit is built)
- [ ] Pay (on payments.mesaaz.gov, not planned)
