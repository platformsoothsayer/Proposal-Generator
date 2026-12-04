import { CATALOG, currentVersions } from "./data";
import { account as getAccount, contactsOf, crmFieldsFingerprint, installedBaseOf, opportunity as getOpportunity } from "./crm/data";
import { addDays, isoDate } from "./dates";
import { allApproved, APPROVER_LABEL, buildApprovalRecords } from "./engine/approvals";
import { formatAmount, formatBp } from "./engine/money";
import { assertTransition, shouldExpire, type ProposalStatus } from "./engine/status";
import { buildSnapshot, snapshotFingerprint } from "./engine/snapshot";
import { nextVersion } from "./engine/versioning";
import type { ApprovalMatrix } from "./engine/reference";
import type { ApproverRole, Lang, ProposalInput, Role } from "./engine/types";
import { evaluateInput } from "./proposal-eval";
import { ROLE_LABEL, type AuditEvent, type Proposal, type ProposalVersion, type TimerState } from "./model";

export interface Env {
  now: number;
  role: Role;
}

export const TARGET_SECONDS = 120;

export function refFor(seq: number, year: number): string {
  return `KT-PRO-${year}-${String(seq).padStart(5, "0")}`;
}

function event(p: Proposal, env: Env, action: string, details: string, version: string | null = null): AuditEvent {
  return { id: `${p.id}-e${p.events.length + 1}`, at: env.now, role: env.role, action, details, version };
}
function withEvents(p: Proposal, env: Env, ...evs: [string, string, (string | null)?][]): Proposal {
  let out = p;
  for (const [a, d, v] of evs) out = { ...out, events: [...out.events, event(out, env, a, d, v ?? null)] };
  return out;
}
function setStatus(p: Proposal, to: ProposalStatus): Proposal {
  assertTransition(p.status, to);
  return { ...p, status: to };
}

/* --------------------------------- Timer --------------------------------- */

export function newTimer(now: number): TimerState {
  return { startedAt: now, activeMs: 0, pausedMs: 0, runningSince: now, pausedSince: null, stoppedAt: null };
}
export function pauseTimer(t: TimerState, now: number): TimerState {
  if (t.stoppedAt || t.runningSince === null) return t;
  return { ...t, activeMs: t.activeMs + (now - t.runningSince), runningSince: null, pausedSince: now };
}
export function resumeTimer(t: TimerState, now: number): TimerState {
  if (t.stoppedAt) return newTimer(now);
  if (t.pausedSince === null) return t.runningSince === null ? { ...t, runningSince: now } : t;
  return { ...t, pausedMs: t.pausedMs + (now - t.pausedSince), pausedSince: null, runningSince: now };
}
export function stopTimer(t: TimerState, now: number): TimerState {
  if (t.stoppedAt) return t;
  const active = t.activeMs + (t.runningSince !== null ? now - t.runningSince : 0);
  const paused = t.pausedMs + (t.pausedSince !== null ? now - t.pausedSince : 0);
  return { ...t, activeMs: active, pausedMs: paused, runningSince: null, pausedSince: null, stoppedAt: now };
}
export function activeMs(t: TimerState, now: number): number {
  return t.activeMs + (t.runningSince !== null && !t.stoppedAt ? now - t.runningSince : 0);
}
export function pausedMs(t: TimerState, now: number): number {
  return t.pausedMs + (t.pausedSince !== null && !t.stoppedAt ? now - t.pausedSince : 0);
}

/* -------------------------------- Create -------------------------------- */

export function createProposal(args: { id: string; seq: number; input: ProposalInput; origin: Proposal["origin"]; matrix: ApprovalMatrix; env: Env; intake?: Proposal["intake"] }): Proposal {
  const { env, input } = args;
  const acc = getAccount(input.accountId)!;
  const opp = getOpportunity(input.opportunityId)!;
  const year = new Date(env.now).getUTCFullYear();
  const p: Proposal = {
    id: args.id,
    ref: refFor(args.seq, year),
    accountId: acc.id,
    opportunityId: opp.id,
    origin: args.origin,
    createdAt: env.now,
    status: "Draft",
    draft: input,
    crm: { fingerprint: crmFieldsFingerprint(acc), syncedAt: env.now },
    matrix: args.matrix,
    versions: [],
    timer: newTimer(env.now),
    events: [],
    firstPreflight: null,
    sentAt: null,
    acceptedAt: null,
    signatory: null,
    lostReason: null,
    intake: args.intake ?? null,
  };
  return withEvents(
    p,
    env,
    ["Created", `Proposal created from ${args.origin === "intake" ? "assisted intake" : args.origin === "showcase" ? "a Scope page example" : "CRM opportunity"} ${opp.id} "${opp.name}". Approval matrix ${args.matrix.version}.`],
    ["CRM sync", `Account ${acc.legalName}, CR ${acc.cr}, ${contactsOf(acc.id).length} contacts, ${installedBaseOf(acc.id, isoDate(new Date(env.now))).length} installed services pulled from the CRM.`],
    ["Stopwatch started", "Active time is measured until the first PDF is ready. Approval waiting time is excluded."],
  );
}

/* ------------------------------ Draft edits ------------------------------ */

export function updateDraft(p: Proposal, input: ProposalInput, env: Env, change?: { field: string; from: string; to: string }): Proposal {
  if (p.status !== "Draft") throw new Error("Only drafts can be edited. Create a new version first.");
  const out = { ...p, draft: input };
  return change ? withEvents(out, env, ["Field changed", `${change.field}: ${change.from} to ${change.to}`]) : out;
}

export function refreshCrm(p: Proposal, env: Env): Proposal {
  const acc = getAccount(p.accountId)!;
  return withEvents({ ...p, crm: { fingerprint: crmFieldsFingerprint(acc), syncedAt: env.now } }, env, ["CRM sync", "Account, contacts and installed base re-pulled from the CRM. Legal fields re-fingerprinted."]);
}

export function recordFirstPreflight(p: Proposal, env: Env): Proposal {
  if (p.firstPreflight) return p;
  const ev = evaluateInput(p.draft, { matrix: p.matrix, crmFingerprint: p.crm.fingerprint, today: isoDate(new Date(env.now)) });
  const blocked = [...new Set(ev.preflight.checks.filter((c) => c.status === "block" && !c.resolvedByApproval).map((c) => c.defectClass))];
  const fired = ev.rules.filter((r) => r.status !== "pass");
  let out: Proposal = { ...p, firstPreflight: { at: env.now, blockedClasses: blocked } };
  out = withEvents(out, env, ["Preflight run", `${ev.preflight.passing} of ${ev.preflight.total} checks passing${blocked.length ? `. Blocks in ${blocked.join(", ")}` : ""}.`]);
  for (const r of fired) out = withEvents(out, env, ["Rule triggered", `${r.ruleId} (${r.status === "block" ? "Block" : "Warn"}, ${r.defectClass}): ${r.findings[0]?.message ?? ""}`]);
  return out;
}

/* --------------------------------- Seal --------------------------------- */

function seal(p: Proposal, env: Env): { proposal: Proposal; version: ProposalVersion } {
  const today = isoDate(new Date(env.now));
  const label = nextVersion(p.versions.map((v) => ({ version: v.version, sent: v.sent })));
  const ev = evaluateInput(p.draft, { matrix: p.matrix, crmFingerprint: p.crm.fingerprint, today });
  if (ev.routing.nonStandard) throw new Error("Non-standard deal. Route to Bid Desk.");
  const hardBlocks = ev.preflight.checks.filter((c) => c.status === "block" && !c.resolvedByApproval);
  if (hardBlocks.length) throw new Error(`Preflight blocks: ${hardBlocks.map((c) => c.title).join(", ")}`);
  const prev = p.versions[p.versions.length - 1] ?? null;
  const nowIso = new Date(env.now).toISOString();
  const approvals = buildApprovalRecords(ev.routing.required, prev?.approvals ?? null, prev?.version ?? null, nowIso);
  const acc = getAccount(p.accountId)!;
  const issueDate = today;
  const snapshot = buildSnapshot({
    ref: p.ref,
    version: label,
    issueDate,
    validUntil: addDays(issueDate, 30),
    input: p.draft,
    priced: ev.priced,
    account: acc,
    contacts: contactsOf(acc.id),
    opportunity: getOpportunity(p.opportunityId)!,
    installed: installedBaseOf(acc.id, today),
    byoNoSla: ev.rules.some((r) => r.ruleId === "R07" && r.status === "warn"),
    versions: currentVersions(),
  });
  const v: ProposalVersion = {
    version: label,
    createdAt: env.now,
    authorRole: env.role,
    status: "Submitted",
    input: p.draft,
    snapshot,
    fingerprint: snapshotFingerprint(snapshot),
    internal: ev.priced.internal,
    preflight: { passing: ev.preflight.passing, total: ev.preflight.total, warnings: ev.preflight.warnings, blocking: ev.preflight.blocking },
    approvals,
    templateVersion: snapshot.versions.template,
    clauseLibraryVersion: snapshot.versions.clauseLibrary,
    priceBookVersion: snapshot.versions.priceBook,
    timer: null,
    documents: [],
    sent: false,
    sentAt: null,
  };
  const versions = p.versions.map((x) => (x.sent || x.status === "Superseded" ? x : { ...x, status: "Superseded" as const }));
  return { proposal: { ...p, versions: [...versions, v] }, version: v };
}

function replaceLatest(p: Proposal, fn: (v: ProposalVersion) => ProposalVersion): Proposal {
  const vs = [...p.versions];
  vs[vs.length - 1] = fn(vs[vs.length - 1]);
  return { ...p, versions: vs };
}

export function submitForApproval(p: Proposal, env: Env): Proposal {
  const { proposal, version } = seal(p, env);
  let out = proposal;
  const pending = version.approvals.filter((a) => a.status === "Pending");
  const carried = version.approvals.filter((a) => a.status === "CarriedForward");
  out = withEvents(out, env, ["Submitted", `v${version.version} submitted. Required: ${version.approvals.map((a) => `${APPROVER_LABEL[a.role]} (${a.reasons.map((r) => r.text).join(" ")})`).join(", ")}.`, version.version]);
  for (const c of carried) out = withEvents(out, env, ["Approval carried forward", `${APPROVER_LABEL[c.role]}: Carried forward, inputs unchanged (from v${c.carriedFromVersion}).`, version.version]);
  if (pending.length === 0) {
    out = setStatus(out, "AwaitingApproval");
    out = setStatus(out, "Approved");
    return replaceLatest(out, (v) => ({ ...v, status: "Approved" }));
  }
  out = setStatus(out, "AwaitingApproval");
  out = { ...out, timer: pauseTimer(out.timer, env.now) };
  return withEvents(out, env, ["Stopwatch paused", "Paused while the proposal awaits approval.", version.version]);
}

/* ------------------------------- Approvals ------------------------------- */

export function actOnApproval(p: Proposal, approver: ApproverRole, action: "approve" | "changes" | "reject", comment: string, env: Env): Proposal {
  if (p.status !== "AwaitingApproval") throw new Error("Proposal is not awaiting approval.");
  if ((action === "changes" || action === "reject") && !comment.trim()) throw new Error("A comment is required.");
  const latest = p.versions[p.versions.length - 1];
  const idx = latest.approvals.findIndex((a) => a.status === "Pending");
  if (idx < 0 || latest.approvals[idx].role !== approver) throw new Error("This approval is not the current step.");
  const nowIso = new Date(env.now).toISOString();
  const status = action === "approve" ? "Approved" : action === "changes" ? "ChangesRequested" : "Rejected";
  const approvals = latest.approvals.map((a, i) => (i === idx ? { ...a, status, actedAt: nowIso, comment: comment.trim() || null } : a)) as typeof latest.approvals;
  let out = replaceLatest(p, (v) => ({ ...v, approvals }));
  const label = action === "approve" ? "Approved" : action === "changes" ? "Changes requested" : "Rejected";
  out = withEvents(out, env, [`Approval: ${label}`, `${ROLE_LABEL[approver]}${comment.trim() ? `: "${comment.trim()}"` : "."}`, latest.version]);
  if (action === "approve") {
    if (allApproved(approvals)) {
      out = setStatus(out, "Approved");
      out = replaceLatest(out, (v) => ({ ...v, status: "Approved" }));
      out = { ...out, timer: resumeTimer(out.timer, env.now) };
      out = withEvents(out, env, ["All approvals granted", `v${latest.version} is ready to generate.`, latest.version], ["Stopwatch resumed", "Approval wait ended.", latest.version]);
    }
    return out;
  }
  out = setStatus(out, "ChangesRequested");
  out = replaceLatest(out, (v) => ({ ...v, status: action === "changes" ? "ChangesRequested" : "Rejected" }));
  out = { ...out, timer: resumeTimer(out.timer, env.now) };
  return withEvents(out, env, ["Stopwatch resumed", "Approval wait ended. The account manager can revise.", latest.version]);
}

/** Opens a new working draft from the latest version. The next seal creates v1.x, or v(n+1).0 after sending. */
export function revise(p: Proposal, env: Env): Proposal {
  const latest = p.versions[p.versions.length - 1];
  if (!latest) return p;
  let out = setStatus(p, "Draft");
  out = { ...out, draft: latest.input, timer: resumeTimer(out.timer, env.now) };
  const next = nextVersion(out.versions.map((v) => ({ version: v.version, sent: v.sent })));
  return withEvents(out, env, ["Revision started", `Editing from v${latest.version}. Changes will be sealed as v${next}.`, latest.version]);
}

/* ------------------------------- Generate ------------------------------- */

/** Seals (if needed) and marks the version generated. PDFs are then rendered from the immutable snapshot. */
export function generate(p: Proposal, env: Env): Proposal {
  let out = p;
  if (p.status === "Draft") {
    const sealed = seal(p, env);
    if (sealed.version.approvals.length > 0) throw new Error("This configuration needs approval. Submit it for approval first.");
    out = sealed.proposal;
  } else if (p.status !== "Approved" && p.status !== "Generated") {
    throw new Error(`Cannot generate from status ${p.status}.`);
  }
  if (out.status !== "Generated") out = setStatus(out, "Generated");
  const latest = out.versions[out.versions.length - 1];
  out = replaceLatest(out, (v) => ({ ...v, status: v.sent ? v.status : "Generated" }));
  return withEvents(out, env, ["Version sealed", `v${latest.version} sealed with fingerprint ${latest.fingerprint.slice(0, 16)}. Template ${latest.templateVersion}, clause library ${latest.clauseLibraryVersion}, price book ${latest.priceBookVersion}.`, latest.version]);
}

export function documentReady(p: Proposal, lang: Lang, renderMs: number | null, env: Env): Proposal {
  const latest = p.versions[p.versions.length - 1];
  let out = replaceLatest(p, (v) => ({ ...v, documents: [...v.documents, { lang, generatedAt: env.now, fingerprint: v.fingerprint, renderMs }] }));
  out = withEvents(out, env, ["Generated", `PDF ${lang === "ar" ? "Arabic" : "English"} rendered, fingerprint ${latest.fingerprint.slice(0, 16)}${renderMs ? `, ${(renderMs / 1000).toFixed(1)} s` : ""}.`, latest.version]);
  if (!out.timer.stoppedAt && latest.timer === null) {
    const timer = stopTimer(out.timer, env.now);
    const activeSeconds = Math.round(timer.activeMs / 1000);
    const pausedSeconds = Math.round(timer.pausedMs / 1000);
    out = { ...out, timer };
    out = replaceLatest(out, (v) => ({ ...v, timer: { activeSeconds, pausedSeconds, underTarget: activeSeconds <= TARGET_SECONDS } }));
    out = withEvents(out, env, ["Stopwatch stopped", `First PDF ready. Active time ${formatDuration(activeSeconds)}, approval wait ${formatDuration(pausedSeconds)}.`, latest.version]);
  }
  return out;
}

/* ---------------------------- Send and close ---------------------------- */

export function markSent(p: Proposal, env: Env): Proposal {
  let out = setStatus(p, "Sent");
  const latest = out.versions[out.versions.length - 1];
  out = replaceLatest(out, (v) => ({ ...v, sent: true, sentAt: env.now, status: "Sent" }));
  out = { ...out, sentAt: out.sentAt ?? env.now };
  return withEvents(out, env, ["Sent", `v${latest.version} marked as sent to the customer. The version is now read-only.`, latest.version]);
}

export function recordAcceptance(p: Proposal, date: string, signatory: string, env: Env): Proposal {
  if (!signatory.trim()) throw new Error("Signatory name is required.");
  const out = setStatus(p, "Accepted");
  const latest = out.versions[out.versions.length - 1];
  return withEvents({ ...out, acceptedAt: date, signatory: signatory.trim() }, env, ["Accepted", `Customer accepted v${latest.version} on ${date}. Signatory: ${signatory.trim()}.`, latest.version]);
}

export function markLost(p: Proposal, reason: string, env: Env): Proposal {
  const out = setStatus(p, "Lost");
  return withEvents({ ...out, lostReason: reason }, env, ["Lost", `Reason: ${reason}.`, out.versions[out.versions.length - 1]?.version ?? null]);
}

export function expireIfDue(p: Proposal, env: Env): Proposal {
  const latest = p.versions[p.versions.length - 1];
  if (!latest || !shouldExpire(p.status, latest.snapshot.validUntil, isoDate(new Date(env.now)))) return p;
  return withEvents(setStatus(p, "Expired"), { ...env, role: env.role }, ["Expired", `Validity date ${latest.snapshot.validUntil} passed without acceptance.`, latest.version]);
}

/* -------------------------------- Helpers -------------------------------- */

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m === 0) return `${s} s`;
  return `${m} min ${String(s).padStart(2, "0")} s`;
}

export function clock(ms: number): string {
  const total = Math.floor(ms / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function describeLine(sku: string): string {
  return CATALOG.items[sku]?.name ?? sku;
}

export function summaryLine(p: Proposal): string {
  const latest = p.versions[p.versions.length - 1];
  const t = latest?.snapshot.totals;
  return t ? `Net MRC BHD ${formatAmount(t.netMrc)}, discount ${formatBp(t.discountBp)}` : "Draft";
}
