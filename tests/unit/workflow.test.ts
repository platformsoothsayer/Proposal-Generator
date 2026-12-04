import { describe, expect, it } from "vitest";
import { DEFAULT_MATRIX } from "@/lib/data";
import { scenarioA, scenarioB, scenarioC } from "@/lib/scenarios";
import { actOnApproval, createProposal, documentReady, generate, markSent, recordAcceptance, revise, submitForApproval, updateDraft, expireIfDue } from "@/lib/workflow";
import { diffSnapshots } from "@/lib/diff";
import { fingerprint } from "@/lib/engine/fingerprint";
import type { Env } from "@/lib/workflow";

const T0 = Date.parse("2026-12-04T08:00:00Z");
const env = (secs: number, role: Env["role"] = "account-manager"): Env => ({ now: T0 + secs * 1000, role });

describe("Scenario A workflow", () => {
  it("generates v1.0 without approvals and stops the stopwatch", () => {
    let p = createProposal({ id: "p1", seq: 141, input: scenarioA("2026-12-04"), origin: "opportunity", matrix: DEFAULT_MATRIX, env: env(0) });
    expect(p.ref).toBe("KT-PRO-2026-00141");
    p = generate(p, env(60));
    expect(p.status).toBe("Generated");
    expect(p.versions[0].version).toBe("1.0");
    p = documentReady(p, "en", 3000, env(68));
    expect(p.versions[0].timer).toEqual({ activeSeconds: 68, pausedSeconds: 0, underTarget: true });
    expect(p.versions[0].snapshot.totals.tcvInclVat).toBe(45571796);
    // Regeneration from the same snapshot yields the same fingerprint.
    expect(fingerprint(p.versions[0].snapshot)).toBe(p.versions[0].fingerprint);
    p = markSent(p, env(80));
    expect(p.status).toBe("Sent");
    // Editing a sent proposal creates v2.0
    p = revise(p, env(90));
    p = updateDraft(p, { ...p.draft, discountBp: 200 }, env(91));
    p = generate(p, env(95));
    expect(p.versions.map((v) => v.version)).toEqual(["1.0", "2.0"]);
    expect(p.versions[0].sent).toBe(true);
  });
});

describe("Scenario B workflow", () => {
  it("routes, requests changes, revises to 8%, carries forward and generates", () => {
    let p = createProposal({ id: "p2", seq: 142, input: scenarioB(1000, "2026-12-04"), origin: "intake", matrix: DEFAULT_MATRIX, env: env(0) });
    p = submitForApproval(p, env(50));
    expect(p.status).toBe("AwaitingApproval");
    expect(p.versions[0].version).toBe("1.0");
    expect(p.versions[0].approvals.map((a) => [a.role, a.status])).toEqual([
      ["service-delivery", "Pending"],
      ["head-enterprise-sales", "Pending"],
      ["commercial-finance", "Pending"],
    ]);
    expect(() => actOnApproval(p, "head-enterprise-sales", "approve", "", env(60, "head-enterprise-sales"))).toThrow();
    p = actOnApproval(p, "service-delivery", "approve", "Feasible via partner last mile, 45 working days.", env(600, "service-delivery"));
    expect(() => actOnApproval(p, "head-enterprise-sales", "changes", "", env(700, "head-enterprise-sales"))).toThrow(/comment/);
    p = actOnApproval(p, "head-enterprise-sales", "changes", "Approve up to 8% given the 36-month term.", env(1200, "head-enterprise-sales"));
    expect(p.status).toBe("ChangesRequested");
    p = revise(p, env(1210));
    p = updateDraft(p, { ...p.draft, discountBp: 800 }, env(1220), { field: "Discount", from: "10%", to: "8%" });
    p = submitForApproval(p, env(1230));
    expect(p.versions[1].version).toBe("1.1");
    expect(p.versions[0].status).toBe("Superseded");
    expect(p.versions[1].approvals.map((a) => [a.role, a.status])).toEqual([
      ["service-delivery", "CarriedForward"],
      ["head-enterprise-sales", "Pending"],
      ["commercial-finance", "Pending"],
    ]);
    const diff = diffSnapshots(p.versions[0].snapshot, p.versions[1].snapshot);
    expect(diff.find((d) => d.field === "Discount")).toMatchObject({ from: "10%", to: "8%" });
    expect(diff.find((d) => d.field === "TCV excl. VAT")!.deltaFils).toBe(155595244 - 152377924);
    p = actOnApproval(p, "head-enterprise-sales", "approve", "", env(1800, "head-enterprise-sales"));
    p = actOnApproval(p, "commercial-finance", "approve", "", env(2400, "commercial-finance"));
    expect(p.status).toBe("Approved");
    p = generate(p, env(2460));
    p = documentReady(p, "en", 3000, env(2470));
    const t = p.versions[1].timer!;
    // Active: 50 s to submit, 30 s revising until resubmit, 70 s from final approval to the first PDF.
    expect(t.activeSeconds).toBe(50 + 30 + 70);
    expect(t.pausedSeconds).toBe(1210 - 50 - 10 + (2400 - 1230));
    expect(p.versions[1].snapshot.totals.tcvExVat).toBe(155595244);
    p = markSent(p, env(2500));
    p = recordAcceptance(p, "2026-12-20", "Omar Nasser", env(2600));
    expect(p.status).toBe("Accepted");
  });
});

describe("Scenario C workflow", () => {
  it("generates without approvals", () => {
    let p = createProposal({ id: "p3", seq: 143, input: scenarioC("2026-12-04"), origin: "opportunity", matrix: DEFAULT_MATRIX, env: env(0) });
    p = generate(p, env(70));
    expect(p.versions[0].snapshot.totals.tcvInclVat).toBe(46259128);
    expect(p.versions[0].snapshot.customer.legalNameAr).toBe("فنادق ومساكن ساحل الصدف ذ.م.م");
  });
  it("expires a sent proposal after validity", () => {
    let p = createProposal({ id: "p4", seq: 144, input: scenarioC("2026-12-04"), origin: "opportunity", matrix: DEFAULT_MATRIX, env: env(0) });
    p = markSent(generate(p, env(10)), env(20));
    p = expireIfDue(p, env(40 * 86400));
    expect(p.status).toBe("Expired");
  });
});
