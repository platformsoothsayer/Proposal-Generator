import { formatAmount, formatBp } from "./engine/money";
import type { Snapshot } from "./engine/types";
import { CATALOG } from "./data";

export interface DiffRow {
  group: "Commercial" | "Totals" | "Lines" | "Sites" | "Content" | "Customer";
  field: string;
  from: string;
  to: string;
  deltaFils: number | null;
}

const money = (n: number) => `BHD ${formatAmount(n)}`;

/** Field-level differences between two version snapshots, with money deltas. */
export function diffSnapshots(a: Snapshot, b: Snapshot): DiffRow[] {
  const rows: DiffRow[] = [];
  const push = (group: DiffRow["group"], field: string, from: string, to: string, deltaFils: number | null = null) => {
    if (from !== to) rows.push({ group, field, from, to, deltaFils });
  };
  push("Commercial", "Term", `${a.term} months`, `${b.term} months`);
  push("Commercial", "Discount", formatBp(a.discountBp), formatBp(b.discountBp));
  const t: [keyof Snapshot["totals"], string][] = [
    ["mrcSubtotal", "MRC subtotal"],
    ["discount", "Commercial discount"],
    ["netMrc", "Net MRC excl. VAT"],
    ["mrcVat", "Monthly VAT"],
    ["mrcInclVat", "MRC incl. VAT"],
    ["nrcTotal", "One-time charges"],
    ["tcvExVat", "TCV excl. VAT"],
    ["tcvVat", "TCV VAT"],
    ["tcvInclVat", "TCV incl. VAT"],
  ];
  for (const [k, label] of t) {
    const x = a.totals[k] as number;
    const y = b.totals[k] as number;
    push("Totals", label, money(x), money(y), y - x);
  }
  const keys = new Set([...a.lines.map((l) => l.key), ...b.lines.map((l) => l.key)]);
  for (const key of keys) {
    const la = a.lines.find((l) => l.key === key);
    const lb = b.lines.find((l) => l.key === key);
    const site = (s: Snapshot, id: string | null) => (id ? s.sites.find((x) => x.id === id)?.name ?? id : "All sites");
    const name = `${(lb ?? la)!.sku} ${CATALOG.items[(lb ?? la)!.sku]?.short ?? ""} (${site(lb ? b : a, (lb ?? la)!.siteId)})`;
    const fmt = (l?: Snapshot["lines"][number]) => (l ? `${l.qty} x ${formatAmount(l.unitFils)} = ${formatAmount(l.amountFils)}${l.waived ? " waived" : ""}` : "Not present");
    push("Lines", name, fmt(la), fmt(lb), (lb?.amountFils ?? 0) - (la?.amountFils ?? 0));
  }
  push("Sites", "Sites", a.sites.map((s) => s.name).join(", "), b.sites.map((s) => s.name).join(", "));
  push("Customer", "Decision maker", a.contacts.decisionMaker.name, b.contacts.decisionMaker.name);
  push("Customer", "Billing contact", a.contacts.billing.name, b.contacts.billing.name);
  push("Content", "Cover letter variant", a.content.letterVariant, b.content.letterVariant);
  push("Content", "Summary variant", a.content.summaryVariant, b.content.summaryVariant);
  push("Content", "Customer note", a.content.note || "None", b.content.note || "None");
  push("Content", "Languages", a.content.languages.join(", "), b.content.languages.join(", "));
  push("Content", "Issue date", a.issueDate, b.issueDate);
  return rows;
}
