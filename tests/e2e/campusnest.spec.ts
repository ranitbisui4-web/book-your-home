import { test, expect } from "@playwright/test";

test.describe("CampusNest key user journeys", () => {
  test("Home renders brand, money rule, and navigation to stays", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("CampusNest")).toBeVisible();
    await expect(page.getByText(/No payments in the app/i)).toBeVisible();
    await page.getByRole("link", { name: /Stays/i }).first().click();
    await expect(page).toHaveURL(/\/stays/);
    await expect(page.getByText(/Checked stays near campus/i)).toBeVisible();
  });

  test("Language toggle switches UI between English and Bengali", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Switch language/i }).click();
    await expect(page.getByText("ক্যাম্পাসনেস্ট")).toBeVisible();
  });

  test("Mess page displays exact PDF meal rate example", async ({ page }) => {
    await page.goto("/mess");
    await expect(page.getByText(/₹12,000/)).toBeVisible();
    await expect(page.getByText("300")).toBeVisible();
    await expect(page.getByText(/₹40/)).toBeVisible();
  });

  test("Books page shows original-only rule and MRP guide", async ({ page }) => {
    await page.goto("/books");
    await expect(page.getByText(/Only original printed books/i)).toBeVisible();
    await expect(page.getByText(/Introduction to Algorithms/i)).toBeVisible();
  });
});
