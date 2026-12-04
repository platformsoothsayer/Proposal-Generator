import { expect, test } from "@playwright/test";
import { downloadPdfText, next, normalizeArabic, pdftotext, switchRole, watchConsole } from "./helpers";

test.describe.configure({ mode: "serial" });

test("Scenario A: CRM opportunity to downloaded PDF in under 2 minutes", async ({ page }) => {
  const errors = watchConsole(page);
  await page.goto("/");
  await page.getByTestId("start-OPP-2026-0412").click();
  await expect(page.getByTestId("crm-legal-name")).toContainText("Tylos Crest Capital");
  await next(page);
  await page.getByTestId("add-loc-LOC-1001-01").click();
  await expect(page.getByTestId("coverage-S1")).toContainText("On-net");
  await next(page);
  await page.getByTestId("dia-toggle-S1").click();
  await page.getByTestId("dia-sku-S1").selectOption("KT-DIA-100");
  await page.getByTestId("dia-sla-S1").selectOption("Premium");
  await page.getByTestId("dia-ddos-S1").click();
  await page.getByTestId("dia-backup-S1").click();
  await page.getByRole("button", { name: "Increase IPv4 blocks at Head Office" }).click();
  await next(page);
  await page.getByTestId("discount-input").fill("3");
  await expect(page.getByTestId("q-net-mrc")).toHaveText("BHD 1,149.692");
  await expect(page.getByTestId("q-tcv-incl")).toHaveText("BHD 45,571.796");
  await expect(page.getByTestId("no-approvals")).toBeVisible();
  await next(page);
  await next(page);
  await expect(page.getByTestId("preflight-count")).toBeVisible();
  await page.getByTestId("generate-pdf").click();
  await expect(page.getByTestId("download-en")).toBeVisible({ timeout: 60_000 });
  const seconds = Number(await page.getByTestId("active-time").getAttribute("data-seconds"));
  expect(seconds).toBeGreaterThan(0);
  expect(seconds).toBeLessThan(120);
  const { text, name } = await downloadPdfText(page, "download-en");
  expect(name).toMatch(/^KT-PRO-\d{4}-\d{5}-v1\.0-EN\.pdf$/);
  expect(text).toContain("Tylos Crest Capital");
  expect(text).toContain("41,428.912");
  expect(text).toContain("45,571.796");
  expect(text).toContain("KT-TPL-STD 3.2");
  expect(errors).toEqual([]);
});

test("Scenario B: intake, R02 block, approvals, change request, v1.1 carry-forward, PDF", async ({ page }) => {
  const errors = watchConsole(page);
  await page.goto("/intake");
  await page.getByTestId("sample-select").selectOption("B");
  await page.getByTestId("extract").click();
  await expect(page.getByTestId("engine-badge")).toContainText("Extracted by rules engine");
  await expect(page.getByTestId("field-account")).toContainText("Qalali Medical Centers");
  await page.getByTestId("use-details").click();
  await page.waitForURL(/\/proposals\/P\d+\/edit/);
  const id = /proposals\/(P\d+)/.exec(page.url())![1];

  // Sites: Budaiya is off-net
  await page.getByTestId("step-2").click();
  await expect(page.getByTestId("coverage-S6")).toContainText("Off-net");

  // R02: a managed router on an SD-WAN clinic is blocked
  await page.getByTestId("step-3").click();
  await page.getByTestId("dia-router-S2").click();
  await expect(page.getByTestId("rule-R02-S2")).toContainText("The SD-WAN edge terminates the circuit. Remove the managed router.");
  await expect(page.getByTestId("rule-R02-S2")).toHaveAttribute("data-status", "block");
  await page.getByTestId("dia-router-S2").click();
  await expect(page.getByTestId("rule-R02-S2")).toHaveCount(0);

  // 10% needs three approvals
  await page.getByTestId("step-4").click();
  await expect(page.getByTestId("discount-input")).toHaveValue("10");
  await expect(page.getByTestId("q-tcv-ex")).toHaveText("BHD 152,377.924");
  await expect(page.getByTestId("approval-chips")).toContainText("Service Delivery");
  await expect(page.getByTestId("approval-chips")).toContainText("Head of Enterprise Sales");
  await expect(page.getByTestId("approval-chips")).toContainText("Commercial Finance");
  await page.getByTestId("step-6").click();
  await page.getByTestId("submit-approval").click();
  await expect(page.getByTestId("status-badge").first()).toHaveText("Awaiting approval");
  await expect(page.getByTestId("stopwatch")).toContainText("Paused, awaiting approval");

  // Service Delivery approves
  await switchRole(page, "service-delivery");
  await page.goto("/approvals");
  const item = page.getByTestId(`approval-item-${id}`);
  await item.getByTestId("approval-comment").fill("Feasible via partner last mile, 45 working days.");
  await item.getByTestId("approve").click();
  await expect(page.getByTestId(`approval-item-${id}`)).toHaveCount(0);

  // Head of Enterprise Sales requests changes
  await switchRole(page, "head-enterprise-sales");
  await page.getByTestId(`approval-item-${id}`).getByTestId("approval-comment").fill("Approve up to 8% given the 36-month term.");
  await page.getByTestId(`approval-item-${id}`).getByTestId("request-changes").click();

  // Account manager revises to 8% as v1.1
  await switchRole(page, "account-manager");
  await page.goto(`/proposals/${id}/edit?step=4`);
  await page.getByTestId("revise").click();
  await page.getByTestId("discount-input").fill("8");
  await expect(page.getByTestId("q-tcv-ex")).toHaveText("BHD 155,595.244");
  await page.getByTestId("step-6").click();
  await page.getByTestId("submit-approval").click();
  await expect(page.getByTestId("version-label")).toHaveText("v1.1");

  // Carry-forward, then the remaining approvals
  await switchRole(page, "head-enterprise-sales");
  await page.goto("/approvals");
  const v11 = page.getByTestId(`approval-item-${id}`);
  await expect(v11.getByTestId("chain-service-delivery")).toHaveAttribute("data-state", "carried");
  await expect(v11).toContainText("Discount");
  await v11.getByTestId("approve").click();
  await switchRole(page, "commercial-finance");
  await expect(page.getByTestId(`approval-item-${id}`).getByTestId("inbox-margin")).toContainText("42");
  await page.getByTestId(`approval-item-${id}`).getByTestId("approve").click();

  // Generate
  await switchRole(page, "account-manager");
  await page.goto(`/proposals/${id}/edit?step=6`);
  await page.getByTestId("generate-pdf").click();
  await expect(page.getByTestId("download-en")).toBeVisible({ timeout: 60_000 });
  const { text } = await downloadPdfText(page, "download-en");
  expect(text).toContain("155,595.244");
  expect(text).toContain("171,154.772");
  expect(text).toContain("Qalali Medical Centers");

  // Version diff
  await page.goto(`/proposals/${id}?tab=versions`);
  await expect(page.getByTestId("version-diff")).toContainText("10%");
  await expect(page.getByTestId("version-diff")).toContainText("8%");
  expect(errors).toEqual([]);
});

test("Scenario C: renewal prompt, upgrade, SIP, Arabic and English PDFs", async ({ page }) => {
  const errors = watchConsole(page);
  await page.goto("/");
  await page.getByTestId("start-OPP-2026-0420").click();
  await page.getByTestId("renewal-prompt-IB-1003-01").click();
  await page.getByTestId("renew-S1").click();
  await page.getByTestId("dia-sku-S1").selectOption("KT-DIA-200");
  await page.getByTestId("dia-sla-S1").selectOption("Premium");
  await page.getByTestId("sip-toggle-S1").click();
  await page.getByRole("button", { name: "Increase SIP channels at Sadaf Coast Juffair" }).click();
  await page.getByRole("button", { name: "Increase SIP channels at Sadaf Coast Juffair" }).click();
  await page.getByRole("button", { name: "Increase 100-number blocks at Sadaf Coast Juffair" }).click();
  await page.getByTestId("sip-port-S1").fill("40");
  await expect(page.getByTestId("rule-R20-S1")).toHaveCount(0);
  await next(page);
  await page.getByTestId("term").getByRole("radio", { name: "24 months" }).click();
  await page.getByTestId("discount-input").fill("5");
  await expect(page.getByTestId("q-tcv-incl")).toHaveText("BHD 46,259.128");
  await expect(page.getByTestId("no-approvals")).toBeVisible();
  await next(page);
  await page.getByTestId("output-language").getByRole("radio", { name: "Both" }).click();
  await next(page);
  await page.getByTestId("generate-pdf").click();
  await expect(page.getByTestId("download-ar")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId("download-en")).toBeVisible({ timeout: 60_000 });
  const ar = await downloadPdfText(page, "download-ar");
  expect(ar.name).toMatch(/-AR\.pdf$/);
  expect(ar.text).toContain("46,259.128");
  expect(normalizeArabic(await pdftotext(ar.path))).toContain("فنادق ومساكن ساحل الصدف ذ.م.م");
  const en = await downloadPdfText(page, "download-en");
  expect(en.text).toContain("46,259.128");
  expect(en.text).toContain("Sadaf Coast Hotels and Residences");
  const seconds = Number(await page.getByTestId("active-time").getAttribute("data-seconds"));
  expect(seconds).toBeLessThan(120);
  expect(errors).toEqual([]);
});
