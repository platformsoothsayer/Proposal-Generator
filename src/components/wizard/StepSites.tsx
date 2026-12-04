"use client";
import { useState } from "react";
import { MapPin, Plus, Trash2, Star } from "lucide-react";
import { toast } from "sonner";
import { account as getAccount, installedBaseOf } from "@/lib/crm/data";
import { COVERAGE, PRICEBOOK, coverageForBlock } from "@/lib/data";
import { siteFromLocation } from "@/lib/scenarios";
import type { Coverage, Site } from "@/lib/engine/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/form";
import { RuleMessage } from "@/components/app/common";
import { useWizard, fieldId } from "./context";
import { StepFooter } from "./Shell";

export function CoverageBadge({ coverage, testId }: { coverage: Coverage; testId?: string }) {
  if (coverage === "on-net")
    return (
      <Badge tone="ok" data-testid={testId}>
        On-net · {PRICEBOOK.leadTimesWorkingDays.onNetNew} working days
      </Badge>
    );
  if (coverage === "off-net")
    return (
      <Badge tone="orange" data-testid={testId}>
        Off-net · {PRICEBOOK.leadTimesWorkingDays.offNetNew} working days
      </Badge>
    );
  return <Badge tone="neutral" data-testid={testId}>Coverage not checked</Badge>;
}

function nextSiteId(sites: Site[]): string {
  let n = sites.length + 1;
  while (sites.some((s) => s.id === `S${n}`)) n++;
  return `S${n}`;
}

export function StepSites() {
  const { p, input, update, editable, ev } = useWizard();
  const acc = getAccount(p.accountId)!;
  const installed = installedBaseOf(acc.id);
  const [form, setForm] = useState({ name: "", office: "", building: "", road: "", block: "", area: "" });
  const [cov, setCov] = useState<{ coverage: Coverage; leadTimeDays: number | null; source?: string } | null>(null);
  const [checking, setChecking] = useState(false);
  const available = acc.locations.filter((l) => !input.sites.some((s) => s.locationId === l.id));
  const anySdwan = input.sites.some((s) => s.sdwan);
  const r14 = ev.rules.find((r) => r.ruleId === "R14");

  async function lookup(block: string) {
    if (!/^\d{1,4}$/.test(block)) {
      setCov(null);
      return;
    }
    setChecking(true);
    try {
      const res = await fetch(`/api/coverage?block=${block}`);
      const data = await res.json();
      setCov({ coverage: data.coverage, leadTimeDays: data.leadTimeDays, source: data.source });
      if (data.area && !form.area) setForm((f) => ({ ...f, area: data.area }));
    } finally {
      setChecking(false);
    }
  }

  function addLocation(locId: string) {
    const loc = acc.locations.find((l) => l.id === locId)!;
    const site = { ...siteFromLocation(loc, installed, input.sites.length), id: nextSiteId(input.sites) };
    update({ ...input, sites: [...input.sites, site] }, { field: "Sites", from: `${input.sites.length} sites`, to: `added ${loc.name}` });
  }

  function addManual() {
    if (!form.name || !form.building || !form.road || !form.block || !form.area) {
      toast.error("Site name, building, road, block and area are required.");
      return;
    }
    const c = cov?.coverage ?? coverageForBlock(form.block).coverage;
    const site: Site = {
      id: nextSiteId(input.sites),
      name: form.name,
      nameAr: "",
      locationId: null,
      address: { office: form.office, building: form.building, road: form.road, block: form.block, area: form.area },
      coverage: c,
      isHub: false,
      installedServiceIds: [],
      dia: null,
      sdwan: null,
      sip: null,
    };
    update({ ...input, sites: [...input.sites, site] }, { field: "Sites", from: `${input.sites.length} sites`, to: `added ${form.name}` });
    setForm({ name: "", office: "", building: "", road: "", block: "", area: "" });
    setCov(null);
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Sites and feasibility</CardTitle>
            <CardDescription>Installed-base sites are pre-listed. Each address is checked for on-net or off-net coverage and standard lead time.</CardDescription>
          </div>
        </CardHeader>
        <CardBody className="space-y-2" id={fieldId("coverage")}>
          {input.sites.length === 0 ? <p className="text-[14px] text-ink-3">No sites yet. Add a CRM location or enter an address below.</p> : null}
          {input.sites.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center gap-3 rounded-[4px] border border-line px-3 py-2" data-testid={`site-row-${s.id}`}>
              <MapPin className="size-4 text-ink-3" />
              <div className="min-w-0 flex-1">
                <div className="font-medium">
                  {s.name} <span className="font-mono text-[12px] text-ink-3">{s.id}</span>
                </div>
                <div className="text-[13px] text-ink-3">
                  {[s.address.office, `Building ${s.address.building}`, `Road ${s.address.road}`, `Block ${s.address.block}`, s.address.area].filter(Boolean).join(", ")}
                </div>
              </div>
              {s.installedServiceIds.length ? <Badge tone="accent">Installed base</Badge> : null}
              <CoverageBadge coverage={s.coverage} testId={`coverage-${s.id}`} />
              {anySdwan ? (
                <Button
                  size="sm"
                  variant={s.isHub ? "primary" : "secondary"}
                  disabled={!editable}
                  aria-pressed={s.isHub}
                  data-testid={`hub-${s.id}`}
                  onClick={() => update({ ...input, sites: input.sites.map((x) => ({ ...x, isHub: x.id === s.id ? !s.isHub : false })) }, { field: "SD-WAN hub", from: input.sites.find((x) => x.isHub)?.name ?? "None", to: s.isHub ? "None" : s.name })}
                >
                  <Star /> {s.isHub ? "Hub" : "Mark hub"}
                </Button>
              ) : null}
              <Button
                size="icon"
                variant="ghost"
                disabled={!editable}
                aria-label={`Remove ${s.name}`}
                onClick={() => update({ ...input, sites: input.sites.filter((x) => x.id !== s.id) }, { field: "Sites", from: s.name, to: "removed" })}
              >
                <Trash2 />
              </Button>
            </div>
          ))}
          {r14 && r14.status === "warn" ? <RuleMessage ruleId="R14" status="warn" message={r14.findings[0].message} /> : null}
        </CardBody>
      </Card>

      {available.length > 0 ? (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Add from CRM locations</CardTitle>
              <CardDescription>Service locations registered on the account in the CRM.</CardDescription>
            </div>
          </CardHeader>
          <CardBody className="flex flex-wrap gap-2">
            {available.map((l) => (
              <Button key={l.id} variant="secondary" size="sm" disabled={!editable} onClick={() => addLocation(l.id)} data-testid={`add-loc-${l.id}`}>
                <Plus /> {l.name} · Block {l.block}
              </Button>
            ))}
            {available.length > 1 ? (
              <Button size="sm" variant="ghost" disabled={!editable} data-testid="add-all-locations" onClick={() => {
                let sites = [...input.sites];
                for (const l of available) sites = [...sites, { ...siteFromLocation(l, installed, sites.length), id: nextSiteId(sites) }];
                update({ ...input, sites }, { field: "Sites", from: `${input.sites.length} sites`, to: `${sites.length} sites` });
              }}>
                Add all {available.length}
              </Button>
            ) : null}
          </CardBody>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Add a site</CardTitle>
            <CardDescription>Bahrain address format: Flat or Office, Building, Road, Block, Area. Coverage is checked on block entry.</CardDescription>
          </div>
        </CardHeader>
        <CardBody className="grid gap-3 sm:grid-cols-6">
          <Field label="Site name" htmlFor="site-name" className="sm:col-span-2">
            <Input id="site-name" value={form.name} disabled={!editable} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Flat or office" htmlFor="site-office">
            <Input id="site-office" value={form.office} disabled={!editable} onChange={(e) => setForm({ ...form, office: e.target.value })} />
          </Field>
          <Field label="Building" htmlFor="site-building">
            <Input id="site-building" inputMode="numeric" value={form.building} disabled={!editable} onChange={(e) => setForm({ ...form, building: e.target.value })} />
          </Field>
          <Field label="Road" htmlFor="site-road">
            <Input id="site-road" inputMode="numeric" value={form.road} disabled={!editable} onChange={(e) => setForm({ ...form, road: e.target.value })} />
          </Field>
          <Field label="Block" htmlFor="site-block">
            <Input
              id="site-block"
              inputMode="numeric"
              value={form.block}
              disabled={!editable}
              data-testid="site-block"
              onChange={(e) => {
                setForm({ ...form, block: e.target.value });
                if (e.target.value.length >= 3) void lookup(e.target.value);
              }}
              onBlur={() => void lookup(form.block)}
            />
          </Field>
          <Field label="Area" htmlFor="site-area" className="sm:col-span-2">
            <Select id="site-area" value={form.area} disabled={!editable} onChange={(e) => setForm({ ...form, area: e.target.value })}>
              <option value="">Select an area</option>
              {COVERAGE.areas.map((a) => (
                <option key={a.en} value={a.en}>
                  {a.en}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex items-end gap-2 sm:col-span-4" aria-live="polite">
            {checking ? <Badge>Checking coverage</Badge> : cov ? <CoverageBadge coverage={cov.coverage} testId="new-site-coverage" /> : <span className="text-[13px] text-ink-3">Enter a block number to check coverage ({COVERAGE.version}).</span>}
            <Button className="ml-auto" disabled={!editable} onClick={addManual} data-testid="add-site">
              <Plus /> Add site
            </Button>
          </div>
        </CardBody>
      </Card>
      <StepFooter />
    </div>
  );
}
