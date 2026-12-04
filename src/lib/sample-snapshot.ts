import { DEFAULT_MATRIX } from "./data";
import { fingerprint } from "./engine/fingerprint";
import type { Snapshot } from "./engine/types";
import { scenarioA } from "./scenarios";
import { todayIso } from "./dates";
import { createProposal, generate } from "./workflow";

/** A template preview snapshot built from the Scenario A configuration, for the admin and template screens. */
export function sampleSnapshot(): { snapshot: Snapshot; fingerprint: string } {
  const now = Date.parse(`${todayIso()}T08:00:00Z`);
  const p = generate(createProposal({ id: "preview", seq: 1, input: scenarioA(todayIso()), origin: "showcase", matrix: DEFAULT_MATRIX, env: { now, role: "sales-operations" } }), { now, role: "sales-operations" });
  const v = p.versions[0];
  const snapshot = { ...v.snapshot, ref: "KT-PRO-SAMPLE" };
  return { snapshot, fingerprint: fingerprint(snapshot) };
}
