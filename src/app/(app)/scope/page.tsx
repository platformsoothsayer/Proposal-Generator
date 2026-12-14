"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";
import { DefinitionBody } from "@/components/app/Definition";

const ROWS: [string, string, string, string][] = [
  ["P1", "Manual Word and Excel process", "Guided wizard replaces document editing. The account manager never edits a document", "/proposals/new"],
  ["P2", "Inconsistencies and formatting errors", "One locked template renders every document. Preflight checks block errors before a PDF exists", "Step 6, PDF"],
  ["P3", "Delays, slow turnaround", "Live stopwatch, typical standard proposal under 2 minutes", "Header timer, /analytics"],
  ["P4", "No standardized template", "Versioned master template owned by Marketing and Brand, clause library owned by Legal", "/admin/templates, /admin/clauses"],
  ["S1", "Proposal templates", "Master template with cover, letter, summary, solution, site schedule, SLA, pricing, plan, terms, acceptance. English and Arabic", "PDF, /admin/templates"],
  ["S2", "Service selection via dropdowns and forms", "Opportunity picker, contact picker, site picker, product and option dropdowns, term selector, discount control", "Wizard steps 1 to 4"],
  ["S3", "Auto-populate fields and generate PDF in minutes", "CRM fields pre-filled and locked, pricing calculated, PDF rendered server side", "Steps 1, 4, 7"],
  ["S4", "Consistency and branding", "Locked template, brand tokens, approved text blocks only, limited editable note, brand preflight check", "Steps 5 and 6, PDF"],
  ["S5", "Version control and approval workflows", "Version numbers, diff view, immutable sent versions, audit log, rules-based approval routing, approver inbox", "/proposals/[id], /approvals"],
  ["O1", "Generator application or platform", "The whole app, deployed on Vercel", "Live URL"],
  ["O2", "Professional templates", "Document specification: eleven sections, A4, English and Arabic", "PDF"],
  ["O3", "Integration with customer database", "CRM adapter interface with a mock Dynamics-style API, field-level source badges, refresh from CRM, installed base", "/api/crm, Step 1"],
  ["O4", "PDF export", "Server-rendered A4 PDF via headless Chromium, English and Arabic", "Step 7"],
  ["O5", "User documentation and training", "Role guides, guided tour, FAQ, training plan, printable quick reference", "/help"],
  ["C1", "Under 2 minutes", "Stopwatch with the measurement rule, logged per proposal", "Header, /analytics"],
  ["C2", "100% formatting and branding consistency", "Template version and fingerprint printed on every document", "PDF footer, /analytics"],
  ["C3", "95% error-free", "Eight defect classes, each covered by preflight checks", "Step 6, /analytics"],
  ["C4", "100% acceptance by concerned departments", "Nine departments with owned items, acceptance checklists and sign-off tracking", "/readiness"],
  ["C5", "Faster quote-to-close", "Clock from first sent version to acceptance", "/analytics, /proposals/[id]"],
];

const GROUP: Record<string, string> = { P: "Problem", S: "Scope area", O: "Expected output", C: "Success criterion" };

export default function ScopePage() {
  return (
    <div className="space-y-4">
      <PageHeader title="Scope traceability" description="Every item in Kalaam Telecom's scope document, how the demo satisfies it, and a link to the exact screen and state. Nothing is dropped." />
      <Card>
        <table className="w-full text-[14px]" data-testid="scope-table">
          <thead>
            <tr className="border-b border-line bg-surface-2 text-left text-[13px] text-ink-3">
              <th className="px-4 py-2 font-medium">ID</th>
              <th className="px-3 py-2 font-medium">Client item</th>
              <th className="px-3 py-2 font-medium">How the demo satisfies it</th>
              <th className="px-3 py-2 font-medium">Where</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([id, item, how, where]) => (
              <tr key={id} className="border-b border-line align-top">
                <td className="px-4 py-2">
                  <Badge tone="primary" className="font-mono">
                    {id}
                  </Badge>
                  <div className="mt-1 text-[12px] text-ink-3">{GROUP[id[0]]}</div>
                </td>
                <td className="px-3 py-2 font-medium">{item}</td>
                <td className="px-3 py-2 text-ink-2">{how}</td>
                <td className="px-3 py-2 font-mono text-[13px] text-ink-3">{where}</td>
                <td className="px-4 py-2 text-right">
                  <Link href={`/showme/${id}`} className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-primary hover:underline" data-testid={`showme-${id}`}>
                    Show me <ArrowRight className="size-4" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Definitions for what the scope leaves open</CardTitle>
            <CardDescription>Our proposal to Kalaam Telecom, to be confirmed.</CardDescription>
          </div>
        </CardHeader>
        <CardBody className="grid gap-5 lg:grid-cols-2">
          <DefinitionBody k="flow" />
          <DefinitionBody k="c1" />
          <DefinitionBody k="c3" />
          <DefinitionBody k="c2" />
          <DefinitionBody k="c4" />
          <DefinitionBody k="c5" />
          <DefinitionBody k="standard" />
        </CardBody>
      </Card>
    </div>
  );
}
