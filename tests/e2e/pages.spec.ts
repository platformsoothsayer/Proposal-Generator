import { expect, test } from "@playwright/test";
import { switchRole, watchConsole } from "./helpers";

const PAGES = ["/", "/proposals", "/proposals/new", "/approvals", "/analytics", "/readiness", "/scope", "/help", "/intake", "/admin/products", "/admin/pricebook", "/admin/matrix", "/admin/rules", "/admin/clauses", "/admin/templates", "/proposals/H001"];
const ROLES = ["account-manager", "head-enterprise-sales", "cco", "commercial-finance", "service-delivery", "legal", "sales-operations"];

test("every page renders for every role without console errors", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = watchConsole(page);
  await page.goto("/");
  for (const role of ROLES) {
    await switchRole(page, role);
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator("main h1").first()).toBeVisible();
      await expect(page.locator("main")).not.toContainText("Application error");
    }
  }
  expect(errors).toEqual([]);
});

const SHOW_ME: [string, RegExp, string][] = [
  ["P1", /\/proposals\/new$/, "opportunity-picker"],
  ["P2", /\/proposals\/P\d+\/edit\?step=6/, "preflight-count"],
  ["P3", /\/analytics$/, "tile-c1"],
  ["P4", /\/admin\/templates$/, "templates-table"],
  ["S1", /\/admin\/templates$/, "templates-table"],
  ["S2", /\/proposals\/P\d+\/edit\?step=3/, "site-card-S1"],
  ["S3", /\/proposals\/P\d+\/edit\?step=1/, "crm-legal-name"],
  ["S4", /\/proposals\/P\d+\/edit\?step=5/, "document-preview"],
  ["S5", /\/proposals\/P\d+\?tab=versions/, "version-diff"],
  ["O1", /:\d+\/$|\.app\/$/, "recent-proposals"],
  ["O2", /\/admin\/templates$/, "templates-table"],
  ["O3", /\/proposals\/P\d+\/edit\?step=1/, "crm-legal-name"],
  ["O4", /\/proposals\/P\d+\/edit\?step=7/, "fingerprint"],
  ["O5", /\/help$/, "quick-reference"],
  ["C1", /\/analytics$/, "tile-c1"],
  ["C2", /\/proposals\/P\d+\?tab=documents/, "documents-table"],
  ["C3", /\/proposals\/P\d+\/edit\?step=6/, "preflight-count"],
  ["C4", /\/readiness$/, "signed-count"],
  ["C5", /\/analytics$/, "tile-c5"],
];

test("every Show me link on /scope lands on the right screen", async ({ page }) => {
  test.setTimeout(300_000);
  const errors = watchConsole(page);
  for (const [id, url, testId] of SHOW_ME) {
    await page.goto("/scope");
    await page.getByTestId(`showme-${id}`).click();
    await expect(page, id).toHaveURL(url);
    await expect(page.getByTestId(testId), id).toBeVisible();
  }
  // The S5 example carries the full approval history: v1.0 to v1.1 with a carried-forward approval.
  await page.goto("/scope");
  await page.getByTestId("showme-S5").click();
  await expect(page.getByTestId("version-diff")).toContainText("8%");
  expect(errors).toEqual([]);
});

test("admin matrix change routes new drafts and is logged", async ({ page }) => {
  await page.goto("/");
  await switchRole(page, "sales-operations");
  await page.goto("/admin/matrix");
  await page.getByTestId("matrix-b1").fill("2");
  await page.getByTestId("save-matrix").click();
  await expect(page.getByTestId("matrix-log")).toContainText("No approval up to");
  await switchRole(page, "account-manager");
  // A new draft created after the change at 3% routes to Head of Enterprise Sales.
  await page.goto("/");
  await page.getByTestId("start-OPP-2026-0412").click();
  await page.getByTestId("step-2").click();
  await page.getByTestId("add-loc-LOC-1001-01").click();
  await page.getByTestId("step-3").click();
  await page.getByTestId("dia-toggle-S1").click();
  await page.getByTestId("step-4").click();
  await page.getByTestId("discount-input").fill("3");
  await expect(page.getByTestId("approval-chips")).toContainText("Head of Enterprise Sales");
});

test("non-standard discount is blocked", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("start-OPP-2026-0412").click();
  await page.getByTestId("step-2").click();
  await page.getByTestId("add-loc-LOC-1001-01").click();
  await page.getByTestId("step-3").click();
  await page.getByTestId("dia-toggle-S1").click();
  await page.getByTestId("step-4").click();
  await page.getByTestId("discount-input").fill("20.5");
  await expect(page.getByTestId("non-standard")).toHaveText("Non-standard deal. Route to Bid Desk.");
  await expect(page.getByTestId("non-standard-block")).toBeVisible();
});
