"use client";
import { useMemo, useState } from "react";
import { opportunity as getOpportunity } from "@/lib/crm/data";
import { TEMPLATES } from "@/lib/data";
import { findCommitmentTerms } from "@/lib/engine/rules";
import { RULES } from "@/lib/data";
import { fingerprint } from "@/lib/engine/fingerprint";
import type { Lang } from "@/lib/engine/types";
import { currentSnapshot } from "@/lib/proposal-eval";
import { translate } from "@/i18n";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Select, Textarea } from "@/components/ui/form";
import { Segmented } from "@/components/ui/misc";
import { Switch } from "@/components/ui/switch";
import { DocumentPreview } from "@/components/app/DocumentPreview";
import { RuleMessage } from "@/components/app/common";
import { useWizard, fieldId } from "./context";
import { StepFooter } from "./Shell";

const TYPE_LABEL = { new: "New customer", expansion: "Expansion", renewal: "Renewal" } as const;
const VARIANT_LABEL = (key: string) => {
  const [, type, style] = key.split(".");
  return `${TYPE_LABEL[type as keyof typeof TYPE_LABEL]}, ${style}`;
};

export function StepContent() {
  const { p, input, update, editable, ev } = useWizard();
  const opp = getOpportunity(p.opportunityId)!;
  const [previewLang, setPreviewLang] = useState<Lang>(input.content.languages[0]);
  const snapshot = useMemo(() => currentSnapshot(p, ev), [p, ev]);
  const fp = useMemo(() => fingerprint(snapshot), [snapshot]);
  const c = input.content;
  const setContent = (patch: Partial<typeof c>, field: string, from: string, to: string) => update({ ...input, content: { ...c, ...patch } }, { field, from, to });
  const terms = (RULES.rules.find((r) => r.id === "R18")?.params.terms as string[]) ?? [];
  const hits = findCommitmentTerms(c.note, terms);
  const len = [...c.note].length;
  const r19 = ev.rules.find((r) => r.ruleId === "R19");
  const hasSip = input.sites.some((s) => s.sip);
  const langValue = c.languages.length === 2 ? "both" : c.languages[0];
  const allLetters = Object.values(TEMPLATES.variants.letter).flat();
  const allSummaries = Object.values(TEMPLATES.variants.summary).flat();

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Approved text</CardTitle>
              <CardDescription>
                Variants approved by Marketing and Legal, auto-selected for a {TYPE_LABEL[opp.type].toLowerCase()} opportunity. No free text generation.
              </CardDescription>
            </div>
            <Badge tone="primary">{TEMPLATES.current} locked</Badge>
          </CardHeader>
          <CardBody className="grid gap-3">
            <Field label="Cover letter variant" htmlFor="letter-variant" hint={translate("en", c.letterVariant).replace(/\{(\w+)\}/g, "[$1]").slice(0, 150) + "..."}>
              <Select id="letter-variant" value={c.letterVariant} disabled={!editable} onChange={(e) => setContent({ letterVariant: e.target.value }, "Cover letter variant", c.letterVariant, e.target.value)}>
                {allLetters.map((k) => (
                  <option key={k} value={k}>
                    {VARIANT_LABEL(k)}
                    {TEMPLATES.variants.letter[opp.type][0] === k ? " (recommended)" : ""}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Executive summary variant" htmlFor="summary-variant">
              <Select id="summary-variant" value={c.summaryVariant} disabled={!editable} onChange={(e) => setContent({ summaryVariant: e.target.value }, "Summary variant", c.summaryVariant, e.target.value)}>
                {allSummaries.map((k) => (
                  <option key={k} value={k}>
                    {VARIANT_LABEL(k)}
                    {TEMPLATES.variants.summary[opp.type][0] === k ? " (recommended)" : ""}
                  </option>
                ))}
              </Select>
            </Field>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Customer note</CardTitle>
              <CardDescription>The only free text in the document: up to 600 characters in a fixed box in the cover letter. Checked live for commitment language (R18).</CardDescription>
            </div>
          </CardHeader>
          <CardBody className="space-y-2" id={fieldId("note")}>
            <Textarea
              rows={4}
              value={c.note}
              disabled={!editable}
              aria-label="Customer note"
              data-testid="customer-note"
              placeholder="Optional. For example: Thank you for meeting our team on site last week."
              onChange={(e) => update({ ...input, content: { ...c, note: e.target.value } })}
            />
            <div className="flex items-center justify-between text-[12px]">
              <span className={hits.length ? "text-bad" : "text-ok"}>{hits.length ? `Commitment language found: ${hits.join(", ")}` : "No commitment language found."}</span>
              <span className={len > 600 ? "font-semibold text-bad" : "text-ink-3"} data-testid="note-counter">
                {len} / 600
              </span>
            </div>
            {ev.rules.find((r) => r.ruleId === "R18")?.status === "block" ? <RuleMessage ruleId="R18" status="block" message={ev.rules.find((r) => r.ruleId === "R18")!.findings[0].message} /> : null}
            {r19?.status === "block" ? <RuleMessage ruleId="R19" status="block" message={r19.findings[0].message} /> : null}
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Output</CardTitle>
              <CardDescription>Both languages are rendered from the same snapshot by the same template.</CardDescription>
            </div>
          </CardHeader>
          <CardBody className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[13px] font-medium text-ink-2">Output language</span>
              <Segmented
                label="Output language"
                testId="output-language"
                disabled={!editable}
                value={langValue}
                onChange={(v) => {
                  const languages: Lang[] = v === "both" ? ["en", "ar"] : [v as Lang];
                  setContent({ languages }, "Output language", c.languages.join(" and "), languages.join(" and "));
                  setPreviewLang(languages[0]);
                }}
                options={[
                  { value: "en", label: "English" },
                  { value: "ar", label: "Arabic" },
                  { value: "both", label: "Both" },
                ]}
              />
            </div>
            <label className="flex items-center justify-between gap-3 text-[14px]">
              <span className={hasSip ? "" : "text-ink-3"}>Include SIP usage rate card {hasSip ? "" : "(SIP only)"}</span>
              <Switch checked={c.includeRateCard && hasSip} disabled={!editable || !hasSip} aria-label="Include SIP usage rate card" onCheckedChange={(v) => setContent({ includeRateCard: v }, "Rate card", c.includeRateCard ? "Included" : "Excluded", v ? "Included" : "Excluded")} />
            </label>
          </CardBody>
        </Card>
        <StepFooter />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-[14px] font-semibold">Live preview</h2>
          <Segmented label="Preview language" value={previewLang} onChange={setPreviewLang} options={[{ value: "en" as Lang, label: "EN" }, { value: "ar" as Lang, label: "AR" }]} testId="preview-language" />
        </div>
        <DocumentPreview snapshot={snapshot} lang={previewLang} fingerprint={fp} />
        <p className="text-[12px] text-ink-3">Same component and stylesheet as the PDF. Page breaks are applied by the PDF renderer.</p>
      </div>
    </div>
  );
}
