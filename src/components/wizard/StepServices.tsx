"use client";
import { Globe, Network, Phone, RotateCw } from "lucide-react";
import { account as getAccount, installedBaseOf } from "@/lib/crm/data";
import { CATALOG, PRICEBOOK } from "@/lib/data";
import { diffDays, todayIso } from "@/lib/dates";
import { underlayAt } from "@/lib/engine/pricing";
import { DIA_SKUS, type DiaConfig, type DiaSku, type EdgeSize, type RuleFinding, type Site } from "@/lib/engine/types";
import { newDia, newEdge, newSip, renewalDia } from "@/lib/scenarios";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/form";
import { Stepper } from "@/components/ui/misc";
import { Switch } from "@/components/ui/switch";
import { Tip } from "@/components/ui/overlay";
import { RuleMessage } from "@/components/app/common";
import { useWizard, fieldId } from "./context";
import { CoverageBadge } from "./StepSites";
import { StepFooter } from "./Shell";

const DIA_FIELDS = ["ddos", "managedRouter", "ipBlocks", "sla", "renewal"];
const SDW_FIELDS = ["sdwan", "edge", "byoUnderlay"];
const SIP_FIELDS = ["sip", "pbx", "channels", "portNumbers"];

type SiteFinding = RuleFinding & { ruleId: string; status: "warn" | "block" };

function Toggle({ id, label, checked, onChange, disabled, disabledReason, testId, price }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; disabledReason?: string; testId: string; price?: string }) {
  const control = (
    <label htmlFor={id} className="flex items-center justify-between gap-3 rounded-[4px] border border-line px-2.5 py-2 text-[14px]" id={`wrap-${id}`}>
      <span className={disabled ? "text-ink-3" : "text-ink"}>
        {label}
        {price ? <span className="ml-1.5 text-[12px] text-ink-3">{price}</span> : null}
      </span>
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} data-testid={testId} aria-label={label} />
    </label>
  );
  if (disabled && disabledReason) {
    return (
      <Tip content={disabledReason}>
        <div tabIndex={0} aria-label={`${label}: ${disabledReason}`}>
          {control}
        </div>
      </Tip>
    );
  }
  return control;
}

function Findings({ list }: { list: SiteFinding[] }) {
  if (!list.length) return null;
  return (
    <div className="space-y-1.5 pt-1">
      {list.map((f, i) => (
        <RuleMessage key={`${f.ruleId}-${i}`} ruleId={f.ruleId} status={f.status} message={f.message} testId={`rule-${f.ruleId}${f.siteId ? `-${f.siteId}` : ""}`} />
      ))}
    </div>
  );
}

const money = (fils: number) => (fils / 1000).toLocaleString("en-US", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

function SiteCard({ site }: { site: Site }) {
  const { p, input, update, editable, ev } = useWizard();
  const acc = getAccount(p.accountId)!;
  const installed = installedBaseOf(acc.id);
  const ib = installed.find((s) => site.installedServiceIds.includes(s.id));
  const findings: SiteFinding[] = ev.rules.flatMap((r) => (r.status === "pass" ? [] : r.findings.filter((f) => f.siteId === site.id).map((f) => ({ ...f, ruleId: r.ruleId, status: r.status as "warn" | "block" }))));
  const sectionFindings = (fields: string[]) => findings.filter((f) => fields.some((x) => f.field === x || f.field.startsWith(`${x}:`)));
  const setSite = (next: Site, change: { field: string; from: string; to: string }) => update({ ...input, sites: input.sites.map((s) => (s.id === site.id ? next : s)) }, { ...change, field: `${site.name}: ${change.field}` });
  const setDia = (patch: Partial<DiaConfig>, field: string, from: string, to: string) => setSite({ ...site, dia: { ...site.dia!, ...patch } }, { field, from, to });
  const d = site.dia;
  const bw = d ? PRICEBOOK.items[d.sku].bandwidthMbps ?? 0 : 0;
  const underlay = underlayAt(PRICEBOOK, site, installed);
  const f = (field: string) => fieldId(field, site.id);
  const onOff = (v: boolean) => (v ? "On" : "Off");
  const ibDays = ib ? diffDays(todayIso(), ib.endDate) : null;

  return (
    <Card data-testid={`site-card-${site.id}`}>
      <CardHeader>
        <div>
          <CardTitle>
            {site.name} <span className="font-mono text-[12px] font-normal text-ink-3">{site.id}</span>
          </CardTitle>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <CoverageBadge coverage={site.coverage} />
            {site.isHub ? <Badge tone="primary">SD-WAN hub</Badge> : null}
            {ib ? (
              <Badge tone="accent">
                Installed {ib.sku}, {ib.sla}, ends in {ibDays} days
              </Badge>
            ) : null}
          </div>
        </div>
      </CardHeader>
      <CardBody className="space-y-4">
        {/* ------------------------------- DIA ------------------------------- */}
        <section aria-label={`Managed DIA at ${site.name}`} className="space-y-2" id={f("renewal")}>
          <div className="flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-[14px] font-semibold">
              <Globe className="size-4 text-primary" /> {CATALOG.families.DIA.name}
            </h3>
            <div className="flex items-center gap-2">
              {ib && !d ? (
                <Button size="sm" variant="secondary" disabled={!editable} onClick={() => setSite({ ...site, dia: renewalDia(ib) }, { field: "DIA", from: "Not in proposal", to: `Renew ${ib.sku}` })} data-testid={`renew-${site.id}`}>
                  <RotateCw /> Add renewal line
                </Button>
              ) : null}
              <Switch
                checked={!!d}
                disabled={!editable}
                aria-label={`Managed DIA at ${site.name}`}
                data-testid={`dia-toggle-${site.id}`}
                onCheckedChange={(v) => setSite({ ...site, dia: v ? (ib ? renewalDia(ib) : newDia("KT-DIA-100", { managedRouter: !site.sdwan })) : null }, { field: "DIA", from: onOff(!!d), to: onOff(v) })}
              />
            </div>
          </div>
          {ib && !d ? <p className="text-[13px] text-ink-3">The installed {ib.sku} stays in place{site.sdwan ? " and serves as the SD-WAN underlay" : ""}. Add a renewal line to renew or upgrade it.</p> : null}
          {d ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label={d.replacesServiceId ? `Bandwidth (${d.lineType === "Upgrade" ? "upgrade from" : "renewal of"} ${ib?.sku})` : "Bandwidth"} htmlFor={f("bandwidth")}>
                <Select
                  id={f("bandwidth")}
                  value={d.sku}
                  disabled={!editable}
                  data-testid={`dia-sku-${site.id}`}
                  onChange={(e) => {
                    const sku = e.target.value as DiaSku;
                    const lineType = d.replacesServiceId ? (ib && sku === ib.sku ? "Continue" : "Upgrade") : "New";
                    setDia({ sku, lineType }, "Bandwidth", d.sku, sku);
                  }}
                >
                  {DIA_SKUS.map((s) => (
                    <option key={s} value={s}>
                      {CATALOG.items[s].short} · {s} · BHD {money(PRICEBOOK.items[s].mrcFils ?? 0)} list
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Service level" htmlFor={f("sla")}>
                <Select id={f("sla")} value={d.sla} disabled={!editable} data-testid={`dia-sla-${site.id}`} onChange={(e) => setDia({ sla: e.target.value as DiaConfig["sla"] }, "Service level", d.sla, e.target.value)}>
                  <option value="Standard">Standard · 99.5%, 8 hour restore · included</option>
                  <option value="Premium">Premium · 99.9%, 4 hour restore · 15% of bandwidth</option>
                </Select>
              </Field>
              <div id={f("managedRouter")}>
                <Toggle id={`${site.id}-router`} label={d.routerLineType === "Continue" ? "Managed router (continued)" : "Managed router"} price="BHD 35.000" checked={d.managedRouter} disabled={!editable} testId={`dia-router-${site.id}`} onChange={(v) => setDia({ managedRouter: v }, "Managed router", onOff(d.managedRouter), onOff(v))} />
              </div>
              <Toggle id={`${site.id}-cpe`} label="Customer-managed CPE declared" checked={d.customerCpe} disabled={!editable} testId={`dia-cpe-${site.id}`} onChange={(v) => setDia({ customerCpe: v }, "Customer-managed CPE", onOff(d.customerCpe), onOff(v))} />
              <div id={f("ddos")}>
                <Toggle
                  id={`${site.id}-ddos`}
                  label="DDoS protection"
                  price="BHD 110.000"
                  checked={d.ddos}
                  disabled={!editable || (bw < 100 && !d.ddos)}
                  disabledReason={bw < 100 ? "R01: DDoS protection requires DIA 100 Mbps or higher at this site." : undefined}
                  testId={`dia-ddos-${site.id}`}
                  onChange={(v) => setDia({ ddos: v }, "DDoS protection", onOff(d.ddos), onOff(v))}
                />
              </div>
              <Toggle id={`${site.id}-backup`} label="5G wireless backup" price="BHD 45.000 + 40.000 once" checked={d.backup} disabled={!editable} testId={`dia-backup-${site.id}`} onChange={(v) => setDia({ backup: v }, "5G backup", onOff(d.backup), onOff(v))} />
              <div className="flex items-center justify-between gap-3 rounded-[4px] border border-line px-2.5 py-1.5 text-[14px]" id={f("ipBlocks")}>
                <span>
                  Additional /29 IPv4 blocks <span className="text-[12px] text-ink-3">BHD 12.000 each, max 4</span>
                </span>
                <Stepper value={d.ipBlocks} min={0} max={5} label={`IPv4 blocks at ${site.name}`} disabled={!editable} testId={`dia-ip-${site.id}`} onChange={(v) => setDia({ ipBlocks: v }, "IPv4 blocks", String(d.ipBlocks), String(v))} />
              </div>
              <div className="flex items-center text-[13px] text-ink-3">
                Line type: <Badge tone={d.lineType === "New" ? "neutral" : "accent"} className="ml-1.5">{d.lineType}</Badge>
                {d.lineType === "New" ? <span className="ml-2">Installation BHD 250.000 {input.term === 36 ? "waived at 36 months" : ""}</span> : <span className="ml-2">No installation charge</span>}
              </div>
            </div>
          ) : null}
          <Findings list={sectionFindings(DIA_FIELDS)} />
        </section>

        {/* ------------------------------ SD-WAN ------------------------------ */}
        <section aria-label={`Managed SD-WAN at ${site.name}`} className="space-y-2 border-t border-line pt-3" id={f("sdwan")}>
          <div className="flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-[14px] font-semibold">
              <Network className="size-4 text-primary" /> {CATALOG.families.SDW.name}
            </h3>
            <Switch
              checked={!!site.sdwan}
              disabled={!editable}
              aria-label={`Managed SD-WAN at ${site.name}`}
              data-testid={`sdwan-toggle-${site.id}`}
              onCheckedChange={(v) => {
                const size: EdgeSize = site.isHub || underlay.bandwidthMbps > 500 ? "L" : underlay.bandwidthMbps > 100 ? "M" : "S";
                setSite({ ...site, sdwan: v ? newEdge(size) : null }, { field: "SD-WAN", from: onOff(!!site.sdwan), to: onOff(v) });
              }}
            />
          </div>
          {site.sdwan ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <Field label="Edge size" htmlFor={f("edge")} hint={`Underlay: ${underlay.source === "none" ? "none" : `${underlay.bandwidthMbps} Mbps (${underlay.source === "installed" ? "installed Kalaam Telecom DIA" : underlay.source === "proposal" ? "Kalaam Telecom DIA in this proposal" : "customer-provided"})`}`}>
                <Select id={f("edge")} value={site.sdwan.edge} disabled={!editable} data-testid={`sdwan-edge-${site.id}`} onChange={(e) => setSite({ ...site, sdwan: { ...site.sdwan!, edge: e.target.value as EdgeSize } }, { field: "Edge size", from: site.sdwan!.edge, to: e.target.value })}>
                  <option value="S">Small · up to 100 Mbps · BHD 85.000 list</option>
                  <option value="M">Medium · up to 500 Mbps · BHD 150.000 list</option>
                  <option value="L">Large hub · up to 2 Gbps · BHD 290.000 list</option>
                </Select>
              </Field>
              <div className="pt-6">
                <Toggle id={`${site.id}-sec`} label="Integrated security (firewall, IPS, web filtering)" checked={site.sdwan.security} disabled={!editable} testId={`sdwan-sec-${site.id}`} onChange={(v) => setSite({ ...site, sdwan: { ...site.sdwan!, security: v } }, { field: "Integrated security", from: onOff(site.sdwan!.security), to: onOff(v) })} />
              </div>
              <div id={f("byoUnderlay")}>
                <Toggle id={`${site.id}-byo`} label="Customer-provided underlay (KT-SDW-BYO)" price="BHD 25.000" checked={site.sdwan.byoUnderlay} disabled={!editable} testId={`sdwan-byo-${site.id}`} onChange={(v) => setSite({ ...site, sdwan: { ...site.sdwan!, byoUnderlay: v, byoBandwidthMbps: v ? 100 : 0 } }, { field: "Customer-provided underlay", from: onOff(site.sdwan!.byoUnderlay), to: onOff(v) })} />
              </div>
              {site.sdwan.byoUnderlay ? (
                <Field label="Customer underlay bandwidth (Mbps)" htmlFor={f("byoBw")}>
                  <Input id={f("byoBw")} type="number" min={1} value={site.sdwan.byoBandwidthMbps} disabled={!editable} onChange={(e) => setSite({ ...site, sdwan: { ...site.sdwan!, byoBandwidthMbps: Math.max(0, Number(e.target.value) || 0) } }, { field: "Underlay bandwidth", from: String(site.sdwan!.byoBandwidthMbps), to: e.target.value })} />
                </Field>
              ) : null}
            </div>
          ) : null}
          <Findings list={sectionFindings(SDW_FIELDS)} />
        </section>

        {/* -------------------------------- SIP -------------------------------- */}
        <section aria-label={`SIP Trunk at ${site.name}`} className="space-y-2 border-t border-line pt-3" id={f("sip")}>
          <div className="flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 text-[14px] font-semibold">
              <Phone className="size-4 text-primary" /> {CATALOG.families.SIP.name}
            </h3>
            <Switch checked={!!site.sip} disabled={!editable} aria-label={`SIP Trunk at ${site.name}`} data-testid={`sip-toggle-${site.id}`} onCheckedChange={(v) => setSite({ ...site, sip: v ? newSip() : null }, { field: "SIP Trunk", from: onOff(!!site.sip), to: onOff(v) })} />
          </div>
          {site.sip ? (
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3 rounded-[4px] border border-line px-2.5 py-1.5 text-[14px]" id={f("channels")}>
                <span>
                  Channels <span className="text-[12px] text-ink-3">multiples of 10</span>
                </span>
                <Stepper value={site.sip.channels} min={10} max={200} step={10} label={`SIP channels at ${site.name}`} disabled={!editable} testId={`sip-channels-${site.id}`} onChange={(v) => setSite({ ...site, sip: { ...site.sip!, channels: v } }, { field: "SIP channels", from: String(site.sip!.channels), to: String(v) })} />
              </div>
              <div className="flex items-center text-[13px] text-ink-3">Tier: 10 to 29 at 7.500, 30 to 59 at 6.500, 60+ at 5.500 per channel before term pricing.</div>
              <div className="flex items-center justify-between gap-3 rounded-[4px] border border-line px-2.5 py-1.5 text-[14px]">
                <span>Blocks of 10 numbers</span>
                <Stepper value={site.sip.did10} min={0} max={20} label={`10-number blocks at ${site.name}`} disabled={!editable} testId={`sip-did10-${site.id}`} onChange={(v) => setSite({ ...site, sip: { ...site.sip!, did10: v } }, { field: "DID10 blocks", from: String(site.sip!.did10), to: String(v) })} />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-[4px] border border-line px-2.5 py-1.5 text-[14px]">
                <span>Blocks of 100 numbers</span>
                <Stepper value={site.sip.did100} min={0} max={10} label={`100-number blocks at ${site.name}`} disabled={!editable} testId={`sip-did100-${site.id}`} onChange={(v) => setSite({ ...site, sip: { ...site.sip!, did100: v } }, { field: "DID100 blocks", from: String(site.sip!.did100), to: String(v) })} />
              </div>
              <Field label={`Numbers to port${acc.numbersAtOtherOperator ? ` (CRM: ${acc.numbersAtOtherOperator} at another operator)` : ""}`} htmlFor={f("portNumbers")}>
                <Input id={f("portNumbers")} type="number" min={0} value={site.sip.portNumbers} disabled={!editable} data-testid={`sip-port-${site.id}`} onChange={(e) => setSite({ ...site, sip: { ...site.sip!, portNumbers: Math.max(0, Math.floor(Number(e.target.value) || 0)) } }, { field: "Numbers to port", from: String(site.sip!.portNumbers), to: e.target.value })} />
              </Field>
              {acc.pbxSipEnabled !== true ? (
                <div id={f("pbx")} className="pt-6">
                  <Toggle id={`${site.id}-pbx`} label="Customer confirms a SIP-enabled PBX" checked={input.pbxSipDeclared} disabled={!editable} testId={`sip-pbx-${site.id}`} onChange={(v) => update({ ...input, pbxSipDeclared: v }, { field: "PBX SIP-enabled declared", from: onOff(input.pbxSipDeclared), to: onOff(v) })} />
                </div>
              ) : (
                <div className="flex items-center pt-6 text-[13px] text-ok">PBX is SIP-enabled (CRM field).</div>
              )}
            </div>
          ) : null}
          <Findings list={sectionFindings(SIP_FIELDS)} />
        </section>
      </CardBody>
    </Card>
  );
}

export function StepServices() {
  const { input, ev, goTo } = useWizard();
  const global = ev.rules.filter((r) => r.status !== "pass" && ["R04", "R12"].includes(r.ruleId));
  return (
    <div className="space-y-4">
      {input.sites.length === 0 ? (
        <Card>
          <CardBody className="flex items-center justify-between">
            <span className="text-[14px] text-ink-3">Add at least one site first.</span>
            <Button variant="secondary" onClick={() => goTo(2)}>
              Go to Sites
            </Button>
          </CardBody>
        </Card>
      ) : null}
      {global.length ? (
        <div className="space-y-1.5">
          {global.map((r) => (
            <RuleMessage key={r.ruleId} ruleId={r.ruleId} status={r.status} message={r.findings[0].message} />
          ))}
        </div>
      ) : null}
      {input.sites.map((s) => (
        <SiteCard key={s.id} site={s} />
      ))}
      <StepFooter />
    </div>
  );
}
