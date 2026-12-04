"use client";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { initialInput } from "@/lib/scenarios";
import { useStudio } from "@/lib/store";
import { todayIso } from "@/lib/dates";

/** "Start proposal": creates a draft from the CRM opportunity, starts the stopwatch and opens the wizard. */
export function useStartProposal() {
  const router = useRouter();
  const start = useStudio((s) => s.startProposal);
  const setRole = useStudio((s) => s.setRole);
  const role = useStudio((s) => s.role);
  return (opportunityId: string) => {
    if (role !== "account-manager") {
      setRole("account-manager");
      toast.message("Switched to Account Manager", { description: "Proposals are created by account managers." });
    }
    const id = start(initialInput(opportunityId, todayIso()), "opportunity");
    router.push(`/proposals/${id}/edit?step=1`);
  };
}
