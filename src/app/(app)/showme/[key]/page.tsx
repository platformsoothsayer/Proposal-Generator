"use client";
import { useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { buildShowcase } from "@/lib/showcase";
import { useStudio } from "@/lib/store";
import type { Role } from "@/lib/engine/types";
import { Skeleton } from "@/components/ui/misc";

/** Deep links from the Scope page. Each sets up the exact screen and state, then navigates there. */
const TARGETS: Record<string, { showcase?: string; role?: Role; to: (id: string) => string }> = {
  P1: { to: () => "/proposals/new" },
  P2: { showcase: "A-draft", to: (id) => `/proposals/${id}/edit?step=6` },
  P3: { to: () => "/analytics" },
  P4: { role: "sales-operations", to: () => "/admin/templates" },
  S1: { role: "sales-operations", to: () => "/admin/templates" },
  S2: { showcase: "A-draft", to: (id) => `/proposals/${id}/edit?step=3` },
  S3: { showcase: "A-draft", to: (id) => `/proposals/${id}/edit?step=1` },
  S4: { showcase: "A-draft", to: (id) => `/proposals/${id}/edit?step=5` },
  S5: { showcase: "B-approved", to: (id) => `/proposals/${id}?tab=versions` },
  O1: { to: () => "/" },
  O2: { role: "sales-operations", to: () => "/admin/templates" },
  O3: { showcase: "A-draft", to: (id) => `/proposals/${id}/edit?step=1` },
  O4: { showcase: "A-generated", to: (id) => `/proposals/${id}/edit?step=7` },
  O5: { to: () => "/help" },
  C1: { to: () => "/analytics" },
  C2: { showcase: "A-generated", to: (id) => `/proposals/${id}?tab=documents` },
  C3: { showcase: "A-draft", to: (id) => `/proposals/${id}/edit?step=6` },
  C4: { to: () => "/readiness" },
  C5: { to: () => "/analytics" },
};

export default function ShowMePage() {
  const { key } = useParams<{ key: string }>();
  const router = useRouter();
  const insert = useStudio((s) => s.insertShowcase);
  const setRole = useStudio((s) => s.setRole);
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    const t = TARGETS[key] ?? { to: () => "/scope" };
    let id = "";
    if (t.showcase) id = insert(t.showcase, (pid, seq) => buildShowcase(t.showcase!, pid, seq, useStudio.getState().matrix));
    setRole(t.role ?? "account-manager");
    router.replace(t.to(id));
  }, [key, insert, router, setRole]);
  return <Skeleton className="h-96 w-full" aria-label="Opening" />;
}
