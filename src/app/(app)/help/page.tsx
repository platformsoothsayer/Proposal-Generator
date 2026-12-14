"use client";
import { useRouter } from "next/navigation";
import { Compass, Printer, Lock, Database, Clock } from "lucide-react";
import { buildShowcase } from "@/lib/showcase";
import { useStudio } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";
import { RuleMessage } from "@/components/app/common";

const GUIDES: { role: string; steps: string[]; illustration: React.ReactNode }[] = [
  {
    role: "Account Manager",
    steps: [
      "On Home, find the opportunity at Proposal stage and select Start proposal. The stopwatch starts.",
      "Step 1: check the CRM fields (locked) and choose the decision maker and billing contact.",
      "Step 2: add sites from the CRM locations or by address. Coverage is checked on block entry.",
      "Step 3: switch on services per site and pick options. Fix any rule message shown in red.",
      "Step 4: choose the term and discount. The scale shows who must approve.",
      "Step 5: keep the recommended text and choose English, Arabic or both.",
      "Step 6: when all checks pass, select Generate PDF, or Submit for approval when approval is required.",
      "Step 7: download the PDF, then Mark as sent. Record acceptance or loss later.",
    ],
    illustration: (
      <div className="flex items-center gap-2 rounded-[4px] border border-line bg-surface-2 px-2.5 py-1.5 text-[13px]">
        <Lock className="size-3.5 text-ink-3" /> Tylos Crest Capital B.S.C. (c)
        <span className="ml-auto inline-flex items-center gap-0.5 rounded-[3px] border border-accent/30 bg-accent-soft px-1 text-[12px] font-semibold text-accent">
          <Database className="size-3" /> CRM
        </span>
      </div>
    ),
  },
  {
    role: "Approvers (Service Delivery, Head of Enterprise Sales, CCO, Commercial Finance)",
    steps: [
      "Select your role in the top bar. The Approvals badge shows items waiting for you.",
      "Open Approvals. Each item shows the reasons, TCV, discount, margin (if permitted) and what changed since the last version.",
      "Approve, or Request changes or Reject with a comment. Comments are required for both.",
      "Approvals run in order. The next approver sees the item when your step is complete.",
      "Unchanged approvals carry forward when the account manager resubmits a revised version.",
    ],
    illustration: <RuleMessage ruleId="R14" status="warn" message="Off-net site. Service Delivery confirms feasibility and lead time." testId="help-example-rule" />,
  },
  {
    role: "Sales Operations",
    steps: [
      "Select Sales Operations to see Admin in the navigation.",
      "Review the price book, rules and clause library. They are versioned and read-only in the demo.",
      "Edit the approval matrix thresholds and save. Each change is logged and applies to new drafts.",
      "Use Readiness to coordinate user acceptance testing across the nine departments.",
    ],
    illustration: (
      <div className="flex h-3 overflow-hidden rounded-full">
        <div className="w-1/5 bg-ok" />
        <div className="w-[28%] bg-warn" />
        <div className="w-[32%] bg-orange" />
        <div className="flex-1 bg-bad" />
      </div>
    ),
  },
  {
    role: "Legal",
    steps: [
      "Review the clause library KT-CL 2.4 in English and Arabic under Admin, Clause library.",
      "Review the commitment-language list used by rule R18 on the customer note.",
      "Confirm the SLA annex mapping and sign off on the Readiness page.",
    ],
    illustration: <RuleMessage ruleId="R18" status="block" message='Found: "guarantee".' testId="help-example-r18" />,
  },
  {
    role: "Marketing and Brand",
    steps: [
      "Review the master template KT-TPL-STD 3.2 under Admin, Templates, in English and Arabic.",
      "Brand tokens live in one file. Kalaam Telecom's palette, fonts and logo replace them without code changes.",
      "Every PDF prints the template version and fingerprint in the footer, so any document can be traced.",
    ],
    illustration: (
      <div className="flex items-center gap-1.5 rounded-[4px] border border-line px-2.5 py-1.5 font-mono text-[12px] text-ink-2">
        <Clock className="size-3.5" /> KT-PRO-2026-00141 · v1.0 · KT-TPL-STD 3.2 · KT-CL 2.4 · Page 1 of 13
      </div>
    ),
  },
];

const FAQ: [string, string][] = [
  ["Why can't I edit the customer's address?", "Customer data comes from the CRM, which is the system of record. Use Request a CRM correction, then Refresh from CRM once it is fixed. This keeps every document consistent with the CRM (defect class D1)."],
  ["Why is my discount asking for approval?", "The approval matrix routes discounts above 5% to the Head of Enterprise Sales, and above 12% to the Chief Commercial Officer and Commercial Finance. Above 20% the deal is non-standard and goes to the Bid Desk."],
  ["How do I issue a new version after sending?", "Open the proposal and select Edit as v2.0. A sent version is immutable, so any change creates the next major version with its own fingerprint."],
  ["Why can't I generate the PDF?", "A blocking preflight check is failing, or an approval is still pending. Step 6 lists each check with a Fix link that takes you to the field."],
  ["Why is the installation charge waived?", "On a 36 month term installation is waived automatically. On 24 months it can be requested with Head of Enterprise Sales approval. On 12 months it is not available."],
  ["Why is a managed router blocked on an SD-WAN site?", "Rule R02: the SD-WAN edge terminates the circuit, so a managed router at the same site is not needed."],
  ["Why can't I select DDoS protection?", "Rule R01: DDoS protection requires DIA 100 Mbps or higher at that site. Hover the option to see the reason."],
  ["What does the stopwatch measure?", "Active time from Start proposal to the first PDF. It pauses while the proposal waits for an approver, which is measured separately as approval turnaround."],
  ["Can I write my own text in the proposal?", "Only the customer note, up to 600 characters, placed in a fixed box in the cover letter. It is checked for commitment language such as guarantee. All other text is approved content."],
  ["Where do the prices come from?", "From the active price book PB-2026.4 and the commercial rules. Nobody types a price. Preflight recomputes every total independently (D3) and checks each unit price (D2)."],
  ["Why is the off-net charge not discounted?", "Off-net last mile is a pass-through charge from a partner operator. The commercial discount applies to the other recurring lines only."],
  ["How do I produce the Arabic proposal?", "In step 5 choose Arabic or Both. The same template renders the Arabic version right to left with Arabic clauses and product text."],
  ["What happens to the PDF files?", "PDFs are not stored. Each version keeps an immutable snapshot, and the PDF is regenerated on demand with the same content and fingerprint."],
  ["How do I reset the demo?", "Open the user menu in the top right and select Reset demo. It restores the seeded state in this browser."],
];

const TRAINING: { name: string; minutes: number; audience: string; objectives: string[]; materials: string }[] = [
  { name: "Account managers", minutes: 60, audience: "Enterprise Sales", objectives: ["Create a standard proposal in under 2 minutes", "Use assisted intake with English and Arabic emails", "Read preflight results and fix blocks", "Submit, revise and send versions"], materials: "Quick reference card, three practice opportunities, guided tour" },
  { name: "Approvers", minutes: 30, audience: "Sales Leadership, Commercial Finance, Service Delivery", objectives: ["Work the approvals inbox", "Read reasons, margin and version differences", "Request changes with clear comments", "Understand carry-forward"], materials: "Approver guide, approval matrix summary" },
  { name: "Sales Operations admin", minutes: 90, audience: "Sales Operations and Bid Desk", objectives: ["Maintain the price book and catalog", "Change approval thresholds with logging", "Review rules with owners", "Coordinate UAT and sign-off"], materials: "Admin guide, change request template, rule register" },
  { name: "Train the trainer", minutes: 60, audience: "Champions from each department", objectives: ["Run the account manager session", "Answer the frequent questions", "Collect feedback for the next release"], materials: "Trainer notes, FAQ, demo script" },
];

export default function HelpPage() {
  const router = useRouter();
  const insert = useStudio((s) => s.insertShowcase);
  const setRole = useStudio((s) => s.setRole);
  function tour() {
    const id = insert("A-draft", (pid, seq) => buildShowcase("A-draft", pid, seq, useStudio.getState().matrix));
    setRole("account-manager");
    router.push(`/proposals/${id}/edit?step=3&tour=1`);
  }
  return (
    <div className="space-y-4">
      <div className="no-print">
        <PageHeader
          title="Help and training"
          description="Quick start guides per role, a guided tour of the wizard, frequent questions, the training plan and a printable quick reference card."
          actions={
            <>
              <Button onClick={tour} data-testid="help-tour">
                <Compass /> Start the guided tour
              </Button>
              <Button variant="secondary" onClick={() => window.print()} data-testid="print-card">
                <Printer /> Print quick reference
              </Button>
            </>
          }
        />
      </div>
      <div className="no-print grid gap-4 lg:grid-cols-2">
        {GUIDES.map((g) => (
          <Card key={g.role}>
            <CardHeader>
              <CardTitle>{g.role}</CardTitle>
            </CardHeader>
            <CardBody className="space-y-3">
              {g.illustration}
              <ol className="list-decimal space-y-1 pl-5 text-[14px] text-ink-2">
                {g.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </CardBody>
          </Card>
        ))}
      </div>
      <Card className="no-print">
        <CardHeader>
          <div>
            <CardTitle>Frequently asked questions</CardTitle>
            <CardDescription>{FAQ.length} questions</CardDescription>
          </div>
        </CardHeader>
        <div className="divide-y divide-line">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group px-4 py-2.5">
              <summary className="cursor-pointer text-[14px] font-medium text-ink marker:text-ink-3">{q}</summary>
              <p className="mt-1.5 text-[14px] text-ink-2">{a}</p>
            </details>
          ))}
        </div>
      </Card>
      <Card className="no-print">
        <CardHeader>
          <div>
            <CardTitle>Training plan</CardTitle>
            <CardDescription>Four sessions, run before go-live and repeated for new joiners.</CardDescription>
          </div>
        </CardHeader>
        <div className="grid gap-px bg-line sm:grid-cols-2">
          {TRAINING.map((t) => (
            <div key={t.name} className="bg-surface px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="font-semibold">{t.name}</span>
                <Badge tone="primary">{t.minutes} minutes</Badge>
              </div>
              <div className="text-[13px] text-ink-3">{t.audience}</div>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-[14px] text-ink-2">
                {t.objectives.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
              <div className="mt-1.5 text-[13px] text-ink-3">Materials: {t.materials}</div>
            </div>
          ))}
        </div>
      </Card>
      <section className="print-card rounded-[6px] border-2 border-primary bg-surface p-5" aria-label="Quick reference card" data-testid="quick-reference">
        <div className="mb-3 flex items-center justify-between border-b border-line pb-2">
          <h2 className="text-[18px] font-semibold text-primary">Kalaam Telecom Proposal Studio · Quick reference</h2>
          <span className="text-[12px] text-ink-3">Demonstration build. Illustrative prices.</span>
        </div>
        <div className="grid gap-4 text-[13px] sm:grid-cols-3">
          <div>
            <h3 className="mb-1 font-semibold">The seven steps</h3>
            <ol className="list-decimal space-y-0.5 pl-5">
              <li>Customer: CRM data, contacts</li>
              <li>Sites: coverage and lead time</li>
              <li>Services: options and rules</li>
              <li>Commercials: term and discount</li>
              <li>Content: approved text, language</li>
              <li>Review: preflight D1 to D8</li>
              <li>Generate: PDF, send, close</li>
            </ol>
          </div>
          <div>
            <h3 className="mb-1 font-semibold">Approval matrix</h3>
            <ul className="space-y-0.5">
              <li>Discount 0% to 5%: no approval</li>
              <li>Above 5% to 12%: Head of Enterprise Sales</li>
              <li>Above 12% to 20%: CCO and Commercial Finance</li>
              <li>Above 20%: non-standard, Bid Desk</li>
              <li>TCV above BHD 150,000: Commercial Finance</li>
              <li>Margin below 35%: Commercial Finance</li>
              <li>Off-net site: Service Delivery</li>
              <li>Waiver at 24 months: Head of Enterprise Sales</li>
            </ul>
          </div>
          <div>
            <h3 className="mb-1 font-semibold">Pricing rules</h3>
            <ul className="space-y-0.5">
              <li>Term: x1.00 (12), x0.95 (24), x0.90 (36) on core lines</li>
              <li>Premium SLA: 15% of the bandwidth line</li>
              <li>SD-WAN and DIA bundle: minus 7% of edges, 3+ sites</li>
              <li>Installation waived at 36 months</li>
              <li>Off-net charges are never discounted</li>
              <li>VAT 10%, BHD with 3 decimals</li>
              <li>Validity 30 days, payment 30 days</li>
            </ul>
          </div>
        </div>
      </section>
      <style>{`@media print { .print-card { border: 1px solid #0d3b66; break-inside: avoid; } main { padding: 0 !important; } }`}</style>
    </div>
  );
}
