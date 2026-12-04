import { describe, expect, it } from "vitest";
import { scenarioA, scenarioB, scenarioC } from "@/lib/scenarios";
import { f, priceOf, run, TODAY } from "./helpers";
import { formatAmount, formatBhd } from "@/lib/engine/money";

const amt = (lines: ReturnType<typeof priceOf>["lines"], sku: string) => lines.filter((l) => l.sku === sku);

describe("Scenario A golden totals", () => {
  const { lines, totals } = priceOf(scenarioA(TODAY));
  it("line amounts", () => {
    expect(amt(lines, "KT-DIA-100")[0].unitFils).toBe(f("855.000"));
    expect(amt(lines, "KT-DIA-SLA-P")[0].amountFils).toBe(f("128.250"));
    expect(amt(lines, "KT-DIA-CPE")[0].amountFils).toBe(f("35.000"));
    expect(amt(lines, "KT-DIA-IP8")[0].amountFils).toBe(f("12.000"));
    expect(amt(lines, "KT-DIA-DDOS")[0].amountFils).toBe(f("110.000"));
    expect(amt(lines, "KT-DIA-BKP")[0].amountFils).toBe(f("45.000"));
  });
  it("totals", () => {
    expect(totals.mrcSubtotal).toBe(f("1,185.250"));
    expect(totals.discount).toBe(f("35.558"));
    expect(totals.netMrc).toBe(f("1,149.692"));
    expect(totals.mrcVat).toBe(f("114.969"));
    expect(totals.mrcInclVat).toBe(f("1,264.661"));
    expect(totals.nrcTotal).toBe(f("40.000"));
    expect(totals.nrcVat).toBe(f("4.000"));
    expect(totals.tcvExVat).toBe(f("41,428.912"));
    expect(totals.tcvVat).toBe(f("4,142.884"));
    expect(totals.tcvInclVat).toBe(f("45,571.796"));
  });
  it("installation waived at 36 months, backup NRC charged", () => {
    const ins = amt(lines, "KT-DIA-INS")[0];
    expect(ins.waived).toBe(true);
    expect(ins.originalAmountFils).toBe(f("250.000"));
    expect(ins.amountFils).toBe(0);
    expect(amt(lines, "KT-DIA-BKP-NRC")[0].amountFils).toBe(f("40.000"));
  });
  it("needs no approvals and can generate", () => {
    const ev = run(scenarioA(TODAY));
    expect(ev.routing.required).toEqual([]);
    expect(ev.preflight.canGenerate).toBe(true);
    expect(ev.preflight.blocking).toBe(0);
  });
  it("formats BHD with 3 decimals", () => {
    expect(formatBhd(totals.netMrc)).toBe("BHD 1,149.692");
    expect(formatBhd(totals.netMrc, "ar")).toBe("1,149.692 د.ب");
  });
});

describe("Scenario B golden totals", () => {
  it("at 8% (approved version)", () => {
    const { lines, totals } = priceOf(scenarioB(800, TODAY));
    const dia50 = amt(lines, "KT-DIA-050");
    expect(dia50).toHaveLength(5);
    expect(dia50[0].unitFils).toBe(f("702.000"));
    expect(dia50.reduce((s, l) => s + l.amountFils, 0)).toBe(f("3,510.000"));
    expect(amt(lines, "KT-OFFNET")[0].amountFils).toBe(f("180.000"));
    expect(amt(lines, "KT-SDW-L")[0].amountFils).toBe(f("261.000"));
    expect(amt(lines, "KT-SDW-SEC-L")[0].amountFils).toBe(f("110.000"));
    expect(amt(lines, "KT-SDW-S").reduce((s, l) => s + l.amountFils, 0)).toBe(f("382.500"));
    expect(amt(lines, "KT-SDW-S")[0].unitFils).toBe(f("76.500"));
    expect(amt(lines, "KT-SDW-SEC-S").reduce((s, l) => s + l.amountFils, 0)).toBe(f("175.000"));
    expect(amt(lines, "KT-SDW-ORC")[0].amountFils).toBe(f("75.000"));
    expect(amt(lines, "KT-SDW-BND")[0].amountFils).toBe(-f("45.045"));
    expect(totals.mrcSubtotal).toBe(f("4,648.455"));
    expect(totals.discountBase).toBe(f("4,468.455"));
    expect(totals.discount).toBe(f("357.476"));
    expect(totals.netMrc).toBe(f("4,290.979"));
    expect(totals.mrcVat).toBe(f("429.098"));
    expect(totals.mrcInclVat).toBe(f("4,720.077"));
    const ins = amt(lines, "KT-DIA-INS");
    expect(ins).toHaveLength(5);
    expect(ins.every((l) => l.waived && l.originalAmountFils === f("250.000"))).toBe(true);
    expect(amt(lines, "KT-OFFNET-NRC")[0].amountFils).toBe(f("400.000"));
    expect(amt(lines, "KT-SDW-ONB").reduce((s, l) => s + l.amountFils, 0)).toBe(f("720.000"));
    expect(totals.nrcTotal).toBe(f("1,120.000"));
    expect(totals.nrcVat).toBe(f("112.000"));
    expect(totals.tcvExVat).toBe(f("155,595.244"));
    expect(totals.tcvVat).toBe(f("15,559.528"));
    expect(totals.tcvInclVat).toBe(f("171,154.772"));
  });
  it("at 10% (first submitted version)", () => {
    const { totals } = priceOf(scenarioB(1000, TODAY));
    expect(totals.discount).toBe(f("446.846"));
    expect(totals.netMrc).toBe(f("4,201.609"));
    expect(totals.mrcVat).toBe(f("420.161"));
    expect(totals.mrcInclVat).toBe(f("4,621.770"));
    expect(totals.tcvExVat).toBe(f("152,377.924"));
    expect(totals.tcvVat).toBe(f("15,237.796"));
    expect(totals.tcvInclVat).toBe(f("167,615.720"));
  });
  it("margin is about 42% at 8%", () => {
    const { internal } = priceOf(scenarioB(800, TODAY));
    expect(internal.marginBp).toBeGreaterThan(4200);
    expect(internal.marginBp).toBeLessThan(4250);
  });
});

describe("Scenario C golden totals", () => {
  const { lines, totals } = priceOf(scenarioC(TODAY));
  it("line amounts", () => {
    const dia = amt(lines, "KT-DIA-200")[0];
    expect(dia.amountFils).toBe(f("1,377.500"));
    expect(dia.type).toBe("Upgrade");
    expect(amt(lines, "KT-DIA-SLA-P")[0].amountFils).toBe(f("206.625"));
    const cpe = amt(lines, "KT-DIA-CPE")[0];
    expect(cpe.amountFils).toBe(f("35.000"));
    expect(cpe.type).toBe("Continue");
    const ch = amt(lines, "KT-SIP-CH")[0];
    expect(ch.qty).toBe(30);
    expect(ch.unitFils).toBe(f("6.175"));
    expect(ch.amountFils).toBe(f("185.250"));
    expect(amt(lines, "KT-SIP-DID100")[0].amountFils).toBe(f("30.000"));
    expect(amt(lines, "KT-DIA-INS")).toHaveLength(0);
  });
  it("totals", () => {
    expect(totals.mrcSubtotal).toBe(f("1,834.375"));
    expect(totals.discount).toBe(f("91.719"));
    expect(totals.netMrc).toBe(f("1,742.656"));
    expect(totals.mrcVat).toBe(f("174.266"));
    expect(totals.mrcInclVat).toBe(f("1,916.922"));
    expect(amt(lines, "KT-SIP-SET")[0].amountFils).toBe(f("150.000"));
    expect(amt(lines, "KT-SIP-PORT")[0].amountFils).toBe(f("80.000"));
    expect(totals.nrcTotal).toBe(f("230.000"));
    expect(totals.nrcVat).toBe(f("23.000"));
    expect(totals.tcvExVat).toBe(f("42,053.744"));
    expect(totals.tcvVat).toBe(f("4,205.384"));
    expect(totals.tcvInclVat).toBe(f("46,259.128"));
    expect(formatAmount(totals.tcvInclVat)).toBe("46,259.128");
  });
  it("needs no approvals and can generate", () => {
    const ev = run(scenarioC(TODAY));
    expect(ev.routing.required).toEqual([]);
    expect(ev.preflight.blocking).toBe(0);
    expect(ev.preflight.canGenerate).toBe(true);
  });
});
