"use client";
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import readinessJson from "../../data/readiness.json";
import { DEFAULT_MATRIX } from "./data";
import type { ApprovalMatrix } from "./engine/reference";
import type { ApproverRole, Lang, ProposalInput, Role } from "./engine/types";
import { FIRST_LIVE_SEQ } from "./history";
import type { AuditEvent, Proposal } from "./model";
import * as wf from "./workflow";

export interface Department {
  id: string;
  name: string;
  who: string;
  owns: string;
  signoffRole: Role;
  checklist: string[];
}
export const DEPARTMENTS = readinessJson.departments as Department[];

export type ReadinessStatus = "Not started" | "In UAT" | "Signed off";
export interface ReadinessEntry {
  status: ReadinessStatus;
  checked: boolean[];
  signedOffAt: number | null;
  signedOffRole: Role | null;
}

export interface MatrixChange {
  at: number;
  role: Role;
  field: string;
  from: string;
  to: string;
  version: string;
}

interface Data {
  role: Role;
  proposals: Proposal[];
  nextSeq: number;
  activeProposalId: string | null;
  matrix: ApprovalMatrix;
  matrixLog: MatrixChange[];
  readiness: Record<string, ReadinessEntry>;
  globalEvents: AuditEvent[];
  includeSample: boolean;
}

interface Actions {
  setRole(role: Role): void;
  startProposal(input: ProposalInput, origin: Proposal["origin"], intake?: Proposal["intake"]): string;
  insertShowcase(key: string, build: (id: string, seq: number) => Proposal): string;
  updateDraft(id: string, input: ProposalInput, change?: { field: string; from: string; to: string }): void;
  refreshCrm(id: string): void;
  recordFirstPreflight(id: string): void;
  submit(id: string): void;
  act(id: string, approver: ApproverRole, action: "approve" | "changes" | "reject", comment: string): void;
  revise(id: string): void;
  generate(id: string): void;
  documentReady(id: string, lang: Lang, renderMs: number | null): void;
  markSent(id: string): void;
  recordAcceptance(id: string, date: string, signatory: string): void;
  markLost(id: string, reason: string): void;
  expireSweep(): void;
  setActive(id: string | null): void;
  updateMatrix(next: ApprovalMatrix, changes: { field: string; from: string; to: string }[]): void;
  toggleCheck(deptId: string, index: number): void;
  setReadiness(deptId: string, status: ReadinessStatus): void;
  setIncludeSample(v: boolean): void;
  resetDemo(): void;
}

export type StudioState = Data & Actions;

function initialReadiness(): Record<string, ReadinessEntry> {
  return Object.fromEntries(DEPARTMENTS.map((d) => [d.id, { status: "Not started" as ReadinessStatus, checked: d.checklist.map(() => false), signedOffAt: null, signedOffRole: null }]));
}

export function initialData(): Data {
  return {
    role: "account-manager",
    proposals: [],
    nextSeq: FIRST_LIVE_SEQ,
    activeProposalId: null,
    matrix: DEFAULT_MATRIX,
    matrixLog: [],
    readiness: initialReadiness(),
    globalEvents: [],
    includeSample: true,
  };
}

function bumpVersion(v: string): string {
  const m = /^(.*?)(\d+)$/.exec(v);
  return m ? `${m[1]}${Number(m[2]) + 1}` : `${v}.1`;
}

export const useStudio = create<StudioState>()(
  persist(
    (set, get) => {
      const env = (): wf.Env => ({ now: Date.now(), role: get().role });
      const mutate = (id: string, fn: (p: Proposal) => Proposal) =>
        set((s) => ({ proposals: s.proposals.map((p) => (p.id === id ? fn(p) : p)) }));
      const globalEvent = (action: string, details: string): AuditEvent => ({ id: `g${get().globalEvents.length + 1}`, at: Date.now(), role: get().role, action, details, version: null });

      return {
        ...initialData(),
        setRole: (role) => set({ role }),
        startProposal: (input, origin, intake) => {
          const s = get();
          const id = `P${s.nextSeq}`;
          const p = wf.createProposal({ id, seq: s.nextSeq, input, origin, matrix: s.matrix, env: env(), intake });
          set({ proposals: [p, ...s.proposals], nextSeq: s.nextSeq + 1, activeProposalId: id });
          return id;
        },
        insertShowcase: (key, build) => {
          const s = get();
          const existing = s.proposals.find((p) => p.showcaseKey === key);
          if (existing) return existing.id;
          const id = `P${s.nextSeq}`;
          const p = { ...build(id, s.nextSeq), showcaseKey: key };
          set({ proposals: [p, ...s.proposals], nextSeq: s.nextSeq + 1 });
          return id;
        },
        updateDraft: (id, input, change) => mutate(id, (p) => wf.updateDraft(p, input, env(), change)),
        refreshCrm: (id) => mutate(id, (p) => wf.refreshCrm(p, env())),
        recordFirstPreflight: (id) => mutate(id, (p) => wf.recordFirstPreflight(p, env())),
        submit: (id) => {
          mutate(id, (p) => wf.submitForApproval(p, env()));
          set({ activeProposalId: id });
        },
        act: (id, approver, action, comment) => mutate(id, (p) => wf.actOnApproval(p, approver, action, comment, env())),
        revise: (id) => {
          mutate(id, (p) => wf.revise(p, env()));
          set({ activeProposalId: id });
        },
        generate: (id) => mutate(id, (p) => wf.generate(p, env())),
        documentReady: (id, lang, ms) => mutate(id, (p) => wf.documentReady(p, lang, ms, env())),
        markSent: (id) => mutate(id, (p) => wf.markSent(p, env())),
        recordAcceptance: (id, date, signatory) => mutate(id, (p) => wf.recordAcceptance(p, date, signatory, env())),
        markLost: (id, reason) => mutate(id, (p) => wf.markLost(p, reason, env())),
        expireSweep: () => set((s) => ({ proposals: s.proposals.map((p) => wf.expireIfDue(p, { now: Date.now(), role: s.role })) })),
        setActive: (id) => set({ activeProposalId: id }),
        updateMatrix: (next, changes) => {
          if (changes.length === 0) return;
          const s = get();
          const version = bumpVersion(s.matrix.version);
          const now = Date.now();
          const matrix = { ...next, version };
          set({
            matrix,
            matrixLog: [...changes.map((c) => ({ ...c, at: now, role: s.role, version })), ...s.matrixLog],
            globalEvents: [...s.globalEvents, globalEvent("Admin change", `Approval matrix ${s.matrix.version} to ${version}: ${changes.map((c) => `${c.field} ${c.from} to ${c.to}`).join(", ")}. Applies to new drafts.`)],
          });
        },
        toggleCheck: (deptId, index) =>
          set((s) => {
            const e = s.readiness[deptId];
            const checked = e.checked.map((c, i) => (i === index ? !c : c));
            const status: ReadinessStatus = e.status === "Signed off" ? "Signed off" : checked.some(Boolean) ? "In UAT" : e.status;
            return { readiness: { ...s.readiness, [deptId]: { ...e, checked, status } } };
          }),
        setReadiness: (deptId, status) =>
          set((s) => {
            const e = s.readiness[deptId];
            const dept = DEPARTMENTS.find((d) => d.id === deptId)!;
            const readiness = { ...s.readiness, [deptId]: { ...e, status, signedOffAt: status === "Signed off" ? Date.now() : null, signedOffRole: status === "Signed off" ? s.role : null } };
            const events = [...s.globalEvents, globalEvent(status === "Signed off" ? "Department signed off" : "Readiness updated", `${dept.name}: ${status}.`)];
            const all = Object.values(readiness).every((r) => r.status === "Signed off");
            const was = Object.values(s.readiness).every((r) => r.status === "Signed off");
            if (all && !was) events.push({ ...globalEvent("Acceptance reached", "100% departmental acceptance reached. All nine departments signed off."), id: `g${events.length + 1}` });
            return { readiness, globalEvents: events };
          }),
        setIncludeSample: (v) => set({ includeSample: v }),
        resetDemo: () => set({ ...initialData() }),
      };
    },
    {
      name: "kalaam-proposal-studio-v1",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
    },
  ),
);

/** True once the persisted state has been loaded from localStorage. False during server render. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    (cb) => useStudio.persist.onFinishHydration(cb),
    () => useStudio.persist.hasHydrated(),
    () => false,
  );
}
