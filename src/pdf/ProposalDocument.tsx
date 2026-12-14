import type { ReactNode } from "react";
import { PRICEBOOK, TEMPLATES } from "@/lib/data";
import type { Lang, Snapshot } from "@/lib/engine/types";
import { docModel, siteLeadTime, type DocModel, type SnapshotLine } from "./model";
import { DiaDiagram, SdwanDiagram, SipDiagram } from "./diagrams/Network";
import { Timeline } from "./diagrams/Timeline";

/** Isolates numbers and codes so they render left to right inside Arabic text. */
const B = ({ children, className }: { children: ReactNode; className?: string }) => <bdi className={className}>{children}</bdi>;

function H2({ no, children }: { no: number; children: ReactNode }) {
  return (
    <h2>
      <span className="secno">
        <B>{no}</B>
      </span>
      {children}
    </h2>
  );
}

function Cover({ m }: { m: DocModel }) {
  const { t, s } = m;
  return (
    <section className="cover" data-section="cover">
      <div className="wordmark">Kalaam Telecom</div>
      <div className="band">
        <div className="kicker">{t("cover.kicker")}</div>
        <h1>{t("cover.titlePattern", { services: m.join(m.serviceTitles) })}</h1>
        <div className="for">{t("cover.preparedFor")}</div>
        <div className="customer">{m.customerName}</div>
      </div>
      <table className="kv meta">
        <tbody>
          <tr>
            <td>{t("cover.reference")}</td>
            <td>
              <B className="mono">{s.ref}</B>
            </td>
          </tr>
          <tr>
            <td>{t("cover.version")}</td>
            <td>
              <B>{s.version}</B>
            </td>
          </tr>
          <tr>
            <td>{t("cover.issueDate")}</td>
            <td>{m.date(s.issueDate)}</td>
          </tr>
          <tr>
            <td>{t("cover.validUntil")}</td>
            <td>{m.date(s.validUntil)}</td>
          </tr>
          <tr>
            <td>{t("cover.preparedBy")}</td>
            <td>{t("cover.preparedByRole")}</td>
          </tr>
        </tbody>
      </table>
      <div className="company">
        <strong>{t("company.name")}</strong>
        <br />
        {t("company.address")}
        <br />
        <B>{t("company.phone")}</B>
        <br />
        {t("company.cr")}: {t("common.toBeSupplied")} &nbsp; {t("company.vat")}: {t("common.toBeSupplied")}
        <br />
        <span className="muted">{t("cover.confidential")}</span>
      </div>
    </section>
  );
}

function needs(m: DocModel): string[] {
  const s = m.s;
  const out: string[] = [];
  if (s.sites.some((x) => x.dia?.lineType === "New" && !x.sdwan)) out.push("dia");
  if (s.sites.some((x) => x.dia?.lineType === "Upgrade")) out.push("upgrade");
  if (s.sites.some((x) => x.sdwan)) out.push("network");
  if (s.sites.some((x) => x.dia?.backup)) out.push("resilience");
  if (s.sites.some((x) => x.dia?.ddos || x.sdwan?.security)) out.push("security");
  if (s.sites.some((x) => x.sip)) out.push("voice");
  return out.map((k) => m.t(`summary.need.${k}`));
}

function variantParams(m: DocModel) {
  const s = m.s;
  return {
    customer: m.customerShort,
    term: s.term,
    serviceList: m.join(m.families.map((f) => m.familyName(f))),
    siteCount: s.sites.filter((x) => x.dia || x.sdwan || x.sip).length,
    since: s.customer.customerSinceYear ?? "",
    slaTier: m.slaTier,
    needSummary: m.join(needs(m)),
  };
}

function Letter({ m }: { m: DocModel }) {
  const { t, s } = m;
  const dm = s.contacts.decisionMaker;
  return (
    <section className="section" data-section="letter">
      <H2 no={2}>{t("sections.letter")}</H2>
      <p>
        {t("letter.date")}: {m.date(s.issueDate)}
      </p>
      <p>
        <strong>{m.contactName(dm)}</strong>
        <br />
        {m.contactTitle(dm)}
        <br />
        {m.customerName}
        <br />
        {[s.customer.address.office, `${t("common.building")} ${s.customer.address.building}`, `${t("common.road")} ${s.customer.address.road}`, `${t("common.block")} ${s.customer.address.block}`, m.area(s.customer.address.area)].filter(Boolean).join(t("common.listSeparator"))}
      </p>
      <p>
        <strong>{t("letter.subject", { opportunity: m.ar && s.opportunity.nameAr ? s.opportunity.nameAr : s.opportunity.name })}</strong>
      </p>
      <p>{t("letter.salutation", { name: m.contactName(dm) })}</p>
      <p>{t(s.content.letterVariant, variantParams(m))}</p>
      {s.content.note.trim() ? (
        <div className="box note">
          <div className="small muted">{t("letter.noteTitle")}</div>
          <p style={{ marginTop: "1.5mm", marginBottom: 0, whiteSpace: "pre-wrap" }}>{s.content.note}</p>
        </div>
      ) : null}
      <p style={{ marginTop: "8mm" }}>{t("letter.closing")}</p>
      <p>
        {t("letter.signatureRole")}
        <br />
        {t("company.name")}
      </p>
    </section>
  );
}

function Summary({ m }: { m: DocModel }) {
  const { t, s } = m;
  return (
    <section className="section" data-section="summary">
      <H2 no={3}>{t("sections.summary")}</H2>
      <p>{t(s.content.summaryVariant, variantParams(m))}</p>
      <div className="figures">
        <div className="figure">
          <div className="k">{t("summary.monthly")}</div>
          <div className="v num">
            <B>{m.bhd(s.totals.netMrc)}</B>
          </div>
        </div>
        <div className="figure">
          <div className="k">{t("summary.oneTime")}</div>
          <div className="v num">
            <B>{m.bhd(s.totals.nrcTotal)}</B>
          </div>
        </div>
        <div className="figure">
          <div className="k">{t("summary.tcv")}</div>
          <div className="v num">
            <B>{m.bhd(s.totals.tcvInclVat)}</B>
          </div>
        </div>
      </div>
    </section>
  );
}

function Requirements({ m }: { m: DocModel }) {
  const { t, s } = m;
  const active = s.sites.filter((x) => x.dia || x.sdwan || x.sip);
  const items: string[] = [t("requirements.sites", { count: active.length, names: m.join(active.map((x) => m.siteName(x.id))) })];
  for (const site of active) {
    const d = site.dia;
    const name = m.siteName(site.id);
    if (d) {
      if (d.lineType === "New") items.push(t("requirements.bandwidth", { bandwidth: m.bandwidthLabel(d.sku), site: name }));
      if (d.lineType === "Upgrade") {
        const ib = s.installedBase.find((x) => x.id === d.replacesServiceId);
        items.push(t("requirements.upgrade", { site: name, from: ib ? m.bandwidthLabel(ib.sku) : "", to: m.bandwidthLabel(d.sku) }));
      }
      if (d.lineType === "Continue") items.push(t("requirements.continue", { site: name, bandwidth: m.bandwidthLabel(d.sku) }));
      if (d.backup) items.push(t("requirements.resilience", { site: name }));
      if (d.ddos) items.push(t("requirements.ddos", { site: name }));
      if (d.ipBlocks > 0) items.push(t("requirements.ipBlocks", { count: d.ipBlocks, site: name }));
    }
  }
  const sdw = active.filter((x) => x.sdwan);
  if (sdw.length) {
    const hub = sdw.find((x) => x.isHub);
    items.push(t("requirements.network", { count: sdw.length, hub: hub ? m.siteName(hub.id) : "" }));
    const sec = sdw.filter((x) => x.sdwan?.security).length;
    if (sec) items.push(t("requirements.security", { count: sec }));
  }
  for (const site of active.filter((x) => x.sip)) {
    const p = site.sip!;
    items.push(t("requirements.voice", { channels: p.channels }));
    const numbers = p.did10 * 10 + p.did100 * 100;
    if (numbers) items.push(t("requirements.numbers", { numbers }));
    if (p.portNumbers) items.push(t("requirements.porting", { count: p.portNumbers }));
  }
  items.push(t("requirements.sla", { tier: m.slaTier }));
  items.push(t("requirements.term", { term: s.term }));
  return (
    <section className="section flow" data-section="requirements">
      <H2 no={4}>{t("sections.requirements")}</H2>
      <p className="muted">{t("requirements.intro")}</p>
      <ul className="req">
        {items.map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ul>
    </section>
  );
}

function optionsFor(m: DocModel, family: "DIA" | "SDW" | "SIP"): string[] {
  const skus = new Set(m.s.lines.filter((l) => l.family === family && l.category !== "core" && l.category !== "bundle").map((l) => l.sku));
  return [...skus].filter((k) => m.itemDesc(k));
}

function Solution({ m }: { m: DocModel }) {
  const { t, s } = m;
  const diaSites = s.sites.filter((x) => x.dia && !x.sdwan);
  const sdwSites = s.sites.filter((x) => x.sdwan);
  const sipSite = s.sites.find((x) => x.sip);
  return (
    <section className="section" data-section="solution">
      <H2 no={5}>{t("sections.solution")}</H2>
      <p className="muted">{t("solution.intro")}</p>
      {m.families.map((f) => (
        <div className="service" key={f}>
          <h3>{m.familyName(f)}</h3>
          <p>{m.familyDesc(f)}</p>
          {optionsFor(m, f).length ? (
            <>
              <div className="small muted" style={{ marginBottom: "1.5mm" }}>
                {t("solution.options")}
              </div>
              {optionsFor(m, f).map((sku) => (
                <p key={sku} className="small">
                  <strong>{m.itemName(sku)}</strong>
                  <span className="tag">
                    <B className="mono">{sku}</B>
                  </span>
                  <br />
                  {m.itemDesc(sku)}
                </p>
              ))}
            </>
          ) : null}
          {f === "DIA" && diaSites.length ? (
            <div className="diagram">
              <DiaDiagram m={m} site={diaSites[0]} />
              <div className="caption">{t("solution.diagramDia")}</div>
            </div>
          ) : null}
          {f === "SDW" && sdwSites.length ? (
            <div className="diagram">
              <SdwanDiagram m={m} sites={sdwSites} />
              <div className="caption">{t("solution.diagramSdwan")}</div>
            </div>
          ) : null}
          {f === "SIP" && sipSite ? (
            <div className="diagram">
              <SipDiagram m={m} />
              <div className="caption">{t("solution.diagramSip")}</div>
            </div>
          ) : null}
        </div>
      ))}
    </section>
  );
}

function SiteSchedule({ m }: { m: DocModel }) {
  const { t, s } = m;
  return (
    <section className="section" data-section="sites">
      <H2 no={6}>{t("sections.sites")}</H2>
      <p className="muted">{t("sites.intro")}</p>
      <table>
        <thead>
          <tr>
            <th>{t("sites.colSite")}</th>
            <th>{t("sites.colAddress")}</th>
            <th>{t("sites.colCoverage")}</th>
            <th>{t("sites.colServices")}</th>
            <th>{t("sites.colBandwidth")}</th>
            <th>{t("sites.colEdge")}</th>
            <th className="r">{t("sites.colLeadTime")}</th>
          </tr>
        </thead>
        <tbody>
          {s.sites
            .filter((x) => x.dia || x.sdwan || x.sip)
            .map((site) => {
              const lt = siteLeadTime(site);
              const ib = s.installedBase.find((x) => site.installedServiceIds.includes(x.id));
              const services = [site.dia ? "DIA" : null, site.sdwan ? "SD-WAN" : null, site.sip ? "SIP" : null].filter(Boolean).join(", ");
              const bw = site.dia ? m.bandwidthLabel(site.dia.sku) : ib ? t("sites.existingUnderlay", { bandwidth: m.bandwidthLabel(ib.sku) }) : site.sdwan?.byoUnderlay ? `${site.sdwan.byoBandwidthMbps} Mbps` : "";
              return (
                <tr key={site.id}>
                  <td>
                    <strong>{m.siteName(site.id)}</strong>
                    {site.isHub && site.sdwan ? <span className="tag">{t("common.hub")}</span> : null}
                  </td>
                  <td className="small">{m.address(site)}</td>
                  <td>{site.coverage === "on-net" ? t("common.onNet") : site.coverage === "off-net" ? t("common.offNet") : t("common.unknownCoverage")}</td>
                  <td>
                    <B>{services}</B>
                  </td>
                  <td>
                    <B>{bw}</B>
                  </td>
                  <td>
                    <B>{site.sdwan?.edge ?? ""}</B>
                  </td>
                  <td className="r num">
                    <B>{lt.total}</B> {t("common.workingDays")}
                  </td>
                </tr>
              );
            })}
        </tbody>
      </table>
    </section>
  );
}

function ServiceLevels({ m }: { m: DocModel }) {
  const { t, s } = m;
  const tiers = new Set(s.sites.filter((x) => x.dia).map((x) => x.dia!.sla));
  if (tiers.size === 0) tiers.add("Standard");
  const sitesWith = (tier: string) =>
    m.join(
      s.sites
        .filter((x) => x.dia?.sla === tier)
        .map((x) => m.siteName(x.id)),
    );
  return (
    <section className="section flow" data-section="sla">
      <H2 no={7}>{t("sections.sla")}</H2>
      <p className="small muted">{t("sla.label")}</p>
      <table>
        <thead>
          <tr>
            <th>{t("sla.colTier")}</th>
            <th>{t("sla.colAvailability")}</th>
            <th>{t("sla.colRestore")}</th>
            <th>{t("sla.colSupport")}</th>
            <th>{t("sla.colMonitoring")}</th>
          </tr>
        </thead>
        <tbody>
          {[...tiers].map((tier) => (
            <tr key={tier}>
              <td>
                <strong>{tier === "Premium" ? t("sla.premium") : t("sla.standard")}</strong>
                {sitesWith(tier) ? (
                  <div className="small muted">
                    {t("sla.appliesTo")}: {sitesWith(tier)}
                  </div>
                ) : null}
              </td>
              <td className="num">
                <B>{tier === "Premium" ? "99.9%" : "99.5%"}</B>
              </td>
              <td>{tier === "Premium" ? t("sla.hours4") : t("sla.hours8")}</td>
              <td>{t("sla.support247")}</td>
              <td>{tier === "Premium" ? t("sla.monitoringPremium") : t("sla.monitoringStandard")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>{t("sla.creditsTitle")}</h3>
      <p className="small">{t("sla.creditsIntro")}</p>
      <table>
        <thead>
          <tr>
            <th>{t("sla.colTier")}</th>
            <th>{t("sla.colBand")}</th>
            <th className="r">{t("sla.colCredit")}</th>
          </tr>
        </thead>
        <tbody>
          {tiers.has("Premium") ? (
            <>
              <tr>
                <td rowSpan={4}>{t("sla.premium")}</td>
                <td>{t("sla.premiumBand1")}</td>
                <td className="r num">
                  <B>5%</B>
                </td>
              </tr>
              <tr>
                <td>{t("sla.premiumBand2")}</td>
                <td className="r num">
                  <B>10%</B>
                </td>
              </tr>
              <tr>
                <td>{t("sla.premiumBand3")}</td>
                <td className="r num">
                  <B>20%</B>
                </td>
              </tr>
              <tr>
                <td>{t("sla.cap")}</td>
                <td className="r num">
                  <B>25%</B>
                </td>
              </tr>
            </>
          ) : null}
          {tiers.has("Standard") ? (
            <>
              <tr>
                <td rowSpan={3}>{t("sla.standard")}</td>
                <td>{t("sla.standardBand1")}</td>
                <td className="r num">
                  <B>5%</B>
                </td>
              </tr>
              <tr>
                <td>{t("sla.standardBand2")}</td>
                <td className="r num">
                  <B>10%</B>
                </td>
              </tr>
              <tr>
                <td>{t("sla.cap")}</td>
                <td className="r num">
                  <B>15%</B>
                </td>
              </tr>
            </>
          ) : null}
        </tbody>
      </table>
      {s.sites.some((x) => x.sdwan) ? <p className="small">{t("sla.sdwanNote")}</p> : null}
      {s.byoNoSla ? <div className="box small">{t("sla.byoNote")}</div> : null}
      {s.sites.some((x) => x.sip) ? <p className="small">{t("sla.sipNote")}</p> : null}
    </section>
  );
}

function lineDescription(m: DocModel, l: SnapshotLine): ReactNode {
  const { t } = m;
  const showType = l.type === "Upgrade" || l.type === "Continue";
  return (
    <>
      {m.itemName(l.sku)}
      {l.category === "core" ? <span className="small muted"> ({t("commercial.termPrice", { term: m.s.term })})</span> : null}
      {showType ? <span className="tag">{t(`commercial.lineType.${l.type}`)}</span> : null}
    </>
  );
}

/** Identical lines at several sites are shown once, with the sites listed and the quantity summed. */
interface LineGroup {
  key: string;
  first: SnapshotLine;
  siteIds: (string | null)[];
  qty: number;
  amountFils: number;
  originalAmountFils: number;
}
function groupLines(lines: SnapshotLine[]): LineGroup[] {
  const groups: LineGroup[] = [];
  for (const l of lines) {
    const key = [l.sku, l.unitFils, l.type, l.waived, l.waiverReason, l.category].join("|");
    const g = groups.find((x) => x.key === key);
    if (g) {
      g.siteIds.push(l.siteId);
      g.qty += l.qty;
      g.amountFils += l.amountFils;
      g.originalAmountFils += l.originalAmountFils;
    } else groups.push({ key, first: l, siteIds: [l.siteId], qty: l.qty, amountFils: l.amountFils, originalAmountFils: l.originalAmountFils });
  }
  return groups;
}

function Commercial({ m }: { m: DocModel }) {
  const { t, s } = m;
  const rec = groupLines(s.lines.filter((l) => l.recurring));
  const nrc = groupLines(s.lines.filter((l) => !l.recurring));
  const sites = (g: LineGroup) => (g.siteIds.length > 1 ? `${g.siteIds.length} ${t("common.sites")}: ${m.join(g.siteIds.map((id) => m.siteName(id)))}` : m.siteName(g.siteIds[0]));
  const sipSite = s.sites.find((x) => x.sip);
  return (
    <section className="section" data-section="commercial">
      <H2 no={8}>{t("sections.commercial")}</H2>
      <h3 style={{ marginTop: 0 }}>{t("commercial.recurringTitle")}</h3>
      <table data-testid="recurring">
        <thead>
          <tr>
            <th>{t("commercial.colCode")}</th>
            <th>{t("commercial.colDescription")}</th>
            <th>{t("commercial.colSite")}</th>
            <th className="r">{t("commercial.colQty")}</th>
            <th className="r">{t("commercial.colUnit")}</th>
            <th className="r">{t("commercial.colAmount")}</th>
          </tr>
        </thead>
        <tbody>
          {rec.map((g) => (
            <tr key={g.key} className={g.amountFils < 0 ? "neg" : undefined}>
              <td>
                <B className="mono">{g.first.sku}</B>
              </td>
              <td>{lineDescription(m, g.first)}</td>
              <td className="small">{sites(g)}</td>
              <td className="r num">
                <B>{g.qty}</B>
              </td>
              <td className="r num">
                <B>{m.money(g.first.unitFils)}</B>
              </td>
              <td className="r num">
                <B>{m.money(g.amountFils)}</B>
              </td>
            </tr>
          ))}
          <tr className="sub">
            <td colSpan={5}>{t("commercial.subtotal")}</td>
            <td className="r num">
              <B>{m.money(s.totals.mrcSubtotal)}</B>
            </td>
          </tr>
          {s.totals.discount > 0 ? (
            <tr className="neg">
              <td colSpan={5}>{t("commercial.discount", { pct: m.pct(s.totals.discountBp) })}</td>
              <td className="r num">
                <B>{m.money(-s.totals.discount)}</B>
              </td>
            </tr>
          ) : null}
          <tr className="sub">
            <td colSpan={5}>{t("commercial.netMrc")}</td>
            <td className="r num">
              <B>{m.money(s.totals.netMrc)}</B>
            </td>
          </tr>
          <tr>
            <td colSpan={5}>{t("commercial.vat")}</td>
            <td className="r num">
              <B>{m.money(s.totals.mrcVat)}</B>
            </td>
          </tr>
          <tr className="total">
            <td colSpan={5}>{t("commercial.totalMonthly")}</td>
            <td className="r num">
              <B>{m.bhd(s.totals.mrcInclVat)}</B>
            </td>
          </tr>
        </tbody>
      </table>
      {s.totals.offnetMrc > 0 ? <p className="small muted">{t("commercial.offnetNote")}</p> : null}

      <h3>{t("commercial.oneTimeTitle")}</h3>
      <table data-testid="one-time">
        <thead>
          <tr>
            <th>{t("commercial.colCode")}</th>
            <th>{t("commercial.colDescription")}</th>
            <th>{t("commercial.colSite")}</th>
            <th className="r">{t("commercial.colQty")}</th>
            <th className="r">{t("commercial.colUnit")}</th>
            <th className="r">{t("commercial.colAmount")}</th>
          </tr>
        </thead>
        <tbody>
          {nrc.map((g) => (
            <tr key={g.key}>
              <td>
                <B className="mono">{g.first.sku}</B>
              </td>
              <td>
                {m.itemName(g.first.sku)}
                {g.first.waived ? <span className="tag">{g.first.waiverReason === "approved24" ? t("commercial.waivedApproved") : t("commercial.waivedAuto")}</span> : null}
              </td>
              <td className="small">{sites(g)}</td>
              <td className="r num">
                <B>{g.qty}</B>
              </td>
              <td className="r num">
                <B>{m.money(g.first.unitFils)}</B>
              </td>
              <td className="r num">
                {g.first.waived ? (
                  <>
                    <B className="strike">{m.money(g.originalAmountFils)}</B> <B>{m.money(0)}</B>
                  </>
                ) : (
                  <B>{m.money(g.amountFils)}</B>
                )}
              </td>
            </tr>
          ))}
          <tr className="sub">
            <td colSpan={5}>{t("commercial.nrcTotal")}</td>
            <td className="r num">
              <B>{m.money(s.totals.nrcTotal)}</B>
            </td>
          </tr>
          <tr>
            <td colSpan={5}>{t("commercial.nrcVat")}</td>
            <td className="r num">
              <B>{m.money(s.totals.nrcVat)}</B>
            </td>
          </tr>
          <tr className="total">
            <td colSpan={5}>{t("commercial.nrcInclVat")}</td>
            <td className="r num">
              <B>{m.bhd(s.totals.nrcInclVat)}</B>
            </td>
          </tr>
        </tbody>
      </table>

      <div className="box" data-testid="contract-summary">
        <h3 style={{ marginTop: 0 }}>{t("commercial.contractTitle")}</h3>
        <table className="kv" style={{ margin: 0 }}>
          <tbody>
            <tr>
              <td>{t("commercial.term")}</td>
              <td className="r">
                <B>{s.term}</B> {t("common.months")}
              </td>
            </tr>
            <tr>
              <td>{t("commercial.netMonthly")}</td>
              <td className="r num">
                <B>{m.bhd(s.totals.netMrc)}</B>
              </td>
            </tr>
            <tr>
              <td>{t("commercial.oneTime")}</td>
              <td className="r num">
                <B>{m.bhd(s.totals.nrcTotal)}</B>
              </td>
            </tr>
            <tr>
              <td>{t("commercial.tcvExVat")}</td>
              <td className="r num">
                <B>{m.bhd(s.totals.tcvExVat)}</B>
              </td>
            </tr>
            <tr>
              <td>{t("commercial.tcvVat")}</td>
              <td className="r num">
                <B>{m.bhd(s.totals.tcvVat)}</B>
              </td>
            </tr>
            <tr className="total">
              <td>{t("commercial.tcvInclVat")}</td>
              <td className="r num">
                <B>{m.bhd(s.totals.tcvInclVat)}</B>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {sipSite && s.content.includeRateCard ? (
        <div style={{ breakInside: "avoid" }}>
          <h3>{t("commercial.rateCardTitle")}</h3>
          <p className="small">{t("commercial.rateCardIntro")}</p>
          <table>
            <thead>
              <tr>
                <th>{t("commercial.colDestination")}</th>
                <th className="r">{t("commercial.colRate")}</th>
              </tr>
            </thead>
            <tbody>
              {PRICEBOOK.sipUsageRateCard.map((r) => (
                <tr key={r.key}>
                  <td>{t(`commercial.rate.${r.key}`)}</td>
                  <td className="r num">
                    {r.rateFils === null ? t("commercial.publishedRateCard") : r.rateFils === 0 ? t("commercial.free") : r.from ? t("commercial.from", { rate: m.money(r.rateFils) }) : <B>{m.money(r.rateFils)}</B>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

function Plan({ m }: { m: DocModel }) {
  const { t } = m;
  return (
    <section className="section" data-section="plan">
      <H2 no={9}>{t("sections.plan")}</H2>
      <p className="muted">{t("plan.intro")}</p>
      <div className="diagram">
        <Timeline m={m} />
      </div>
    </section>
  );
}

function Terms({ m }: { m: DocModel }) {
  const { t } = m;
  return (
    <section className="section" data-section="terms">
      <H2 no={10}>{t("sections.terms")}</H2>
      <p className="muted">{t("terms.intro")}</p>
      {m.clauses.map((c) => (
        <div className="clause" key={c.id}>
          <h3 className="clause-title">
            <span className="cid">
              <B>{c.id}</B>
            </span>
            {c.title}
          </h3>
          <div>{c.text}</div>
        </div>
      ))}
    </section>
  );
}

function Acceptance({ m, fingerprint }: { m: DocModel; fingerprint: string }) {
  const { t, s } = m;
  const block = (title: string, name = "", role = "") => (
    <div className="sigblock">
      <h3 className="sig-title">{title}</h3>
      <div className="sigline">
        <span>{t("acceptance.name")}</span>
        <span>{name}</span>
      </div>
      <div className="sigline">
        <span>{t("acceptance.title")}</span>
        <span>{role}</span>
      </div>
      <div className="sigline">
        <span>{t("acceptance.signature")}</span>
        <span />
      </div>
      <div className="sigline">
        <span>{t("acceptance.date")}</span>
        <span />
      </div>
      <div className="stamp">{t("acceptance.stamp")}</div>
    </div>
  );
  return (
    <section className="section" data-section="acceptance">
      <H2 no={11}>{t("sections.acceptance")}</H2>
      <p>{t("acceptance.intro")}</p>
      <div className="signatures">
        {block(`${t("acceptance.forCustomer")}: ${m.customerName}`)}
        {block(t("acceptance.forKalaam"))}
      </div>
      <div className="control" data-testid="document-control">
        <strong>{t("acceptance.documentControl")}</strong>
        <br />
        <B className="mono">{s.ref}</B> · {t("cover.version")} <B>{s.version}</B> · {t("footer.template")} <B>{s.versions.template}</B> · {t("footer.clauses")} <B>{s.versions.clauseLibrary}</B>
        <br />
        {t("acceptance.fingerprint")}: <B className="mono">{fingerprint.slice(0, 16)}</B> · {t("acceptance.priceBook")} <B>{s.versions.priceBook}</B>
      </div>
    </section>
  );
}

export interface ProposalDocumentProps {
  snapshot: Snapshot;
  lang: Lang;
  fingerprint: string;
  mode: "print" | "screen";
}

/**
 * The single component tree for every customer-facing proposal. The in-app preview
 * and the server-rendered PDF both render this component from the same snapshot.
 */
export function ProposalDocument({ snapshot, lang, fingerprint, mode }: ProposalDocumentProps) {
  const m = docModel(snapshot, lang);
  const { t } = m;
  const pages: ReactNode[][] = [
    [<Cover key="cover" m={m} />],
    [<Letter key="letter" m={m} />],
    [<Summary key="summary" m={m} />, <Requirements key="req" m={m} />],
    [<Solution key="solution" m={m} />],
    [<SiteSchedule key="sites" m={m} />, <ServiceLevels key="sla" m={m} />],
    [<Commercial key="commercial" m={m} />],
    [<Plan key="plan" m={m} />],
    [<Terms key="terms" m={m} />],
    [<Acceptance key="acceptance" m={m} fingerprint={fingerprint} />],
  ];
  return (
    <div className={`ktdoc ${mode}`} dir={m.ar ? "rtl" : "ltr"} lang={lang} data-template={TEMPLATES.current} data-fingerprint={fingerprint}>
      {mode === "print" ? <div className="watermark" aria-hidden="true">{t("footer.watermark")}</div> : null}
      {pages.map((content, i) => (
        <div className="page" key={i}>
          {mode === "screen" ? <div className="watermark" aria-hidden="true">{t("footer.watermark")}</div> : null}
          {content}
          {mode === "screen" ? (
            <div className="doc-footer">
              <span>
                <B>{snapshot.ref}</B> · <B>{snapshot.version}</B> · {t("footer.template")} <B>{snapshot.versions.template}</B> · {t("footer.clauses")} <B>{snapshot.versions.clauseLibrary}</B>
              </span>
              <span>{t("footer.confidential")}</span>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/** Chromium footer template. Rendered for every printed page. */
export function footerTemplate(snapshot: Snapshot, lang: Lang, fontCss: string): string {
  const m = docModel(snapshot, lang);
  const { t } = m;
  const esc = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const dir = lang === "ar" ? "rtl" : "ltr";
  const page = t("footer.page", { page: "<span class=\"pageNumber\"></span>", total: "<span class=\"totalPages\"></span>" });
  return `<style>${fontCss} .f{font-family:'IBM Plex Sans','IBM Plex Sans Arabic',sans-serif;font-size:8.5pt;color:#5b6573;width:100%;padding:0 20mm;-webkit-print-color-adjust:exact} .row{display:flex;justify-content:space-between;gap:6mm;border-top:0.5pt solid #c9d1d9;padding-top:1.5mm} .demo{margin-top:0.8mm;font-size:8.5pt;color:#8a5a00} bdi{unicode-bidi:isolate}</style>
<div class="f" dir="${dir}"><div class="row"><span><bdi>${esc(snapshot.ref)}</bdi> · ${esc(t("cover.version"))} <bdi>${esc(snapshot.version)}</bdi> · ${esc(t("footer.template"))} <bdi>${esc(snapshot.versions.template)}</bdi> · ${esc(t("footer.clauses"))} <bdi>${esc(snapshot.versions.clauseLibrary)}</bdi></span><span>${esc(t("footer.confidential"))} · <bdi>${page}</bdi></span></div><div class="demo">${esc(t("footer.demo"))}</div></div>`;
}
