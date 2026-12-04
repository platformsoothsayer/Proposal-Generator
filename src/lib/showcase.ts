import { DEFAULT_MATRIX } from "./data";
import { todayIso } from "./dates";
import type { ApprovalMatrix } from "./engine/reference";
import type { Role } from "./engine/types";
import type { Proposal } from "./model";
import { scenarioA, scenarioB } from "./scenarios";
import * as wf from "./workflow";

/**
 * Builds the example proposals that the Scope page "Show me" links open.
 * They are real proposals built by the same workflow functions, labelled as Scope examples
 * and excluded from analytics.
 */
export function buildShowcase(key: string, id: string, seq: number, matrix: ApprovalMatrix = DEFAULT_MATRIX): Proposal {
  const p = build(key, id, seq, matrix);
  // Examples are not timed: the stopwatch is stopped so they never report artificial times.
  return { ...p, timer: { ...p.timer, runningSince: null, pausedSince: null, stoppedAt: p.timer.stoppedAt ?? Date.now() } };
}

function build(key: string, id: string, seq: number, matrix: ApprovalMatrix): Proposal {
  const t0 = Date.now() - 60 * 60 * 1000;
  const env = (min: number, role: Role = "account-manager"): wf.Env => ({ now: t0 + min * 60000, role });
  const today = todayIso();
  if (key === "A-draft") {
    return wf.createProposal({ id, seq, input: scenarioA(today), origin: "showcase", matrix, env: env(0) });
  }
  if (key === "A-generated") {
    let p = wf.createProposal({ id, seq, input: scenarioA(today), origin: "showcase", matrix, env: env(0) });
    p = wf.generate(p, env(1));
    return p;
  }
  // B-approved: the full Scenario B path, v1.0 at 10% with a change request, v1.1 at 8%, approved and generated.
  let p = wf.createProposal({ id, seq, input: scenarioB(1000, today), origin: "showcase", matrix: DEFAULT_MATRIX, env: env(0) });
  p = wf.submitForApproval(p, env(2));
  p = wf.actOnApproval(p, "service-delivery", "approve", "Feasible via partner last mile, 45 working days.", env(20, "service-delivery"));
  p = wf.actOnApproval(p, "head-enterprise-sales", "changes", "Approve up to 8% given the 36-month term.", env(35, "head-enterprise-sales"));
  p = wf.revise(p, env(36));
  p = wf.updateDraft(p, { ...p.draft, discountBp: 800 }, env(37), { field: "Discount", from: "10%", to: "8%" });
  p = wf.submitForApproval(p, env(38));
  p = wf.actOnApproval(p, "head-enterprise-sales", "approve", "", env(45, "head-enterprise-sales"));
  p = wf.actOnApproval(p, "commercial-finance", "approve", "Margin about 42%, within policy.", env(55, "commercial-finance"));
  p = wf.generate(p, env(57));
  return p;
}
