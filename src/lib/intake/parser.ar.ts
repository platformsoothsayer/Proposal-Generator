import { COVERAGE } from "../data";
import { emptyConfig, type ExtractedField, type IntakeConfig } from "./schema";

/** Deterministic Arabic parser: keywords and regular expressions on Modern Standard Arabic business email. */
export function parseArabic(text: string): { config: IntakeConfig; fields: ExtractedField[] } {
  const c = emptyConfig();
  const fields: ExtractedField[] = [];
  const add = (key: string, label: string, value: string, confidence: number, phrase: string) => fields.push({ key, label, value, confidence, phrase });
  const find = (re: RegExp) => re.exec(text);
  const toWestern = (s: string) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

  // Bandwidth: "رفع السرعة إلى 200 ميجابت" is the target, "بسرعة 50 ميجابت" the current service.
  const target = find(/(?:رفع السرعة|زيادة السرعة|ترقية السرعة)\s*(?:إلى|الى)\s*([0-9٠-٩]+)\s*(?:ميجابت|ميغابت)/);
  const all = [...text.matchAll(/([0-9٠-٩]+)\s*(?:ميجابت|ميغابت)/g)];
  if (target) {
    c.bandwidthMbps = Number(toWestern(target[1]));
    c.upgrade = true;
    add("bandwidth", "Bandwidth", `${c.bandwidthMbps} Mbps (upgrade)`, 0.95, target[0]);
    const current = all.find((m) => m[0] !== target[0] && !target[0].includes(m[0]));
    if (current) {
      c.currentBandwidthMbps = Number(toWestern(current[1]));
      add("currentBandwidth", "Current bandwidth", `${c.currentBandwidthMbps} Mbps`, 0.85, current[0]);
    }
    add("upgrade", "Upgrade", "Bandwidth upgrade", 0.9, target[0].split(/\s+/).slice(0, 2).join(" "));
  } else if (all.length) {
    c.bandwidthMbps = Number(toWestern(all[0][1]));
    add("bandwidth", "Bandwidth", `${c.bandwidthMbps} Mbps`, 0.9, all[0][0]);
  }
  const dia = find(/الإنترنت المخصص|انترنت مخصص|إنترنت مخصص/);
  if (dia || c.bandwidthMbps) {
    c.services.push("DIA");
    add("service-dia", "Service", "Managed Dedicated Internet Access", dia ? 0.9 : 0.7, dia ? dia[0] : "ميجابت");
  }
  const sdw = find(/SD-?WAN|شبكة (واحدة )?آمنة|ربط (المقر|الفروع)/i);
  if (sdw) {
    c.services.push("SDW");
    add("service-sdw", "Service", "Managed SD-WAN", 0.85, sdw[0]);
  }
  const sip = find(/خط\s*SIP|\bSIP\b|مكالمة متزامنة|مقسم/i);
  if (sip) {
    c.services.push("SIP");
    add("service-sip", "Service", "SIP Trunk", 0.9, sip[0]);
  }
  const prem = find(/أعلى مستوى(?: من ضمان الخدمة)?|ضمان الخدمة/);
  if (prem) {
    c.premiumSla = true;
    add("sla", "Service level", "Premium SLA", 0.85, prem[0]);
  }
  const ddos = find(/DDoS|هجمات حجب الخدمة/i);
  if (ddos) {
    c.ddos = true;
    add("ddos", "Security", "DDoS protection", 0.9, ddos[0]);
  }
  const sec = find(/جدار (حماية|ناري)|الحماية الأمنية/);
  if (sec) {
    c.security = true;
    add("security", "Security", "Integrated security", 0.85, sec[0]);
  }
  const bkp = find(/اتصال احتياطي|خط احتياطي|مسار احتياطي/);
  if (bkp) {
    c.backup = true;
    add("backup", "Resilience", "5G wireless backup", 0.85, bkp[0]);
  }
  // Term: سنتين (24), ثلاث سنوات (36), سنة (12)
  const t24 = find(/سنتين|سنتان|عامين/);
  const t36 = find(/ثلاث سنوات|ثلاثة أعوام|3 سنوات/);
  const t12 = find(/(?:^|[\s،.])(سنة|عام) واحدة?|لمدة سنة(?:[\s،.]|$)/);
  const term = t36 ? { m: 36, p: t36[0] } : t24 ? { m: 24, p: t24[0] } : t12 ? { m: 12, p: t12[0].trim() } : null;
  if (term) {
    c.termMonths = term.m as 12 | 24 | 36;
    add("term", "Term", `${term.m} months`, 0.95, term.p);
  }
  const ch = find(/([0-9٠-٩]+)\s*مكالمة متزامنة/);
  if (ch) {
    c.channels = Number(toWestern(ch[1]));
    add("channels", "SIP channels", String(c.channels), 0.95, ch[0]);
  }
  const port = find(/نقل\s*([0-9٠-٩]+)\s*(?:رقماً|رقما|رقم|أرقام)/);
  if (port) {
    c.portNumbers = Number(toWestern(port[1]));
    add("porting", "Numbers to port", String(c.portNumbers), 0.95, port[0]);
  }
  const did = find(/مجموعة أرقام/);
  if (did) {
    c.didBlock = true;
    add("did", "Number block", "1 block of 100 direct dial numbers", 0.75, did[0]);
  }
  const ren = find(/تجديد(?: العقد)?/);
  if (ren) {
    c.renewal = true;
    add("renewal", "Renewal", "Renew existing service", 0.9, ren[0]);
  }
  const disc = find(/خصم\s*([0-9٠-٩]+)\s*%|([0-9٠-٩]+)\s*%\s*(?:خصم|أقل)/);
  if (disc) {
    c.discountPct = Number(toWestern(disc[1] ?? disc[2]));
    add("discount", "Requested discount", `${c.discountPct}%`, 0.9, disc[0]);
  }
  const areas = COVERAGE.areas.filter((a) => text.includes(a.ar)).map((a) => a.en);
  if (areas.length) {
    c.siteAreas = areas;
    add("areas", "Site areas", areas.join(", "), 0.85, COVERAGE.areas.find((a) => a.en === areas[0])!.ar);
  }
  const block = find(/مجمع\s*([0-9٠-٩]{3,4})/);
  if (block) {
    c.block = toWestern(block[1]);
    add("block", "Block", c.block, 0.95, block[0]);
  }
  const lang = find(/باللغة العربية/);
  c.outputLanguage = lang ? "ar" : "ar";
  add("language", "Output language", "Arabic", lang ? 0.95 : 0.6, lang ? lang[0] : "");
  c.siteCount = Math.max(1, areas.length || 1);
  return { config: c, fields };
}
