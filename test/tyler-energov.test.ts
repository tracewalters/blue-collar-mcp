import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { inspStatus, mapInspections, mapPermits, permitStatus, type EPermit } from "../src/adapters/tyler-energov.ts";

const fx = (n: string) => JSON.parse(readFileSync(new URL(`./fixtures/tyler-energov/${n}.json`, import.meta.url), "utf8")).Result;

test("EnerGov permit statuses map to the common schema", () => {
  const p = (StatusName: string, more: Partial<EPermit> = {}) => permitStatus({ PermitId: "x", PermitNumber: "X", PermitType: "T", StatusName, ...more });
  assert.equal(p("Plan Approval Expired", { StatusHoldFlag: true } as Partial<EPermit>), "expired");
  assert.equal(p("Expired"), "expired");
  assert.equal(p("Complete", { StatusCompletedFlag: true }), "finaled");
  assert.equal(p("Finaled"), "finaled");
  assert.equal(p("Void"), "cancelled");
  assert.equal(p("Cancelled"), "cancelled");
  assert.equal(p("In Review", { PermitStatusReasonCodes: [6] }), "corrections_required");
  assert.equal(p("Corrections Required"), "corrections_required");
  assert.equal(p("Issued", { StatusIssuedFlag: true }), "issued");
  assert.equal(p("Issued", { StatusIssuedFlag: true, HasFailedInspections: true }), "inspection_phase");
  assert.equal(p("Denied", { StatusFailureFlag: true }), "denied");
  assert.equal(p("Submitted - Online"), "submitted");
  assert.equal(p("Plan Review"), "in_review");
});

test("EnerGov inspection results map to the common schema", () => {
  assert.equal(inspStatus("Approved", "Closed"), "passed");
  assert.equal(inspStatus("Partial Pass", "Closed"), "failed");
  assert.equal(inspStatus("Failed", "Closed"), "failed");
  assert.equal(inspStatus("Canceled", "Closed"), "cancelled");
  assert.equal(inspStatus("Completed"), "completed");
  assert.equal(inspStatus("", "Closed"), "completed");
  assert.equal(inspStatus("Requested", "Requested"), "scheduled");
  assert.equal(inspStatus("Scheduled", "Scheduled"), "scheduled");
});

test("recorded permits: fees due from unpaid invoices, holds and reasons as alerts", () => {
  const [a, b, c, d] = mapPermits("scottsdale-az", fx("permits"), fx("invoices"), { holds: { "BLMR-00103-2026": ["Expired Permit Hold"] } });
  assert.deepEqual([a.status, a.feesDue, a.appliedAt, a.expiresAt], ["expired", 7167.7, "2026-05-21", undefined]);
  assert.deepEqual(a.alerts, ["On Hold", "Unpaid Fees", "Invoice INV-00000042 past due: $7,167.70 (due 2026-06-20)"]);
  assert.deepEqual([b.status, b.feesDue, b.expiresAt, b.alerts], ["inspection_phase", 0, "2027-07-26", ["Inspection Not Passed"]]);
  assert.deepEqual([c.status, c.alerts], ["expired", ["Hold: Expired Permit Hold"]]);
  assert.deepEqual([d.status, d.alerts, d.address], ["finaled", undefined, "200 N EXAMPLE AVE SCOTTSDALE, AZ 85250"]);
  // Fees not invoiced yet come from the per-permit summary.
  assert.equal(mapPermits("x", fx("permits"), [], { unpaid: { "UTL-00101-2026": 12.5 } })[0].feesDue, 12.5);
});

test("recorded inspections: closed ones by number, remaining ones as needed", () => {
  const all = mapInspections(fx("inspections"), fx("remaining"));
  assert.equal(all.length, 12);
  assert.deepEqual(all[0], { id: "FE-UTL-900001-2026", permitId: "UTL-00102-2026", type: "FE - Utilities Inspection", status: "passed", scheduledFor: "2026-07-31", notes: "Approved" });
  assert.deepEqual(all.at(-1), { id: "UTL-00102-2026/FE - Paving Inspection", permitId: "UTL-00102-2026", type: "FE - Paving Inspection", status: "needed" });
  // Per-permit search leaves EntityNumber empty: the permit id is filled in.
  const one = mapInspections(fx("inspections").map((r: object) => ({ ...r, EntityNumber: "" })), [], "UTL-00102-2026");
  assert.ok(one.every((i) => i.permitId === "UTL-00102-2026"));
});
