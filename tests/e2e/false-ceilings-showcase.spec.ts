import { test, expect } from "@playwright/test";

test("customer can navigate multi-page False Ceilings studio, filter showcase products, and estimate ceiling area", async ({ page }) => {
  await page.route("**/api/v1/products?**", route =>
    route.fulfill({ json: { data: { products: [], pagination: { page: 1, limit: 24, total: 0, pages: 1 } } } }),
  );

  await page.goto("http://127.0.0.1:5173/customer/");
  await expect(page.getByRole("heading", { name: "Explore collections" })).toBeVisible();

  // Verify Sign in / Create account modal renders full-screen (not trapped inside navbar) and shows errors in a red alert box
  await page.route("**/api/v1/auth/login", route =>
    route.fulfill({ status: 401, json: { error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect" } } }),
  );
  await page.getByRole("button", { name: "Sign in" }).click();
  const authDialog = page.getByRole("dialog", { name: "Customer account" });
  await expect(authDialog).toBeVisible();
  const box = await authDialog.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.height).toBeGreaterThan(280);
  await page.getByLabel("Email address").fill("wrong@example.test");
  await page.getByLabel("Password").fill("wrongpass");
  await authDialog.locator("form button[type='submit']").click();
  const errorAlert = authDialog.getByRole("alert");
  await expect(errorAlert).toHaveText("Email or password is incorrect");
  await expect(errorAlert).toHaveClass(/auth-message--error/);
  await page.getByRole("tab", { name: "Create account" }).click();
  await expect(errorAlert).toHaveCount(0);
  await expect(page.getByLabel("Full name")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(authDialog).toHaveCount(0);

  // Category quick-filter pills filter showcase catalog immediately
  await page.getByRole("button", { name: "False ceilings & soffits" }).click();
  await expect(page.getByRole("heading", { name: "Infratop Soffit SV-08 Solid" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Terra Composite Terrace Decking" })).toHaveCount(0);

  // Search works & Reset filters restores all products
  await page.getByLabel("Search products").fill("Connex");
  await expect(page.getByRole("heading", { name: "Infratop Connex Seamless" })).toBeVisible();
  await page.getByRole("button", { name: "Reset filters" }).click();
  await expect(page.getByRole("heading", { name: "Terra Composite Terrace Decking" })).toBeVisible();

  // Navigate to dedicated False Ceilings studio page
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "False Ceilings" }).click();
  await expect(page.getByRole("heading", { name: /Architectural ceilings built for/ })).toBeVisible();

  // Switch ceiling profile tab & finish swatch
  await page.getByRole("tab", { name: /Infratop SV-07/ }).click();
  await expect(page.getByText(/micro-perforated soffit panels/i)).toBeVisible();
  await page.getByRole("button", { name: /Warm Teak/ }).click();
  await expect(page.getByRole("button", { name: /Enquire in Warm Teak/ })).toBeVisible();

  // Calculate ceiling area opens Estimator with ceiling coverage & unit toggle works
  await page.getByRole("button", { name: "Calculate ceiling area" }).click();
  await expect(page.getByRole("heading", { name: /Project planner & material estimator/ })).toBeVisible();
  await expect(page.getByLabel("Coverage")).toHaveValue("ceiling");
  await page.getByLabel("Length (metres)").fill("9");
  await expect(page.getByRole("img", { name: /3D room preview: 9m by 4m by 2\.8m/ })).toBeVisible();
  await page.getByRole("button", { name: "Color Warm Teak" }).click();
  await expect(page.getByText("Surface color: Warm Teak")).toBeVisible();
  await page.getByRole("button", { name: /sq\.ft\./ }).click();
  await expect(page.getByLabel("Live material calculation")).toContainText("sq.ft.");
});
