import { describe, expect, it } from "vitest";
import { SAMPLE_EMAILS } from "@/lib/intake/samples";
import { extractWithRules } from "@/lib/intake/parser";
import { prefillFromExtraction } from "@/lib/intake/prefill";
import { priceOf, run, TODAY } from "./helpers";

const email = (id: "A" | "B" | "C") => SAMPLE_EMAILS.find((e) => e.id === id)!.text;

describe("intake parser (rules engine)", () => {
  it("Scenario A English email", () => {
    const x = extractWithRules(email("A"));
    expect(x.engine).toBe("rules");
    expect(x.language).toBe("en");
    expect(x.account?.accountId).toBe("ACC-1001");
    expect(x.config).toMatchObject({ services: ["DIA"], bandwidthMbps: 100, premiumSla: true, ddos: true, backup: true, block: "346", termMonths: 36, outputLanguage: "en" });
    expect(x.fields.find((f) => f.key === "ddos")!.phrase).toBe("DDoS");
    // Every phrase appears verbatim in the email, so it can be highlighted.
    for (const fl of x.fields) if (fl.phrase) expect(email("A")).toContain(fl.phrase);
  });
  it("Scenario B English email", () => {
    const x = extractWithRules(email("B"));
    expect(x.account?.accountId).toBe("ACC-1002");
    expect(x.config.services.sort()).toEqual(["DIA", "SDW"]);
    expect(x.config).toMatchObject({ bandwidthMbps: 50, security: true, termMonths: 36, discountPct: 10, siteCount: 6 });
    expect(x.config.siteAreas.sort()).toEqual(["Budaiya", "Hamad Town", "Isa Town", "Muharraq", "Riffa", "Seef"]);
    for (const fl of x.fields) if (fl.phrase) expect(email("B")).toContain(fl.phrase);
  });
  it("Scenario C Arabic email", () => {
    const x = extractWithRules(email("C"));
    expect(x.language).toBe("ar");
    expect(x.account?.accountId).toBe("ACC-1003");
    expect(x.config.services.sort()).toEqual(["DIA", "SIP"]);
    expect(x.config).toMatchObject({ bandwidthMbps: 200, currentBandwidthMbps: 50, premiumSla: true, termMonths: 24, channels: 30, portNumbers: 40, didBlock: true, renewal: true, upgrade: true, outputLanguage: "ar" });
    for (const fl of x.fields) if (fl.phrase) expect(email("C")).toContain(fl.phrase);
  });
  it("returns no CRM match for an unknown customer", () => {
    expect(extractWithRules("Hello, we need 100 Mbps internet for our office. Regards, Example Trading Company").account).toBeNull();
  });
});

describe("intake prefill", () => {
  it("Scenario B email prefills the v1.0 configuration at 10%", () => {
    const { input } = prefillFromExtraction(extractWithRules(email("B")), TODAY);
    expect(input.sites).toHaveLength(6);
    expect(priceOf(input).totals.tcvExVat).toBe(152377924);
    expect(run(input).routing.required.map((r) => r.role)).toEqual(["service-delivery", "head-enterprise-sales", "commercial-finance"]);
  });
  it("Scenario C email prefills the renewal, upgrade and SIP (discount set by the account manager)", () => {
    const { input } = prefillFromExtraction(extractWithRules(email("C")), TODAY);
    expect(input.content.languages).toEqual(["ar"]);
    expect(priceOf({ ...input, discountBp: 500 }).totals.tcvInclVat).toBe(46259128);
  });
  it("Scenario A email prefills DIA 100 with the requested options", () => {
    const { input } = prefillFromExtraction(extractWithRules(email("A")), TODAY);
    expect(input.sites[0].dia).toMatchObject({ sku: "KT-DIA-100", sla: "Premium", ddos: true, backup: true, managedRouter: true });
    expect(input.term).toBe(36);
  });
  it("never creates a customer", () => {
    expect(() => prefillFromExtraction({ ...extractWithRules(email("A")), account: null })).toThrow("No matching CRM account");
  });
});
