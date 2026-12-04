export const STATUSES = ["Draft", "AwaitingApproval", "ChangesRequested", "Approved", "Generated", "Sent", "Accepted", "Lost", "Expired"] as const;
export type ProposalStatus = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<ProposalStatus, string> = {
  Draft: "Draft",
  AwaitingApproval: "Awaiting approval",
  ChangesRequested: "Changes requested",
  Approved: "Approved",
  Generated: "Generated",
  Sent: "Sent",
  Accepted: "Accepted",
  Lost: "Lost",
  Expired: "Expired",
};

/** Allowed transitions. Anything else is rejected by assertTransition. */
export const TRANSITIONS: Record<ProposalStatus, ProposalStatus[]> = {
  Draft: ["AwaitingApproval", "Generated"],
  AwaitingApproval: ["Approved", "ChangesRequested"],
  ChangesRequested: ["Draft"],
  Approved: ["Generated", "Draft"],
  Generated: ["Sent", "Draft"],
  Sent: ["Accepted", "Lost", "Expired", "Draft"],
  Expired: ["Draft", "Lost"],
  Accepted: [],
  Lost: [],
};

export function canTransition(from: ProposalStatus, to: ProposalStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export class IllegalTransitionError extends Error {
  constructor(from: ProposalStatus, to: ProposalStatus) {
    super(`Illegal status transition from ${from} to ${to}`);
  }
}

export function assertTransition(from: ProposalStatus, to: ProposalStatus): ProposalStatus {
  if (!canTransition(from, to)) throw new IllegalTransitionError(from, to);
  return to;
}

/** Sent proposals expire automatically when the validity date passes without acceptance. */
export function shouldExpire(status: ProposalStatus, validUntil: string | null, today: string): boolean {
  return status === "Sent" && validUntil !== null && validUntil < today;
}

/** Statuses in which the configuration can be edited without creating a new version first. */
export function isEditable(status: ProposalStatus): boolean {
  return status === "Draft";
}

export type PipelineBucket = "Draft" | "Awaiting approval" | "Ready" | "Sent" | "Accepted";
export function pipelineBucket(status: ProposalStatus): PipelineBucket | null {
  switch (status) {
    case "Draft":
    case "ChangesRequested":
      return "Draft";
    case "AwaitingApproval":
      return "Awaiting approval";
    case "Approved":
    case "Generated":
      return "Ready";
    case "Sent":
      return "Sent";
    case "Accepted":
      return "Accepted";
    default:
      return null;
  }
}
