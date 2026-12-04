/** All money is integer fils. 1 BHD = 1,000 fils. */
export const FILS_PER_BHD = 1000;
export const BP = 10000;

/**
 * The single rounding function of the engine: round half up to the nearest integer.
 * Inputs must be integers. Negative values round symmetrically (half away from zero)
 * so that a negative line equals minus the positive line.
 */
export function roundHalfUp(numerator: number, denominator: number): number {
  if (!Number.isSafeInteger(numerator) || !Number.isSafeInteger(denominator) || denominator <= 0) {
    throw new Error(`roundHalfUp expects safe integers, got ${numerator}/${denominator}`);
  }
  if (numerator < 0) return -roundHalfUp(-numerator, denominator);
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

/** Apply a rate in basis points (1500 = 15%) to an amount in fils, rounded half up. */
export function applyBp(fils: number, rateBp: number): number {
  return roundHalfUp(fils * rateBp, BP);
}

export function assertFils(value: number, label = "amount"): number {
  if (!Number.isSafeInteger(value)) throw new Error(`${label} must be integer fils, got ${value}`);
  return value;
}

function group(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/** 1149692 -> "1,149.692". Negative values use a leading hyphen-minus. */
export function formatAmount(fils: number): string {
  assertFils(fils);
  const neg = fils < 0;
  const abs = Math.abs(fils);
  const whole = Math.floor(abs / FILS_PER_BHD);
  const frac = String(abs % FILS_PER_BHD).padStart(3, "0");
  return `${neg ? "-" : ""}${group(String(whole))}.${frac}`;
}

/** "BHD 1,149.692" in English, "1,149.692 د.ب" in Arabic (Western digits). */
export function formatBhd(fils: number, lang: "en" | "ar" = "en"): string {
  return lang === "ar" ? `${formatAmount(fils)} د.ب` : `BHD ${formatAmount(fils)}`;
}

/** 300 -> "3%", 750 -> "7.5%", 1050 -> "10.5%" */
export function formatBp(bp: number): string {
  const whole = Math.floor(bp / 100);
  const rest = bp % 100;
  if (rest === 0) return `${whole}%`;
  const s = (rest / 100).toFixed(2).slice(1).replace(/0+$/, "");
  return `${whole}${s}%`;
}

/** Fixed one-decimal display, used on the discount scale: 500 -> "5.0%". */
export function formatBp1(bp: number): string {
  return `${Math.floor(bp / 100)}.${Math.floor((bp % 100) / 10)}%`;
}
