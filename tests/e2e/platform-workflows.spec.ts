import { test, expect, type Page } from "@playwright/test";

const managerUser = {
  id: "507f1f77bcf86cd799439012",
  name: "Demo Admin",
  email: "admin@example.test",
  role: "admin",
};

const customerUser = {
  id: "507f1f77bcf86cd799439099",
  name: "Riya Verma",
  email: "riya@example.test",
  role: "customer",
};

async function mockLogin(page: Page, user: typeof managerUser | typeof customerUser) {
  await page.route("**/api/v1/auth/login", route =>
    route.fulfill({ json: { data: { accessToken: "e2e-token", user } } }),
  );
  await page.route("**/api/v1/auth/me", route =>
    route.fulfill({ json: { data: { user } } }),
  );
}

test("customer can toggle dark/light theme, inspect received quote badge, and submit rejection reason", async ({ page }) => {
  await page.route("**/api/v1/products?**", route =>
    route.fulfill({ json: { data: { products: [], pagination: { page: 1, limit: 24, total: 0, pages: 1 } } } }),
  );
  await page.route("**/api/v1/customer/projects", route =>
    route.fulfill({ json: { data: { projects: [] } } }),
  );

  let quoteStatus: "sent" | "rejected" = "sent";
  let decisionReason = "";
  await page.route("**/api/v1/customer/quotations", route =>
    route.fulfill({
      json: {
        data: {
          items: [
            {
              _id: "quote-1",
              quotationNumber: "VOX-QT-2026-0001",
              status: quoteStatus,
              items: [
                {
                  productName: "Infratop Soffit SV-08 Solid",
                  sku: "VOX-FC-SV08",
                  quantity: 10,
                  unitPricePaise: 245000,
                  lineTotalPaise: 2450000,
                },
              ],
              subtotalPaise: 2450000,
              taxPaise: 441000,
              taxRateBps: 1800,
              totalPaise: 2891000,
              validUntil: "2026-12-30T12:00:00.000Z",
              customerDecisionReason: decisionReason,
            },
          ],
        },
      },
    }),
  );
  await page.route("**/api/v1/customer/quotations/quote-1/decision", async route => {
    const body = route.request().postDataJSON() as { decision: "accepted" | "rejected"; reason?: string };
    quoteStatus = "rejected";
    decisionReason = body.reason || "";
    await route.fulfill({
      json: {
        data: {
          quotation: {
            _id: "quote-1",
            quotationNumber: "VOX-QT-2026-0001",
            status: "rejected",
            items: [
              {
                productName: "Infratop Soffit SV-08 Solid",
                sku: "VOX-FC-SV08",
                quantity: 10,
                unitPricePaise: 245000,
                lineTotalPaise: 2450000,
              },
            ],
            subtotalPaise: 2450000,
            taxPaise: 441000,
            taxRateBps: 1800,
            totalPaise: 2891000,
            validUntil: "2026-12-30T12:00:00.000Z",
            customerDecisionAt: "2026-12-15T12:00:00.000Z",
            customerDecisionReason: decisionReason,
          },
        },
      },
    });
  });
  await mockLogin(page, customerUser);

  await page.goto("http://127.0.0.1:5173/customer/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  // Sign in and verify received quotation badge & pending nav count
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByLabel("Email address").fill(customerUser.email);
  await page.getByLabel("Password").fill("test-password-12");
  await page.getByRole("button", { name: "Sign in", exact: true }).last().click();

  await expect(page.getByRole("button", { name: /Quotations/ })).toContainText("1");
  await page.getByRole("button", { name: /Quotations/ }).click();

  const receivedBadge = page.locator(".customer-quote-status.sent");
  await expect(receivedBadge).toHaveText("Received");

  await page.getByRole("button", { name: "View details" }).click();
  const modal = page.getByRole("dialog", { name: "Quotation details" });
  await expect(modal.locator(".customer-quote-status.sent")).toHaveText("Received");

  await modal.getByRole("button", { name: "Reject quotation" }).click();
  await expect(modal.getByRole("alert")).toContainText("Please enter a short reason");

  page.once("dialog", dialog => dialog.accept());
  await modal.getByLabel(/Message or reason/).fill("Please apply bulk ceiling discount.");
  await modal.getByRole("button", { name: "Reject quotation" }).click();
  await expect(modal.getByText("Please apply bulk ceiling discount.")).toBeVisible();
});

test("workspace uses custom follow-up clock/calendar and custom quotation valid-until picker", async ({ page }) => {
  await mockLogin(page, managerUser);
  await page.route("**/api/v1/leads**", route => route.fulfill({ json: { data: { items: [], total: 0 } } }));
  await page.route("**/api/v1/quotations**", route => route.fulfill({ json: { data: { items: [] } } }));
  await page.route("**/api/v1/products**", route =>
    route.fulfill({
      json: {
        data: {
          products: [
            { _id: "prod-1", name: "Infratop SV-08", sku: "VOX-FC-SV08", category: "false-ceilings", pricePaise: 245000 },
          ],
        },
      },
    }),
  );
  await page.route("**/api/v1/notifications**", route => route.fulfill({ json: { data: { items: [], unreadCount: 0 } } }));
  await page.route("**/api/v1/dealers**", route => route.fulfill({ json: { data: { items: [], total: 0 } } }));
  await page.route("**/api/v1/inventory**", route => route.fulfill({ json: { data: { items: [], total: 0 } } }));
  await page.route("**/api/v1/orders**", route => route.fulfill({ json: { data: { items: [], total: 0 } } }));

  await page.goto("http://127.0.0.1:5174/workspace/");
  // Theme toggle visible before login too
  await expect(page.getByRole("button", { name: "Switch to dark mode" })).toBeVisible();
  await page.getByLabel("Email address").fill(managerUser.email);
  await page.getByLabel("Password").fill("test-password-12");
  await page.getByRole("button", { name: "Sign in", exact: true }).last().click();

  // Open New lead form and test FollowUpPicker
  await page.getByRole("button", { name: "+ New lead" }).click();
  await page.getByRole("button", { name: /Select date & time/ }).click();
  const followUpDialog = page.getByRole("dialog", { name: "Schedule follow-up date and time" });
  await expect(followUpDialog).toBeVisible();
  await followUpDialog.getByRole("button", { name: "Tomorrow 11:00 AM" }).click();
  await followUpDialog.getByRole("button", { name: "Apply follow-up" }).click();
  await expect(followUpDialog).toHaveCount(0);

  // Open New quotation form and verify custom Valid until DatePicker (no native input[type=date])
  await expect(page.locator('input[type="date"]')).toHaveCount(0);
  await page.getByRole("button", { name: "+ New quotation" }).click();
  await page.getByRole("button", { name: /Select expiry date/ }).click();
  const validDialog = page.getByRole("dialog", { name: "Valid until date" });
  await expect(validDialog).toBeVisible();
  await validDialog.getByRole("button", { name: "+15 Days" }).click();
  await validDialog.getByRole("button", { name: "Apply date" }).click();
  await expect(validDialog).toHaveCount(0);
});

test("admin uses custom date filters and paginates database products and activity history at 10 per page", async ({ page }) => {
  const products = Array.from({ length: 12 }, (_, idx) => ({
    _id: `prod-${idx + 1}`,
    name: `VOX Panel ${idx + 1}`,
    slug: `vox-panel-${idx + 1}`,
    sku: `VOX-SKU-${idx + 1}`,
    category: "false-ceilings",
    pricePaise: (1000 + idx * 100) * 100,
    status: "active",
  }));

  const auditItemsPage1 = Array.from({ length: 10 }, (_, idx) => ({
    _id: `audit-${idx + 1}`,
    actor: { name: "Demo Admin", email: "admin@example.test", role: "admin" },
    actorRole: "admin",
    action: "products:patch",
    resource: "products",
    resourceId: `prod-${idx + 1}`,
    method: "PATCH",
    path: `/api/v1/products/prod-${idx + 1}`,
    statusCode: 200,
    createdAt: "2026-12-15T10:00:00.000Z",
  }));

  const auditItemsPage2 = Array.from({ length: 4 }, (_, idx) => ({
    _id: `audit-${idx + 11}`,
    actor: { name: "Demo Admin", email: "admin@example.test", role: "admin" },
    actorRole: "admin",
    action: "orders:post",
    resource: "orders",
    resourceId: `ord-${idx + 1}`,
    method: "POST",
    path: `/api/v1/orders`,
    statusCode: 201,
    createdAt: "2026-12-15T09:00:00.000Z",
  }));

  await mockLogin(page, managerUser);
  await page.route("**/api/v1/analytics/overview?**", route =>
    route.fulfill({
      json: {
        data: {
          range: { from: "2026-12-01", to: "2026-12-15" },
          leads: { total: 0, open: 0, won: 0, lost: 0, conversionRate: 0, byStatus: [] },
          quotations: { created: 0, sentOrLater: 0, accepted: 0, rejected: 0, pending: 0, acceptanceRate: 0, acceptedValuePaise: 0, pendingValuePaise: 0 },
          employees: [],
          products: [],
          dealers: [],
          definitions: {},
        },
      },
    }),
  );
  await page.route("**/api/v1/leads**", route => route.fulfill({ json: { data: { items: [], total: 0 } } }));
  await page.route("**/api/v1/products/manage", route => route.fulfill({ json: { data: { products } } }));
  await page.route("**/api/v1/audit-logs?**", route => {
    const url = new URL(route.request().url());
    const reqPage = url.searchParams.get("page");
    const reqLimit = url.searchParams.get("limit");
    expect(reqLimit).toBe("10");
    return route.fulfill({
      json: {
        data: {
          items: reqPage === "2" ? auditItemsPage2 : auditItemsPage1,
          total: 14,
          page: Number(reqPage || "1"),
          pageSize: 10,
        },
      },
    });
  });

  await page.goto("http://127.0.0.1:5175/admin/");
  await page.getByLabel("Email address").fill(managerUser.email);
  await page.getByLabel("Password").fill("test-password-12");
  await page.getByRole("button", { name: "Sign in", exact: true }).last().click();

  // No native <input type="date"> anywhere in Admin
  await expect(page.locator('input[type="date"]')).toHaveCount(0);

  // Custom date filter opens cleanly
  await page.getByRole("button", { name: "From date" }).first().click();
  const fromDialog = page.getByRole("dialog", { name: "From date" });
  await expect(fromDialog).toBeVisible();
  await fromDialog.getByRole("button", { name: "Cancel" }).click();

  // Catalogue says "Database" (not MongoDB) and shows 10 items on page 1, 2 on page 2
  await expect(page.getByRole("heading", { name: "Live catalogue in Database (12)" })).toBeVisible();
  const catalogue = page.locator("#catalogue-management");
  await expect(catalogue.locator("tbody tr")).toHaveCount(10);
  await expect(catalogue.getByText("Page 1 of 2 · Showing 1–10 of 12")).toBeVisible();
  await catalogue.getByRole("button", { name: "Next" }).click();
  await expect(catalogue.locator("tbody tr")).toHaveCount(2);
  await expect(catalogue.getByText("Page 2 of 2 · Showing 11–12 of 12")).toBeVisible();

  // Employee activity history shows 10 items on page 1, 4 on page 2
  const auditSection = page.locator("#audit-history");
  await expect(auditSection.locator("tbody tr")).toHaveCount(10);
  await expect(auditSection.getByText("Page 1 of 2 · Showing 1–10 of 14")).toBeVisible();
  await auditSection.getByRole("button", { name: "Next" }).click();
  await expect(auditSection.locator("tbody tr")).toHaveCount(4);
  await expect(auditSection.getByText("Page 2 of 2 · Showing 11–14 of 14")).toBeVisible();
});
