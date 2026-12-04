/** Date helpers that work on ISO calendar dates (YYYY-MM-DD) in UTC, so results are deterministic. */
export function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
export function todayIso(now: Date = new Date()): string {
  return isoDate(now);
}
export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return isoDate(d);
}
export function diffDays(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86400000);
}
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
/** "4 December 2026" or "4 ديسمبر 2026" with Western digits. */
export function longDate(iso: string, lang: "en" | "ar" = "en"): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${(lang === "ar" ? MONTHS_AR : MONTHS)[m - 1]} ${y}`;
}
export function shortDateTime(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
