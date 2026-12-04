// Builds the sealed snapshots of the three scenarios (as the app would) and writes them as JSON.
// Usage: npx tsx scripts/make-snapshots.ts <outDir>
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { DEFAULT_MATRIX } from "../src/lib/data";
import { scenarioA, scenarioB, scenarioC } from "../src/lib/scenarios";
import { actOnApproval, createProposal, generate, revise, submitForApproval, updateDraft } from "../src/lib/workflow";

const out = process.argv[2] ?? "snapshots";
mkdirSync(out, { recursive: true });
const now = Date.now();
const env = (s: number, role: Parameters<typeof generate>[1]["role"] = "account-manager") => ({ now: now + s * 1000, role });

const a = generate(createProposal({ id: "A", seq: 141, input: scenarioA(), origin: "opportunity", matrix: DEFAULT_MATRIX, env: env(0) }), env(60));
let b = createProposal({ id: "B", seq: 142, input: scenarioB(1000), origin: "intake", matrix: DEFAULT_MATRIX, env: env(0) });
b = submitForApproval(b, env(10));
b = actOnApproval(b, "service-delivery", "approve", "Feasible via partner last mile, 45 working days.", env(20, "service-delivery"));
b = actOnApproval(b, "head-enterprise-sales", "changes", "Approve up to 8% given the 36-month term.", env(30, "head-enterprise-sales"));
b = revise(b, env(40));
b = updateDraft(b, { ...b.draft, discountBp: 800 }, env(45));
b = submitForApproval(b, env(50));
b = actOnApproval(b, "head-enterprise-sales", "approve", "", env(60, "head-enterprise-sales"));
b = actOnApproval(b, "commercial-finance", "approve", "", env(70, "commercial-finance"));
b = generate(b, env(80));
const c = generate(createProposal({ id: "C", seq: 143, input: scenarioC(), origin: "opportunity", matrix: DEFAULT_MATRIX, env: env(0) }), env(60));
for (const [k, p] of [["A", a], ["B", b], ["C", c]] as const) {
  const v = p.versions[p.versions.length - 1];
  writeFileSync(path.join(out, `${k}.json`), JSON.stringify({ snapshot: v.snapshot, fingerprint: v.fingerprint }));
  console.log(k, v.version, v.fingerprint.slice(0, 16), v.snapshot.totals.tcvInclVat);
}
