import { siteLeadTime, type DocModel } from "../model";

/** Implementation timeline: one row per site, bars in standard working days. Mirrored for Arabic. */
export function Timeline({ m }: { m: DocModel }) {
  const sites = m.s.sites.filter((s) => s.dia || s.sdwan || s.sip);
  const survey = 3;
  const rows = sites.map((s) => ({ site: s, lt: siteLeadTime(s) }));
  const maxDays = Math.max(20, ...rows.map((r) => survey + r.lt.total));
  const W = 640;
  const labelW = 150;
  const chartW = W - labelW - 20;
  const rowH = 30;
  const H = 40 + rows.length * rowH + 30;
  const scale = (d: number) => (d / maxDays) * chartW;
  const X = (x: number, w = 0) => (m.ar ? W - x - w : x);
  const ticks: number[] = [];
  const step = maxDays > 50 ? 10 : 5;
  for (let d = 0; d <= maxDays; d += step) ticks.push(d);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={m.t("sections.plan")}>
      {ticks.map((d) => (
        <g key={d}>
          <line x1={X(labelW + scale(d))} y1={28} x2={X(labelW + scale(d))} y2={H - 26} stroke="#e1e6eb" />
          <text x={X(labelW + scale(d))} y={20} fontSize={9} textAnchor="middle" fill="#5b6573">
            {d}
          </text>
        </g>
      ))}
      {rows.map(({ site, lt }, i) => {
        const y = 36 + i * rowH;
        const bars: { from: number; len: number; color: string; label: string }[] = [{ from: 0, len: survey, color: "#aab4bf", label: m.t("plan.milestoneSurvey") }];
        if (lt.kind === "new") bars.push({ from: survey, len: lt.access, color: "#0d3b66", label: m.t("plan.milestoneAccess") });
        if (lt.kind === "upgrade") bars.push({ from: survey, len: lt.access, color: "#0d3b66", label: m.t("plan.milestoneUpgrade") });
        const ovStart = survey + lt.access;
        if (site.sdwan) bars.push({ from: ovStart, len: 15, color: "#0e7c86", label: m.t("plan.milestoneSdwan") });
        if (site.sip) bars.push({ from: ovStart, len: site.sip.portNumbers > 0 ? 15 : 10, color: "#0e7c86", label: site.sip.portNumbers > 0 ? m.t("plan.milestonePorting") : m.t("plan.milestoneSip") });
        return (
          <g key={site.id}>
            <text x={m.ar ? W - 4 : 4} y={y + 14} fontSize={10.5} fontWeight={600} fill="#14181d" textAnchor="start" direction={m.ar ? "rtl" : "ltr"}>
              {m.siteName(site.id)}
            </text>
            {bars.map((b, j) => (
              <g key={j}>
                <rect x={X(labelW + scale(b.from), scale(b.len))} y={y + 3} width={Math.max(2, scale(b.len))} height={16} rx={2} fill={b.color} />
                {scale(b.len) > 46 ? (
                  <text x={X(labelW + scale(b.from) + scale(b.len) / 2)} y={y + 14.5} fontSize={8.5} fill="#fff" textAnchor="middle" direction={m.ar ? "rtl" : "ltr"}>
                    {b.label}
                  </text>
                ) : null}
              </g>
            ))}
            {lt.kind === "continue" && !site.sdwan && !site.sip ? (
              <text x={X(labelW + scale(survey) + 4)} y={y + 14} fontSize={9} fill="#5b6573" direction={m.ar ? "rtl" : "ltr"}>
                {m.t("plan.milestoneContinue")}
              </text>
            ) : null}
          </g>
        );
      })}
      <text x={X(labelW + chartW / 2)} y={H - 8} fontSize={9.5} textAnchor="middle" fill="#5b6573" direction={m.ar ? "rtl" : "ltr"}>
        {m.t("plan.days")}
      </text>
    </svg>
  );
}
