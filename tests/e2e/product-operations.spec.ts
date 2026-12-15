import { test, expect, type Page } from "@playwright/test";

const product = { _id: "507f1f77bcf86cd799439011", name: "Stone Facade Panel", slug: "stone-facade-panel", sku: "VOX-001", category: "exterior-cladding", description: "Durable exterior surface panel.", material: "Composite", finish: "Stone", pricePaise: 125000, images: [] };
const manager = { id: "507f1f77bcf86cd799439012", name: "Demo Manager", email: "manager@example.test", role: "manager" };

async function mockLogin(page: Page, role = "manager") {
  const user = { ...manager, role };
  await page.route("**/api/v1/auth/login", route => route.fulfill({ json: { data: { accessToken: "e2e-access-token", user } } }));
  await page.route("**/api/v1/auth/me", route => route.fulfill({ json: { data: { user } } }));
}

test("customer can view a product, send an enquiry and save a material estimate", async ({ page }) => {
  await page.route("**/api/v1/products?**", route => route.fulfill({ json: { data: { products: [product], pagination: { page: 1, limit: 18, total: 1, pages: 1 } } } }));
  await page.route("**/api/v1/customer/quotations**", route => route.fulfill({ json: { data: { items: [] } } }));
  await page.route("**/api/v1/customer/projects", async route => {
    if (route.request().method() === "POST") {
      const body = route.request().postDataJSON();
      return route.fulfill({ status: 201, json: { data: { project: { _id: "project-1", ...body, estimatedAreaSqM: 22 } } } });
    }
    return route.fulfill({ json: { data: { projects: [] } } });
  });
  await page.route("**/api/v1/customer/enquiries", route => route.fulfill({ status: 201, json: { data: { message: "Your enquiry was sent to the VOX One team." } } }));
  await mockLogin(page, "customer");

  await page.goto("http://127.0.0.1:5173/customer/");
  await expect(page.getByRole("heading", { name: "Explore collections" })).toBeVisible();
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByLabel("Email address").fill("customer@example.test");
  await page.getByLabel("Password").fill("test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).last().click();
  await page.getByRole("button", { name: /View product details/ }).click();
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Stone Facade Panel" })).toBeVisible();
  await page.getByLabel("Your question").fill("Please share available samples.");
  await page.getByRole("button", { name: "Send enquiry" }).click();
  await expect(page.getByText("Your enquiry was sent to the VOX One team.")).toBeVisible();
  await page.getByRole("button", { name: "Close product details" }).click();

  await page.getByLabel("Project name").fill("Living room renovation");
  await page.getByRole("button", { name: "Save project" }).click();
  await expect(page.getByText(/Project saved/)).toBeVisible();
  await expect(page.getByText("Living room renovation")).toBeVisible();
});

test("employee can open operations workspace and view dealer, order and inventory sections", async ({ page }) => {
  await mockLogin(page);
  await page.route("**/api/v1/products/manage", route =>
    route.fulfill({ json: { data: { products: [product] } } }),
  );
  await page.route("**/api/v1/leads**", route => route.fulfill({ json: { data: { items: [], total: 0 } } }));
  await page.route("**/api/v1/quotations**", route => route.fulfill({ json: { data: { items: [] } } }));
  await page.route("**/api/v1/products?**", route => route.fulfill({ json: { data: { products: [product] } } }));
  await page.route("**/api/v1/notifications**", route => route.fulfill({ json: { data: { items: [], unreadCount: 0 } } }));
  await page.route("**/api/v1/dealers**", route => route.fulfill({ json: { data: { items: [], total: 0 } } }));
  await page.route("**/api/v1/inventory**", route => route.fulfill({ json: { data: { items: [], total: 0 } } }));
  await page.route("**/api/v1/orders**", route => route.fulfill({ json: { data: { items: [], total: 0 } } }));

  await page.goto("http://127.0.0.1:5174/workspace/");
  await page.getByLabel("Email address").fill(manager.email);
  await page.getByLabel("Password").fill("test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).last().click();
  await expect(page.getByRole("heading", { name: "Orders, dealers and inventory" })).toBeVisible();
  await page.getByRole("tab", { name: "Dealers" }).click();
  await expect(page.getByText("No dealers yet. Managers can add the first dealer.")).toBeVisible();
  await page.getByRole("tab", { name: "Inventory" }).click();
  await expect(page.getByText("No inventory records yet. Managers can add opening stock.")).toBeVisible();
  await expect(page.locator(".sidebar-logout")).toBeVisible();
});

test("management dashboard displays product and dealer performance reports", async ({ page }) => {
  await mockLogin(page);
  await page.route("**/api/v1/analytics/overview?**", route => route.fulfill({ json: { data: {
    range: { from: "2026-01-01", to: "2026-01-30" },
    leads: { total: 0, open: 0, won: 0, lost: 0, conversionRate: 0, byStatus: [] },
    quotations: { created: 0, sentOrLater: 0, accepted: 0, rejected: 0, pending: 0, acceptanceRate: 0, acceptedValuePaise: 0, pendingValuePaise: 0 },
    employees: [],
    products: [{ productId: product._id, sku: product.sku, name: product.name, quantity: 12, orders: 3, revenuePaise: 1500000 }],
    dealers: [{ dealerId: "507f1f77bcf86cd799439013", name: "South Zone Dealer", code: "DLR-01", orders: 3, revenuePaise: 1500000 }],
    definitions: {},
  } } }));
  await page.route("**/api/v1/products/manage", route =>
    route.fulfill({ json: { data: { products: [product] } } }),
  );
  await page.route("**/api/v1/leads**", route => route.fulfill({ json: { data: {
    items: [{
      _id: "lead-1",
      customerName: "Aarav Sharma",
      email: "aarav@example.test",
      phone: "+91 98765 43210",
      source: "website",
      interest: "Infratop Soffit SV-08",
      status: "new",
      priority: "normal",
      notes: "Need quotation for 240 sq.ft. living room ceiling.",
      assignedTo: { name: "Demo Manager" },
      createdAt: "2026-01-15T10:00:00.000Z",
    }],
    total: 1,
  } } }));
  await page.goto("http://127.0.0.1:5175/admin/");
  await page.getByLabel("Email address").fill(manager.email);
  await page.getByLabel("Password").fill("test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).last().click();
  await expect(page.getByRole("heading", { name: "Top products by order value" })).toBeVisible();
  await expect(page.getByText("South Zone Dealer")).toBeVisible();
  await expect(page.locator("#overview").getByText("Stone Facade Panel")).toBeVisible();
  await expect(page.locator("#catalogue-management").getByText("Stone Facade Panel")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Customer enquiries & messages" })).toBeVisible();
  await expect(page.getByText("+91 98765 43210")).toBeVisible();
  await expect(page.getByText("Need quotation for 240 sq.ft. living room ceiling.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Sync website products to DB" })).toBeVisible();
});
