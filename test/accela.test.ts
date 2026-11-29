import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { hiddenFields, inspStatus, isoDay, nextPage, parseDetail, parseFeesDue, parseInspections, parseProcessing, parseRecordList, permitStatus, signedIn } from "../src/adapters/accela.ts";

const fx = (n: string) => readFileSync(new URL(`./fixtures/accela/${n}`, import.meta.url), "utf8");

test("accela: reads the record grid from Mesa's public search (trimmed real markup)", () => {
  const h = fx("search-results.html");
  const rows = parseRecordList(h);
  assert.deepEqual(rows.map((r) => r.id), ["PMT26-90001", "PMT26-90002"]);
  assert.equal(rows[0].type, "Residential Permit");
  assert.equal(rows[0].status, "Issued");
  assert.equal(rows[0].date, "10/01/2026");
  assert.match(rows[0].postBack ?? "", /gdvPermitList\$ctl02\$lnkPermitNumber$/);
  assert.equal(rows[0].description, undefined, "Short Notes is a count, not a description");
  assert.match(nextPage(h) ?? "", /gdvPermitList\$ctl13\$ctl07$/);
});

test("accela: reads a My Records grid with address, expiry, actions and a CapDetail link", () => {
  const h = fx("my-records.html");
  const [r] = parseRecordList(h);
  assert.equal(r.id, "PMT26-90003");
  assert.equal(r.address, "100 E Example St, Mesa AZ 85201");
  assert.equal(r.expires, "04/01/2027");
  assert.deepEqual(r.actions, ["Schedule an Inspection"]);
  assert.match(r.link ?? "", /^\/MESA\/Cap\/CapDetail\.aspx\?Module=Permits&capID1=REC26/);
  assert.equal(nextPage(h), undefined);
  assert.equal(hiddenFields(h).__VIEWSTATE, "abc+/=");
});

test("accela: maps portal wording to our statuses", () => {
  assert.equal(permitStatus("Issued"), "issued");
  assert.equal(permitStatus("Withdrawn"), "cancelled");
  assert.equal(permitStatus("Closed"), "finaled");
  assert.equal(permitStatus("Assigned"), "in_review");
  assert.equal(permitStatus("Resubmittal Required"), "corrections_required");
  assert.equal(inspStatus("Not Ready"), "failed");
  assert.equal(inspStatus("Approved"), "passed");
  assert.equal(inspStatus("Cancelled"), "cancelled");
  assert.equal(isoDay("10/1/2026 08:00 AM"), "2026-10-01");
});

test("accela: reads a record page: status, type, work location, description and open holds (scrubbed real page)", () => {
  const d = parseDetail(fx("record.html"));
  assert.equal(d.id, "PMT26-90004");
  assert.equal(d.status, "Incomplete");
  assert.equal(permitStatus(d.status), "corrections_required");
  assert.equal(d.type, "Residential Permit");
  assert.equal(d.address, "100 E EXAMPLE ST MESA, AZ 85201");
  assert.match(d.description ?? "", /^Example Home Addition: Home addition/);
  assert.equal(d.holds.length, 1);
  assert.match(d.holds[0], /^Historical District \(Lock\): Applicant must provide historic clearance/);
  assert.deepEqual(parseInspections(fx("record.html"), d.id), [], "logged out, Mesa shows no inspections");
});

test("accela: reads Processing Status: latest status per review step and only that status's comment (scrubbed real reply)", () => {
  const r = parseProcessing(fx("processing.html"));
  const step = (n: string) => r.find((x) => x.step === n);
  assert.deepEqual(step("Building Review"), { step: "Building Review", status: "Approved", date: "2025-07-24", comment: undefined });
  assert.equal(step("Application Submittal")?.status, "Accepted - Plan Review Req");
  assert.equal(step("Application Submittal")?.comment, undefined, "the old Incomplete Submittal comment is not current");
  assert.equal(step("Transportation")?.comment, "Located on a Private Drive, no Public street frontage.");
  assert.equal(step("Permit Issuance")?.status, "Issued");
  assert.equal(step("Inspections"), undefined, "a step with no status yet is left out");
  assert.ok(!r.some((x) => /Updated by DUA event/.test(x.comment ?? "")), "system notes are not comments");
});

test("accela: reads unpaid fees (scrubbed real reply)", () => {
  assert.equal(parseFeesDue(fx("fees.html")), 343.2);
  assert.equal(parseFeesDue(""), 0);
  assert.equal(parseFeesDue("<td>$100.00</td><td>$25.25</td>"), 125.25, "no total line: sum the amounts");
});

test("accela: reads inspection rows (made-up ACA markup, unverified for Mesa)", () => {
  const h = `<table id="ctl00_PlaceHolderMain_InspectionList_gvListUpcoming">
    <tr class="ACA_TabRow_Odd"><td>Scheduled</td><td>Pool Pre-Gunite (10012345)</td><td>11/30/2026 AM</td></tr></table>
    <table id="ctl00_PlaceHolderMain_InspectionList_gvListCompleted">
    <tr class="ACA_TabRow_Odd"><td>Not Ready</td><td>Footing (10012300)</td><td>Result by: Inspector on 11/02/2026</td></tr>
    <tr class="ACA_TabRow_Even"><td>Approved</td><td>Underground Plumbing (10012299)</td><td>10/28/2026</td></tr></table>`;
  assert.deepEqual(parseInspections(h, "PMT26-90003"), [
    { id: "10012345", permitId: "PMT26-90003", type: "Pool Pre-Gunite", status: "scheduled", scheduledFor: "2026-11-30", notes: "Scheduled" },
    { id: "10012300", permitId: "PMT26-90003", type: "Footing", status: "failed", scheduledFor: "2026-11-02", notes: "Not Ready" },
    { id: "10012299", permitId: "PMT26-90003", type: "Underground Plumbing", status: "passed", scheduledFor: "2026-10-28", notes: "Approved" },
  ]);
});

test("accela: tells signed-in pages from logged-out ones", () => {
  assert.equal(signedIn(fx("search-results.html") + '<a href="/MESA/Login.aspx">Login</a>'), false);
  assert.equal(signedIn('<a href="/MESA/Logout.aspx">Logout</a>'), true);
});
