import { describe, expect, it } from "vitest";
import { applyBp, formatBp1, roundHalfUp } from "@/lib/engine/money";
import { buildLines, sipTierFils, termUnit } from "@/lib/engine/pricing";
import { PRICEBOOK, DEFAULT_MATRIX } from "@/lib/data";
import { newDia, newEdge, newSip, scenarioA, scenarioB, scenarioC, initialInput, renewalDia } from "@/lib/scenarios";
import { installedBaseOf } from "@/lib/crm/data";
import { routeApprovals, buildApprovalRecords, currentApproval } from "@/lib/engine/approvals";
import { canTransition, assertTransition, IllegalTransitionError, shouldExpire, STATUSES, TRANSITIONS } from "@/lib/engine/status";
import { canonicalJson, fingerprint, sha256Hex } from "@/lib/engine/fingerprint";
import { nextVersion } from "@/lib/engine/versioning";
import type { ProposalInput, Totals } from "@/lib/engine/types";
import type { PriceResult } from "@/lib/engine/pricing";
import { priceOf, run, TODAY, f } from "./helpers";

describe("rounding", () => {
  it("rounds half up to the nearest fil", () => {
    expect(roundHalfUp(5, 10)).toBe(1);
    expect(roundHalfUp(4, 10)).toBe(0);
    expect(roundHalfUp(15, 10)).toBe(2);
    expect(roundHalfUp(25, 10)).toBe(3);
    expect(roundHalfUp(-25, 10)).toBe(-3);
    expect(applyBp(1185250, 300)).toBe(35558); // 35.5575 -> 35.558
    expect(applyBp(4468455, 1000)).toBe(446846); // 446.8455 -> 446.846
    expect(applyBp(1149692, 1000)).toBe(114969); // 114.9692 -> 114.969
  });
  it("rejects non-integer fils", () => {
    expect(() => roundHalfUp(1.5, 10)).toThrow();
  });
  it("every line and total is integer fils", () => {
    for (const input of [scenarioA(TODAY), scenarioB(800, TODAY), scenarioC(TODAY)]) {
      const { lines, totals } = priceOf(input);
      for (const l of lines) for (const v of [l.unitFils, l.amountFils, l.originalAmountFils]) expect(Number.isSafeInteger(v)).toBe(true);
      for (const v of Object.values(totals)) if (typeof v === "number") expect(Number.isSafeInteger(v)).toBe(true);
    }
  });
});

describe("term multipliers", () => {
  it("applies 1.00, 0.95, 0.90 to core lines only", () => {
    expect(termUnit(950000, 10000)).toBe(950000);
    expect(termUnit(950000, 9500)).toBe(902500);
    expect(termUnit(950000, 9000)).toBe(855000);
    for (const [term, unit] of [[12, 950000], [24, 902500], [36, 855000]] as const) {
      const input = { ...scenarioA(TODAY), term } as ProposalInput;
      const { lines } = priceOf(input);
      expect(lines.find((l) => l.sku === "KT-DIA-100")!.unitFils).toBe(unit);
      expect(lines.find((l) => l.sku === "KT-DIA-CPE")!.unitFils).toBe(35000);
    }
  });
});

describe("SIP tiers", () => {
  it("uses the tier for the channel count at boundaries", () => {
    expect(sipTierFils(PRICEBOOK, 29)).toBe(7500);
    expect(sipTierFils(PRICEBOOK, 30)).toBe(6500);
    expect(sipTierFils(PRICEBOOK, 59)).toBe(6500);
    expect(sipTierFils(PRICEBOOK, 60)).toBe(5500);
    expect(sipTierFils(PRICEBOOK, 10)).toBe(7500);
  });
});

describe("installation waiver", () => {
  const ins = (term: 12 | 24 | 36, requested: boolean) => {
    const input = { ...scenarioA(TODAY), term, waiverRequested: requested };
    return priceOf(input).lines.find((l) => l.sku === "KT-DIA-INS")!;
  };
  it("is automatic at 36 months", () => expect(ins(36, false)).toMatchObject({ waived: true, waiverReason: "auto36", amountFils: 0 }));
  it("is available on request at 24 months, with approval", () => {
    expect(ins(24, false)).toMatchObject({ waived: false, amountFils: 250000 });
    expect(ins(24, true)).toMatchObject({ waived: true, waiverReason: "approved24" });
    const ev = run({ ...scenarioA(TODAY), term: 24, waiverRequested: true });
    expect(ev.routing.required.map((r) => r.role)).toEqual(["head-enterprise-sales"]);
    expect(ev.routing.required[0].reasons[0].code).toBe("waiver24");
  });
  it("is not available at 12 months", () => expect(ins(12, true)).toMatchObject({ waived: false, amountFils: 250000 }));
  it("does not charge installation for an upgrade", () => {
    expect(priceOf(scenarioC(TODAY)).lines.some((l) => l.sku === "KT-DIA-INS")).toBe(false);
  });
  it("never waives off-net, onboarding, SIP setup or porting", () => {
    const b = priceOf(scenarioB(800, TODAY)).lines;
    expect(b.filter((l) => ["KT-OFFNET-NRC", "KT-SDW-ONB"].includes(l.sku)).every((l) => !l.waived)).toBe(true);
    const c = priceOf(scenarioC(TODAY)).lines;
    expect(c.filter((l) => ["KT-SIP-SET", "KT-SIP-PORT"].includes(l.sku)).every((l) => !l.waived)).toBe(true);
  });
});

describe("bundle eligibility", () => {
  const base = scenarioB(800, TODAY);
  const withSites = (n: number) => ({ ...base, sites: base.sites.slice(0, n) });
  it("2 SD-WAN sites: no bundle", () => {
    expect(priceOf(withSites(2)).lines.some((l) => l.sku === "KT-SDW-BND")).toBe(false);
  });
  it("3 SD-WAN sites on Kalaam DIA: bundle", () => {
    expect(priceOf(withSites(3)).lines.some((l) => l.sku === "KT-SDW-BND")).toBe(true);
  });
  it("installed-base DIA underlay counts toward the bundle", () => {
    // HQ rides on the installed DIA 200. Two clinics on proposal DIA plus HQ = 3 sites.
    const lines = priceOf(withSites(3)).lines;
    expect(lines.some((l) => l.sku === "KT-SDW-BND")).toBe(true);
    // Make HQ a customer-provided underlay: only 2 Kalaam-underlay sites remain.
    const s = withSites(3);
    s.sites = s.sites.map((x, i) => (i === 0 ? { ...x, sdwan: { ...x.sdwan!, byoUnderlay: true, byoBandwidthMbps: 200 } } : x));
    expect(priceOf(s).lines.some((l) => l.sku === "KT-SDW-BND")).toBe(false);
  });
});

/* ------------------------------- Rules ------------------------------- */

function rule(input: ProposalInput, id: string, over = {}) {
  return run(input, null, over).rules.find((r) => r.ruleId === id)!;
}
const A = () => scenarioA(TODAY);
const B = () => scenarioB(800, TODAY);
const C = () => scenarioC(TODAY);
const mapSite = (input: ProposalInput, i: number, fn: (s: ProposalInput["sites"][number]) => ProposalInput["sites"][number]) => ({
  ...input,
  sites: input.sites.map((s, j) => (j === i ? fn(s) : s)),
});

describe("rules R01 to R20", () => {
  it("R01 DDoS needs 100 Mbps", () => {
    expect(rule(A(), "R01").status).toBe("pass");
    expect(rule(mapSite(A(), 0, (s) => ({ ...s, dia: { ...s.dia!, sku: "KT-DIA-050" } })), "R01").status).toBe("block");
  });
  it("R02 no managed router with an SD-WAN edge", () => {
    expect(rule(B(), "R02").status).toBe("pass");
    const r = rule(mapSite(B(), 1, (s) => ({ ...s, dia: { ...s.dia!, managedRouter: true } })), "R02");
    expect(r.status).toBe("block");
    expect(r.findings[0].message).toBe("The SD-WAN edge terminates the circuit. Remove the managed router.");
  });
  it("R03 termination device, warn on customer CPE", () => {
    expect(rule(A(), "R03").status).toBe("pass");
    expect(rule(mapSite(A(), 0, (s) => ({ ...s, dia: { ...s.dia!, managedRouter: false } })), "R03").status).toBe("block");
    expect(rule(mapSite(A(), 0, (s) => ({ ...s, dia: { ...s.dia!, managedRouter: false, customerCpe: true } })), "R03").status).toBe("warn");
  });
  it("R04 SD-WAN topology", () => {
    expect(rule(B(), "R04").status).toBe("pass");
    expect(rule({ ...B(), sites: B().sites.slice(0, 2) }, "R04").status).toBe("block");
    expect(rule(mapSite(B(), 0, (s) => ({ ...s, sdwan: { ...s.sdwan!, edge: "M" } })), "R04").status).toBe("block");
    expect(rule(mapSite(B(), 1, (s) => ({ ...s, isHub: true })), "R04").status).toBe("block");
  });
  it("R05 edge covers underlay", () => {
    expect(rule(B(), "R05").status).toBe("pass");
    expect(rule(mapSite(B(), 1, (s) => ({ ...s, dia: { ...s.dia!, sku: "KT-DIA-200" } })), "R05").status).toBe("block");
  });
  it("R06 SD-WAN underlay required", () => {
    expect(rule(B(), "R06").status).toBe("pass");
    expect(rule(mapSite(B(), 1, (s) => ({ ...s, dia: null })), "R06").status).toBe("block");
    expect(rule(mapSite(B(), 1, (s) => ({ ...s, dia: null, sdwan: { ...s.sdwan!, byoUnderlay: true, byoBandwidthMbps: 50 } })), "R06").status).toBe("pass");
  });
  it("R07 customer-provided underlay warns about SLA", () => {
    expect(rule(B(), "R07").status).toBe("pass");
    expect(rule(mapSite(B(), 1, (s) => ({ ...s, dia: null, sdwan: { ...s.sdwan!, byoUnderlay: true, byoBandwidthMbps: 50 } })), "R07").status).toBe("warn");
  });
  it("R08 SIP needs an access circuit", () => {
    expect(rule(C(), "R08").status).toBe("pass");
    expect(rule(mapSite(C(), 0, (s) => ({ ...s, dia: null, installedServiceIds: [] })), "R08").status).toBe("block");
  });
  it("R09 SIP needs a SIP-enabled PBX", () => {
    expect(rule(C(), "R09").status).toBe("pass");
    // Qalali's PBX is not SIP-enabled in the CRM.
    const b = mapSite(B(), 0, (s) => ({ ...s, sip: newSip({ channels: 10 }) }));
    const r = rule(b, "R09");
    expect(r.status).toBe("block");
    expect(r.findings[0].message).toContain("Route to Pre-Sales for a session border controller option.");
    expect(rule({ ...b, pbxSipDeclared: true }, "R09").status).toBe("pass");
  });
  it("R10 SIP channels and DID capacity", () => {
    expect(rule(C(), "R10").status).toBe("pass");
    expect(rule(mapSite(C(), 0, (s) => ({ ...s, sip: { ...s.sip!, channels: 25 } })), "R10").status).toBe("block");
    expect(rule(mapSite(C(), 0, (s) => ({ ...s, sip: { ...s.sip!, did100: 0, did10: 3 } })), "R10").status).toBe("block");
  });
  it("R11 max 4 IPv4 blocks", () => {
    expect(rule(mapSite(A(), 0, (s) => ({ ...s, dia: { ...s.dia!, ipBlocks: 4 } })), "R11").status).toBe("pass");
    expect(rule(mapSite(A(), 0, (s) => ({ ...s, dia: { ...s.dia!, ipBlocks: 5 } })), "R11").status).toBe("block");
  });
  it("R12 minimum term", () => {
    expect(rule(B(), "R12").status).toBe("pass");
    expect(rule({ ...B(), term: 12 }, "R12").status).toBe("block");
    expect(rule({ ...A(), term: 12 }, "R12").status).toBe("pass");
  });
  it("R13 discount above 20% is non-standard", () => {
    expect(rule({ ...A(), discountBp: 2000 }, "R13").status).toBe("pass");
    const r = rule({ ...A(), discountBp: 2050 }, "R13");
    expect(r.status).toBe("block");
    expect(r.findings[0].message).toBe("Non-standard deal. Route to Bid Desk.");
  });
  it("R14 off-net site warns", () => {
    expect(rule(A(), "R14").status).toBe("pass");
    expect(rule(B(), "R14").status).toBe("warn");
  });
  it("R15 premium SLA off-net is resolved by Service Delivery approval", () => {
    const b = mapSite(B(), 5, (s) => ({ ...s, dia: { ...s.dia!, sla: "Premium" } }));
    expect(rule(B(), "R15").status).toBe("pass");
    expect(rule(b, "R15").status).toBe("block");
    const approved = [{ role: "service-delivery" as const, reasons: [], triggerKey: "x", status: "Approved" as const, requestedAt: "", actedAt: "", comment: null, carriedFromVersion: null }];
    expect(run(b, approved).rules.find((r) => r.ruleId === "R15")!.status).toBe("pass");
  });
  it("R16 CRM fields must match", () => {
    expect(rule(A(), "R16").status).toBe("pass");
    expect(rule(A(), "R16", { crm: { syncedFingerprint: "aaa", currentFingerprint: "bbb" } }).status).toBe("block");
  });
  it("R17 contacts required", () => {
    expect(rule(A(), "R17").status).toBe("pass");
    expect(rule({ ...A(), billingContactId: null }, "R17").status).toBe("block");
  });
  it("R18 commitment language", () => {
    const note = (n: string) => ({ ...A(), content: { ...A().content, note: n } });
    expect(rule(note("We look forward to working with you."), "R18").status).toBe("pass");
    expect(rule(note("We guarantee 100% uptime."), "R18").status).toBe("block");
    expect(rule(note("خدمة مضمون استمرارها"), "R18").status).toBe("block");
    expect(rule(note("This is penalty-free."), "R18").status).toBe("block");
  });
  it("R19 note length", () => {
    const note = (n: string) => ({ ...A(), content: { ...A().content, note: n } });
    expect(rule(note("x".repeat(600)), "R19").status).toBe("pass");
    expect(rule(note("x".repeat(601)), "R19").status).toBe("block");
  });
  it("R20 renewal due within 90 days", () => {
    expect(rule(C(), "R20").status).toBe("pass");
    const empty = initialInput("OPP-2026-0420", TODAY);
    const r = rule(empty, "R20");
    expect(r.status).toBe("warn");
    expect(r.findings[0].field).toBe("renewal:IB-1003-01");
    // Qalali's DIA ends in 14 months: no prompt.
    expect(rule(B(), "R20").status).toBe("pass");
  });
});

/* ------------------------------ Approvals ------------------------------ */

function fakePriced(tcvExVat: number, netMrc = 1000000, cost = 100000, discountBp = 0): PriceResult {
  const totals = { tcvExVat, netMrc, discountBp } as unknown as Totals;
  return { lines: [], totals, internal: { monthlyCostFils: cost, marginBp: 9000 } };
}

describe("approval routing", () => {
  it("Scenario A and C need none", () => {
    expect(run(A()).routing.required).toEqual([]);
    expect(run(C()).routing.required).toEqual([]);
  });
  it("Scenario B v1.0 at 10% needs Service Delivery, Head of Enterprise Sales, Commercial Finance in order", () => {
    const r = run(scenarioB(1000, TODAY)).routing.required;
    expect(r.map((x) => x.role)).toEqual(["service-delivery", "head-enterprise-sales", "commercial-finance"]);
    expect(r[2].reasons.map((x) => x.code)).toEqual(["tcv"]);
  });
  it("Scenario B v1.1 carries forward Service Delivery only", () => {
    const v10 = run(scenarioB(1000, TODAY)).routing.required;
    let recs = buildApprovalRecords(v10, null, null, "t0");
    recs = recs.map((r) =>
      r.role === "service-delivery"
        ? { ...r, status: "Approved", comment: "Feasible via partner last mile, 45 working days." }
        : r.role === "head-enterprise-sales"
          ? { ...r, status: "ChangesRequested", comment: "Approve up to 8% given the 36-month term." }
          : r,
    );
    const v11req = run(scenarioB(800, TODAY)).routing.required;
    expect(v11req.map((x) => x.role)).toEqual(["service-delivery", "head-enterprise-sales", "commercial-finance"]);
    const v11 = buildApprovalRecords(v11req, recs, "1.0", "t1");
    expect(v11.map((r) => r.status)).toEqual(["CarriedForward", "Pending", "Pending"]);
    expect(v11[0].comment).toBe("Carried forward, inputs unchanged");
    expect(v11[0].carriedFromVersion).toBe("1.0");
    expect(currentApproval(v11)!.role).toBe("head-enterprise-sales");
  });
  it("discount thresholds at 5.0%, 12.0%, 20.0% and 20.5%", () => {
    const roles = (bp: number) => routeApprovals({ ...A(), discountBp: bp }, fakePriced(1000), DEFAULT_MATRIX);
    expect(roles(500).required).toEqual([]);
    expect(roles(550).required.map((r) => r.role)).toEqual(["head-enterprise-sales"]);
    expect(roles(1200).required.map((r) => r.role)).toEqual(["head-enterprise-sales"]);
    expect(roles(1250).required.map((r) => r.role)).toEqual(["cco", "commercial-finance"]);
    expect(roles(2000).required.map((r) => r.role)).toEqual(["cco", "commercial-finance"]);
    expect(roles(2050).nonStandard).toBe(true);
    expect(roles(2050).nonStandardReason).toContain("Non-standard deal. Route to Bid Desk.");
  });
  it("TCV at exactly 150,000.000 does not trigger, 150,000.001 does", () => {
    expect(routeApprovals(A(), fakePriced(150000000), DEFAULT_MATRIX).required).toEqual([]);
    expect(routeApprovals(A(), fakePriced(150000001), DEFAULT_MATRIX).required.map((r) => r.role)).toEqual(["commercial-finance"]);
  });
  it("margin below 35% triggers Commercial Finance", () => {
    expect(routeApprovals(A(), fakePriced(1000, 1000000, 650000), DEFAULT_MATRIX).required).toEqual([]);
    expect(routeApprovals(A(), fakePriced(1000, 1000000, 650001), DEFAULT_MATRIX).required.map((r) => r.role)).toEqual(["commercial-finance"]);
  });
  it("matrix changes change routing", () => {
    const m = { ...DEFAULT_MATRIX, discountBands: DEFAULT_MATRIX.discountBands.map((b) => (b.id === "band-1" ? { ...b, maxBp: 200 } : b)) };
    expect(routeApprovals(A(), fakePriced(1000, 1000000, 100000, 300), m).required.map((r) => r.role)).toEqual(["head-enterprise-sales"]);
  });
  it("formats one decimal", () => expect(formatBp1(1250)).toBe("12.5%"));
});

/* ------------------------------ Status ------------------------------ */

describe("status machine", () => {
  it("allows the main path", () => {
    expect(canTransition("Draft", "AwaitingApproval")).toBe(true);
    expect(canTransition("AwaitingApproval", "ChangesRequested")).toBe(true);
    expect(canTransition("ChangesRequested", "Draft")).toBe(true);
    expect(canTransition("AwaitingApproval", "Approved")).toBe(true);
    expect(canTransition("Approved", "Generated")).toBe(true);
    expect(canTransition("Draft", "Generated")).toBe(true);
    expect(canTransition("Generated", "Sent")).toBe(true);
    expect(canTransition("Sent", "Accepted")).toBe(true);
    expect(canTransition("Sent", "Lost")).toBe(true);
    expect(canTransition("Sent", "Expired")).toBe(true);
  });
  it("rejects illegal transitions", () => {
    expect(() => assertTransition("Draft", "Sent")).toThrow(IllegalTransitionError);
    expect(() => assertTransition("AwaitingApproval", "Generated")).toThrow(IllegalTransitionError);
    expect(() => assertTransition("Accepted", "Draft")).toThrow(IllegalTransitionError);
    expect(() => assertTransition("Lost", "Sent")).toThrow(IllegalTransitionError);
    expect(() => assertTransition("Draft", "Accepted")).toThrow(IllegalTransitionError);
    for (const s of STATUSES) expect(TRANSITIONS[s]).toBeDefined();
  });
  it("expires sent proposals after validity", () => {
    expect(shouldExpire("Sent", "2026-12-01", TODAY)).toBe(true);
    expect(shouldExpire("Sent", "2026-12-30", TODAY)).toBe(false);
    expect(shouldExpire("Accepted", "2026-12-01", TODAY)).toBe(false);
  });
});

describe("versioning", () => {
  it("numbers versions", () => {
    expect(nextVersion([])).toBe("1.0");
    expect(nextVersion([{ version: "1.0", sent: false }])).toBe("1.1");
    expect(nextVersion([{ version: "1.0", sent: false }, { version: "1.1", sent: true }])).toBe("2.0");
    expect(nextVersion([{ version: "1.0", sent: true }, { version: "2.0", sent: false }])).toBe("2.1");
  });
});

describe("fingerprint", () => {
  it("is stable across key order", () => {
    expect(canonicalJson({ b: 1, a: [2, { d: 1, c: 2 }] })).toBe(canonicalJson({ a: [2, { c: 2, d: 1 }], b: 1 }));
    expect(fingerprint({ b: 1, a: 2 })).toBe(fingerprint({ a: 2, b: 1 }));
    expect(fingerprint({ a: 1 })).not.toBe(fingerprint({ a: 2 }));
  });
  it("is a correct SHA-256", () => {
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(sha256Hex("")).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(sha256Hex("فنادق")).toHaveLength(64);
  });
});

describe("helpers", () => {
  it("builds renewal lines from the installed base", () => {
    const ib = installedBaseOf("ACC-1003", TODAY)[0];
    expect(renewalDia(ib).lineType).toBe("Continue");
    expect(renewalDia(ib, "KT-DIA-200").lineType).toBe("Upgrade");
    expect(newEdge("S").security).toBe(false);
    expect(newDia("KT-DIA-020").lineType).toBe("New");
    expect(f("1.000")).toBe(1000);
    expect(buildLines(initialInput("OPP-2026-0412", TODAY), PRICEBOOK, [])).toEqual([]);
  });
});
