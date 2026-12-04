import type { ApprovalMatrix } from "./engine/reference";
import type { ProposalStatus } from "./engine/status";
import type { ApprovalRecord, DefectClass, Internal, Lang, ProposalInput, Role, Snapshot } from "./engine/types";

export const ROLE_LABEL: Record<Role, string> = {
  "account-manager": "Account Manager",
  "head-enterprise-sales": "Head of Enterprise Sales",
  cco: "Chief Commercial Officer",
  "commercial-finance": "Commercial Finance",
  "service-delivery": "Service Delivery",
  legal: "Legal",
  "sales-operations": "Sales Operations",
};
export const ROLE_INITIALS: Record<Role, string> = {
  "account-manager": "AM",
  "head-enterprise-sales": "HS",
  cco: "CO",
  "commercial-finance": "CF",
  "service-delivery": "SD",
  legal: "LG",
  "sales-operations": "SO",
};
/** Roles allowed to see internal margin figures. */
export const MARGIN_ROLES: Role[] = ["head-enterprise-sales", "cco", "commercial-finance", "sales-operations"];

export interface TimerState {
  startedAt: number;
  activeMs: number;
  pausedMs: number;
  runningSince: number | null;
  pausedSince: number | null;
  stoppedAt: number | null;
}

export interface AuditEvent {
  id: string;
  at: number;
  role: Role | "system";
  action: string;
  details: string;
  version: string | null;
}

export interface DocRecord {
  lang: Lang;
  generatedAt: number;
  fingerprint: string;
  renderMs: number | null;
}

export type VersionStatus = "Submitted" | "Approved" | "ChangesRequested" | "Rejected" | "Generated" | "Sent" | "Superseded";

export interface VersionTimer {
  activeSeconds: number;
  pausedSeconds: number;
  underTarget: boolean;
}

export interface ProposalVersion {
  version: string;
  createdAt: number;
  authorRole: Role;
  status: VersionStatus;
  input: ProposalInput;
  snapshot: Snapshot;
  fingerprint: string;
  internal: Internal;
  preflight: { passing: number; total: number; warnings: number; blocking: number };
  approvals: ApprovalRecord[];
  templateVersion: string;
  clauseLibraryVersion: string;
  priceBookVersion: string;
  timer: VersionTimer | null;
  documents: DocRecord[];
  sent: boolean;
  sentAt: number | null;
}

export interface IntakeRecord {
  engine: "rules" | "llm";
  sample: string | null;
  extractedAt: number;
}

export interface Proposal {
  id: string;
  ref: string;
  accountId: string;
  opportunityId: string;
  origin: "opportunity" | "intake" | "showcase";
  createdAt: number;
  status: ProposalStatus;
  draft: ProposalInput;
  crm: { fingerprint: string; syncedAt: number };
  matrix: ApprovalMatrix;
  versions: ProposalVersion[];
  timer: TimerState;
  events: AuditEvent[];
  firstPreflight: { at: number; blockedClasses: DefectClass[] } | null;
  sentAt: number | null;
  acceptedAt: string | null;
  signatory: string | null;
  lostReason: string | null;
  intake: IntakeRecord | null;
  /** Set on proposals created by a Scope page "Show me" link. Excluded from analytics. */
  showcaseKey?: string;
}

export const LOST_REASONS = ["Price", "Chose another operator", "Project cancelled", "Budget not approved", "No decision", "Coverage or lead time"] as const;
