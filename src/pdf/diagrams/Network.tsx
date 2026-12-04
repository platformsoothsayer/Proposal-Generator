import type { DocModel, SnapshotSite } from "../model";

const INK = "#3b4450";
const PRIMARY = "#0d3b66";
const ACCENT = "#0e7c86";
const BAND = "#f1f4f7";

function Node({ x, y, w, h, label, sub, strong, rtl }: { x: number; y: number; w: number; h: number; label: string; sub?: string; strong?: boolean; rtl: boolean }) {
  return (
    <g>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={4} fill={strong ? PRIMARY : BAND} stroke={strong ? PRIMARY : "#aab4bf"} strokeWidth={1} />
      <text x={x} y={sub ? y - 3 : y + 4} textAnchor="middle" fontSize={11} fontWeight={600} fill={strong ? "#fff" : "#14181d"} direction={rtl ? "rtl" : "ltr"}>
        {label}
      </text>
      {sub ? (
        <text x={x} y={y + 12} textAnchor="middle" fontSize={9.5} fill={strong ? "#e6eef6" : INK} direction={rtl ? "rtl" : "ltr"}>
          {sub}
        </text>
      ) : null}
    </g>
  );
}

function Link({ x1, y1, x2, y2, dashed, label, rtl, color = INK }: { x1: number; y1: number; x2: number; y2: number; dashed?: boolean; label?: string; rtl: boolean; color?: string }) {
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={dashed ? 1.4 : 2} strokeDasharray={dashed ? "5 4" : undefined} />
      {label ? (
        <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 6} textAnchor="middle" fontSize={9.5} fill={INK} direction={rtl ? "rtl" : "ltr"}>
          {label}
        </text>
      ) : null}
    </g>
  );
}

/** DIA: site to Kalaam network to internet, backup path dashed. Mirrored for Arabic. */
export function DiaDiagram({ m, site }: { m: DocModel; site: SnapshotSite }) {
  const W = 640;
  const X = (x: number) => (m.ar ? W - x : x);
  const d = site.dia!;
  return (
    <svg viewBox={`0 0 ${W} 170`} role="img" aria-label={m.t("solution.diagramDia")}>
      <Node x={X(95)} y={70} w={150} h={50} label={m.siteName(site.id)} sub={m.bandwidthLabel(d.sku)} rtl={m.ar} />
      <Node x={X(320)} y={70} w={160} h={50} label={m.t("solution.kalaamNetwork")} sub="24x7 NOC" strong rtl={m.ar} />
      <Node x={X(545)} y={70} w={130} h={50} label={m.t("solution.internet")} rtl={m.ar} />
      <Link x1={X(170)} y1={70} x2={X(240)} y2={70} label={site.coverage === "off-net" ? m.t("solution.offNetLink") : m.t("solution.fiber")} dashed={site.coverage === "off-net"} rtl={m.ar} color={PRIMARY} />
      <Link x1={X(400)} y1={70} x2={X(480)} y2={70} rtl={m.ar} color={PRIMARY} />
      {d.backup ? (
        <g>
          <path d={`M ${X(95)} 95 L ${X(95)} 140 L ${X(320)} 140 L ${X(320)} 95`} fill="none" stroke={ACCENT} strokeWidth={1.4} strokeDasharray="5 4" />
          <text x={X(207)} y={156} textAnchor="middle" fontSize={9.5} fill={ACCENT} direction={m.ar ? "rtl" : "ltr"}>
            {m.t("solution.backup5g")}
          </text>
        </g>
      ) : null}
    </svg>
  );
}

/** SD-WAN: hub in the center, branches around it, off-net links dashed and labelled. */
export function SdwanDiagram({ m, sites }: { m: DocModel; sites: SnapshotSite[] }) {
  const W = 640;
  const H = 330;
  const cx = W / 2;
  const cy = H / 2 + 5;
  const hub = sites.find((s) => s.isHub) ?? sites[0];
  const branches = sites.filter((s) => s !== hub);
  const r = 125;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={m.t("solution.diagramSdwan")}>
      <Node x={cx} y={22} w={170} h={30} label={m.t("solution.orchestrator")} rtl={m.ar} />
      <line x1={cx} y1={37} x2={cx} y2={cy - 26} stroke={ACCENT} strokeWidth={1.2} strokeDasharray="2 3" />
      {branches.map((b, i) => {
        const angle = Math.PI / 2 + ((i + 0.5) / branches.length) * 2 * Math.PI;
        const dir = m.ar ? -1 : 1;
        const bx = cx + dir * Math.cos(angle) * r * 1.85;
        const by = cy + Math.sin(angle) * r * 0.95;
        const off = b.coverage === "off-net";
        return (
          <g key={b.id}>
            <Link x1={cx} y1={cy} x2={bx} y2={by} dashed={off} rtl={m.ar} color={off ? ACCENT : PRIMARY} />
            {off ? (
              <text x={(cx + bx) / 2} y={(cy + by) / 2 - 5} textAnchor="middle" fontSize={9} fill={ACCENT} direction={m.ar ? "rtl" : "ltr"}>
                {m.t("solution.offNetLink")}
              </text>
            ) : null}
            <Node x={bx} y={by} w={128} h={38} label={m.siteName(b.id)} sub={`${m.t("common.branch")} ${b.sdwan?.edge ?? ""}`} rtl={m.ar} />
          </g>
        );
      })}
      <Node x={cx} y={cy} w={150} h={46} label={m.siteName(hub.id)} sub={`${m.t("common.hub")} ${hub.sdwan?.edge ?? ""}`} strong rtl={m.ar} />
    </svg>
  );
}

/** SIP: PBX to SIP trunk to Kalaam voice network to the public network. */
export function SipDiagram({ m }: { m: DocModel }) {
  const W = 640;
  const X = (x: number) => (m.ar ? W - x : x);
  const nodes = [
    { x: 80, label: m.t("solution.pbx") },
    { x: 240, label: m.t("solution.sipTrunk"), strong: true },
    { x: 400, label: m.t("solution.voiceNetwork"), strong: true },
    { x: 560, label: m.t("solution.pstn") },
  ];
  return (
    <svg viewBox={`0 0 ${W} 110`} role="img" aria-label={m.t("solution.diagramSip")}>
      {nodes.slice(0, -1).map((n, i) => (
        <Link key={i} x1={X(n.x + 62)} y1={55} x2={X(nodes[i + 1].x - 62)} y2={55} rtl={m.ar} color={PRIMARY} />
      ))}
      {nodes.map((n) => (
        <Node key={n.x} x={X(n.x)} y={55} w={124} h={44} label={n.label} strong={n.strong} rtl={m.ar} />
      ))}
    </svg>
  );
}
