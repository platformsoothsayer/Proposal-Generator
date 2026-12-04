import { COVERAGE } from "../data";
import { emptyConfig, type ExtractedField, type IntakeConfig } from "./schema";

const NUM_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

/** Deterministic English parser: keywords and regular expressions. */
export function parseEnglish(text: string): { config: IntakeConfig; fields: ExtractedField[] } {
  const c = emptyConfig();
  const fields: ExtractedField[] = [];
  const add = (key: string, label: string, value: string, confidence: number, phrase: string) => fields.push({ key, label, value, confidence, phrase });
  const find = (re: RegExp) => re.exec(text);

  const bw = find(/(\d+(?:\.\d+)?)\s*(gbps|mbps|mb\/s|megabits?)/i);
  if (bw) {
    c.bandwidthMbps = Math.round(Number(bw[1]) * (/g/i.test(bw[2]) ? 1000 : 1));
    add("bandwidth", "Bandwidth", `${c.bandwidthMbps} Mbps`, 0.95, bw[0]);
  }
  const sdwan = find(/sd-?wan|one (secure )?network|single console|connect our [^.]*?(clinics|branches|sites|offices|stores)/i);
  const sip = find(/\bsip\b|concurrent calls|voice (lines|trunk)|\bpbx\b/i);
  const dia = find(/dedicated internet|internet line|internet access|\bdia\b/i);
  if (sdwan) {
    c.services.push("SDW");
    add("service-sdw", "Service", "Managed SD-WAN", 0.85, sdwan[0]);
  }
  if (dia || (sdwan && bw)) {
    c.services.push("DIA");
    add("service-dia", "Service", sdwan ? "Managed DIA as SD-WAN underlay" : "Managed Dedicated Internet Access", dia ? 0.9 : 0.7, dia ? dia[0] : bw![0]);
  }
  if (sip) {
    c.services.push("SIP");
    add("service-sip", "Service", "SIP Trunk", 0.9, sip[0]);
  }
  const prem = find(/best uptime|highest (availability|uptime|service level)|premium (sla|service)|99\.9/i);
  if (prem) {
    c.premiumSla = true;
    add("sla", "Service level", "Premium SLA", 0.8, prem[0]);
  }
  const ddos = find(/ddos|denial[- ]of[- ]service/i);
  if (ddos) {
    c.ddos = true;
    add("ddos", "Security", "DDoS protection", 0.95, ddos[0]);
  }
  const sec = find(/firewall|intrusion|web filtering|security at every site/i);
  if (sec) {
    c.security = true;
    add("security", "Security", "Integrated security (firewall, IPS, web filtering)", 0.85, sec[0]);
  }
  const bkp = find(/backup (connection|link|line)|back-up|failover|in case the fiber goes down/i);
  if (bkp) {
    c.backup = true;
    add("backup", "Resilience", "5G wireless backup", 0.85, bkp[0]);
  }
  const block = find(/block\s+(\d{3,4})/i);
  if (block) {
    c.block = block[1];
    add("block", "Block", block[1], 0.95, block[0]);
  }
  const areas = COVERAGE.areas.map((a) => a.en).filter((a) => new RegExp(`\\b${a.replace(/ /g, "\\s+")}\\b`, "i").test(text));
  if (areas.length) {
    c.siteAreas = areas;
    const firstIdx = Math.min(...areas.map((a) => text.toLowerCase().indexOf(a.toLowerCase())));
    const lastArea = areas.reduce((m, a) => (text.toLowerCase().indexOf(a.toLowerCase()) > text.toLowerCase().indexOf(m.toLowerCase()) ? a : m), areas[0]);
    const lastIdx = text.toLowerCase().indexOf(lastArea.toLowerCase()) + lastArea.length;
    add("areas", "Site areas", areas.join(", "), 0.9, text.slice(firstIdx, lastIdx));
  }
  const count = find(/\b(one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+(clinics|branches|sites|offices|stores)\b/i);
  if (count) {
    const n = NUM_WORDS[count[1].toLowerCase()] ?? Number(count[1]);
    const hq = /head office|headquarters|\bhq\b/i.test(text) ? 1 : 0;
    c.siteCount = n + hq;
    add("sites", "Number of sites", `${c.siteCount}${hq ? " (head office plus " + n + ")" : ""}`, 0.85, count[0]);
  } else if (areas.length || block) {
    c.siteCount = Math.max(1, sdwan ? areas.length : 1);
  }
  const years = find(/(\d+|one|two|three)[- ]?years?\b/i);
  const months = find(/(12|24|36)[- ]?months?/i);
  if (years) {
    const y = NUM_WORDS[years[1].toLowerCase()] ?? Number(years[1]);
    if ([1, 2, 3].includes(y)) {
      c.termMonths = (y * 12) as 12 | 24 | 36;
      add("term", "Term", `${c.termMonths} months`, 0.9, years[0]);
    }
  } else if (months) {
    c.termMonths = Number(months[1]) as 12 | 24 | 36;
    add("term", "Term", `${c.termMonths} months`, 0.95, months[0]);
  }
  const ch = find(/(\d+)\s*(concurrent (calls|channels)|channels)/i);
  if (ch) {
    c.channels = Number(ch[1]);
    add("channels", "SIP channels", ch[1], 0.95, ch[0]);
  }
  const port = find(/port(?:ing)?\s+(?:of\s+)?(\d+)|(\d+)\s+(?:existing\s+)?numbers?\s+(?:to be )?ported/i);
  if (port) {
    c.portNumbers = Number(port[1] ?? port[2]);
    add("porting", "Numbers to port", String(c.portNumbers), 0.9, port[0]);
  }
  const did = find(/new (block of )?numbers|number block|direct dial/i);
  if (did) {
    c.didBlock = true;
    add("did", "Number block", "1 block of 100 direct dial numbers", 0.7, did[0]);
  }
  const disc = find(/(\d+(?:\.\d+)?)\s*%\s*(below list|off|discount)/i);
  if (disc) {
    c.discountPct = Number(disc[1]);
    add("discount", "Requested discount", `${disc[1]}%`, 0.9, disc[0]);
  }
  const lang = find(/in arabic|arabic version/i);
  c.outputLanguage = lang ? "ar" : "en";
  add("language", "Output language", lang ? "Arabic" : "English", lang ? 0.9 : 0.6, lang ? lang[0] : "");
  const ren = find(/renew(al)?|current contract/i);
  if (ren) {
    c.renewal = true;
    add("renewal", "Renewal", "Renew existing service", 0.8, ren[0]);
  }
  const up = find(/upgrade|increase (the )?(speed|bandwidth)/i);
  if (up) {
    c.upgrade = true;
    add("upgrade", "Upgrade", "Bandwidth upgrade", 0.8, up[0]);
  }
  return { config: c, fields };
}
