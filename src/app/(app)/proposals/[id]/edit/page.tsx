"use client";
import { Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useProposal } from "@/lib/hooks";
import { Skeleton } from "@/components/ui/misc";
import { EmptyState, TextLink } from "@/components/app/common";
import { WizardProvider } from "@/components/wizard/context";
import { WizardShell } from "@/components/wizard/Shell";
import { StepCustomer } from "@/components/wizard/StepCustomer";
import { StepSites } from "@/components/wizard/StepSites";
import { StepServices } from "@/components/wizard/StepServices";
import { StepCommercials } from "@/components/wizard/StepCommercials";
import { StepContent } from "@/components/wizard/StepContent";
import { StepReview } from "@/components/wizard/StepReview";
import { StepGenerate } from "@/components/wizard/StepGenerate";

function Wizard() {
  const { id } = useParams<{ id: string }>();
  const step = Number(useSearchParams().get("step") ?? 1) || 1;
  const p = useProposal(id);
  if (!p) return <EmptyState title="Proposal not found">This proposal is not in this browser. It may have been removed by Reset demo. <TextLink href="/proposals">Back to proposals</TextLink></EmptyState>;
  const Step = [StepCustomer, StepSites, StepServices, StepCommercials, StepContent, StepReview, StepGenerate][Math.min(7, Math.max(1, step)) - 1];
  return (
    <WizardProvider p={p}>
      <WizardShell>
        <Step />
      </WizardShell>
    </WizardProvider>
  );
}

export default function EditPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Wizard />
    </Suspense>
  );
}
