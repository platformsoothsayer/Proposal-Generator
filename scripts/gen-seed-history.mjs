// Generates data/seed-history.json: 40 sample proposals for the background accounts.
// Deterministic: mulberry32 with a fixed seed. Dates are stored as day offsets from "today".
import { writeFileSync } from "node:fs";

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261203);
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const between = (a, b) => a + Math.floor(rnd() * (b - a + 1));

const accounts = [
  { id: "ACC-1004", name: "Aldana Grove Engineering W.L.L." },
  { id: "ACC-1005", name: "Corvane Retail Holdings B.S.C. (c)" },
  { id: "ACC-1006", name: "Pearlwater Logistics W.L.L." },
  { id: "ACC-1007", name: "Tamarind Point Education W.L.L." },
];
const titles = {
  DIA: ["Branch internet", "Head office internet upgrade", "Site internet with backup", "Warehouse internet", "Internet renewal"],
  SDW: ["Store network SD-WAN", "Branch network refresh", "Campus SD-WAN"],
  SIP: ["SIP voice for head office", "Contact center voice trunk"],
};
const statuses = [
  ...Array(15).fill("Accepted"),
  ...Array(6).fill("Lost"),
  ...Array(6).fill("Sent"),
  ...Array(3).fill("Expired"),
  ...Array(4).fill("Generated"),
  ...Array(3).fill("AwaitingApproval"),
  ...Array(3).fill("Draft"),
];
const classes = ["D1", "D2", "D3", "D4", "D5", "D6", "D7", "D8"];
const blockWeights = ["D4", "D4", "D4", "D8", "D8", "D1", "D6", "D5"];
const lostReasons = ["Price", "Chose another operator", "Project cancelled", "Budget not approved", "No decision"];
const hex = () => Array.from({ length: 64 }, () => "0123456789abcdef"[Math.floor(rnd() * 16)]).join("");

const out = [];
for (let i = 0; i < 40; i++) {
  const acc = accounts[i % 4];
  const status = statuses[(i * 7) % statuses.length];
  const services = pick([["DIA"], ["DIA"], ["DIA"], ["SDW", "DIA"], ["SIP"], ["DIA", "SIP"]]);
  const createdDaysAgo = ["Sent", "Generated", "AwaitingApproval", "Draft"].includes(status) ? between(2, 26) : between(30, 330);
  const term = pick([12, 24, 36, 36, 36]);
  const discountBp = pick([0, 0, 200, 300, 500, 500, 700, 800, 1000, 1200, 1500]);
  const netMrcFils = between(4, 60) * 50000 + between(0, 999);
  const nrcFils = pick([0, 40000, 150000, 250000, 400000, 720000]);
  const tcvExVatFils = netMrcFils * term + nrcFils;
  const approvals = [];
  if (discountBp > 500 && discountBp <= 1200) approvals.push("head-enterprise-sales");
  if (discountBp > 1200) approvals.push("cco", "commercial-finance");
  if (tcvExVatFils > 150000000 && !approvals.includes("commercial-finance")) approvals.push("commercial-finance");
  if (services.includes("SDW") && rnd() < 0.5) approvals.unshift("service-delivery");
  const issued = !["Draft", "AwaitingApproval"].includes(status);
  const firstPass = rnd() < 0.72;
  const blocked = firstPass ? [] : [...new Set(Array.from({ length: between(1, 2) }, () => pick(blockWeights)))];
  const activeSeconds = issued ? Math.round(between(48, 105) + (rnd() < 0.18 ? between(30, 80) : 0)) : null;
  const sentDaysAgo = ["Sent", "Accepted", "Lost", "Expired"].includes(status) ? Math.max(1, createdDaysAgo - between(0, 3)) : null;
  const closeDays = between(6, 34);
  const qaSampled = issued && rnd() < 0.6;
  const qaDefects = qaSampled && rnd() < 0.06 ? [pick(classes)] : [];
  out.push({
    id: `H${String(i + 1).padStart(3, "0")}`,
    seq: 101 + i,
    accountId: acc.id,
    customer: acc.name,
    title: pick(titles[services[0]]),
    services,
    status,
    createdDaysAgo,
    term,
    discountBp,
    netMrcFils,
    nrcFils,
    tcvExVatFils,
    approvals,
    approvalHours: approvals.map(() => Math.round((0.6 + rnd() * 5.4) * 10) / 10),
    activeSeconds,
    firstPreflightBlocked: blocked,
    templateVersion: issued ? (createdDaysAgo < 80 ? "KT-TPL-STD 3.2" : createdDaysAgo < 215 ? "KT-TPL-STD 3.1" : "KT-TPL-STD 3.0") : null,
    sentDaysAgo,
    closedDaysAgo: ["Accepted", "Lost"].includes(status) && sentDaysAgo !== null ? Math.max(0, sentDaysAgo - closeDays) : null,
    lostReason: status === "Lost" ? pick(lostReasons) : null,
    qaSampled,
    qaDefects,
    versions: approvals.length && rnd() < 0.35 ? 2 : 1,
    fingerprint: issued ? hex() : null,
  });
}
out.sort((a, b) => b.createdDaysAgo - a.createdDaysAgo).forEach((h, i) => {
  h.seq = 101 + i;
});
writeFileSync(new URL("../data/seed-history.json", import.meta.url), JSON.stringify({ seed: 20261203, generator: "scripts/gen-seed-history.mjs", sample: true, proposals: out }, null, 2) + "\n");
console.log(`Wrote ${out.length} sample proposals`);
