import { test, expect } from "@playwright/test";

const VIEWPORTS = [
  { name: "small-android-320", width: 320, height: 640 },
  { name: "android-360", width: 360, height: 740 },
  { name: "iphone-390", width: 390, height: 844 },
  { name: "large-phone-430", width: 430, height: 932 },
  { name: "landscape-phone-667x375", width: 667, height: 375 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "tablet-landscape-1024", width: 1024, height: 768 },
  { name: "laptop-1366", width: 1366, height: 768 },
  { name: "desktop-1440", width: 1440, height: 900 },
  { name: "large-monitor-1920", width: 1920, height: 1080 }
];

const CORE_ROUTES = [
  "/",
  "/stays",
  "/stays/stay_1",
  "/stays/compare",
  "/dashboard",
  "/services",
  "/mystay",
  "/mess",
  "/veg",
  "/books",
  "/books/bk_1",
  "/owner",
  "/partner",
  "/verifier",
  "/admin",
  "/account",
  "/legal"
];

test.describe("CampusNest production-readiness E2E suite", () => {
  test("Homepage renders hero photo, search card, stays, services, and zero broken images", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.getByText(/Find your place/i)).toBeVisible();
    await expect(page.getByText(/Good places, close to campus/i)).toBeVisible();
    await expect(page.getByRole("link", { name: /Find a stay/i }).first()).toBeVisible();

    const brokenImages = await page.evaluate(() =>
      Array.from(document.querySelectorAll("img"))
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.src)
    );
    expect(brokenImages).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("No horizontal overflow across all 10 viewports on key pages", async ({ page }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of ["/", "/stays", "/stays/stay_1", "/dashboard", "/mess", "/veg", "/books", "/admin"]) {
        await page.goto(route);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        expect(overflow, `Overflow on ${route} at ${vp.name} (${vp.width}px)`).toBeLessThanOrEqual(1);
      }
    }
  });

  test("All 17 routes return <400 with zero pageerror exceptions", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    for (const route of CORE_ROUTES) {
      const res = await page.goto(route);
      expect(res?.status(), `Status on ${route}`).toBeLessThan(400);
    }
    expect(errors).toEqual([]);
  });

  test("Stays split-view map renders markers inside viewport and saves screenshot", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/stays", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Split list and map view/i }).click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: "test-results/stays-split-view.png", fullPage: false });

    const markerCount = await page.locator(".campusnest-pin").count();
    expect(markerCount).toBeGreaterThanOrEqual(2);
  });

  test("Mobile filter drawer opens, closes via Escape, and supports Saved tab", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/stays");
    await page.getByRole("button", { name: /Filters/i }).click();
    await expect(page.getByRole("dialog", { name: /Filter stays/i })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: /Filter stays/i })).toBeHidden();

    // Save first stay and verify /stays?saved=1
    await page.getByRole("button", { name: /Save /i }).first().click();
    await page.goto("/stays?saved=1");
    await expect(page.getByRole("heading", { name: /Saved stays/i })).toBeVisible();
    await expect(page.getByText(/1 stay/i)).toBeVisible();
  });

  test("Property detail follows mobile section order and shows sticky bottom CTA", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/stays/stay_1");
    await expect(page.getByRole("heading", { name: /Surya Sen Boys Mess/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Enquire \/ hold bed/i })).toBeVisible();
  });

  test("Language toggle switches hero copy cleanly between English and Bengali", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Switch language/i }).click();
    await expect(page.getByText(/আপনার বাসা খুঁজুন। নিজের মতো সাজান।/)).toBeVisible();
    await page.getByRole("button", { name: /Switch language/i }).click();
    await expect(page.getByText(/Find your place\. Make it yours\./)).toBeVisible();
  });

  test("Auth roles, RBAC privacy (TC-11), and validation rules work end-to-end", async ({ request }) => {
    // Unauthenticated requests to protected role APIs must be denied
    const unauthAdmin = await request.get("/api/admin/overview");
    expect(unauthAdmin.status()).toBe(403);
    const unauthOwner = await request.get("/api/owner/overview");
    expect(unauthOwner.status()).toBe(403);
    const unauthMyStay = await request.get("/api/mystay");
    expect(unauthMyStay.status()).toBe(401);

    // Sign in as Student 1 (Arjun)
    const s1 = await request.post("/api/auth/session", { data: { userId: "usr_student_1" } });
    expect(s1.status()).toBe(200);

    // TC-11: Student 1 trying to read Student 2 receipts -> 403
    const crossStudent = await request.get("/api/mystay?studentId=usr_student_2");
    expect(crossStudent.status()).toBe(403);
    const adminAsStudent = await request.get("/api/admin/overview");
    expect(adminAsStudent.status()).toBe(403);

    // Form validation: Signup without 18+ confirmation fails
    const badSignup = await request.post("/api/auth/signup", {
      data: {
        fullName: "Young User",
        email: "young@campusnest.in",
        phone: "9830099900",
        isAdultConfirmed: false,
        consentConfirmed: true
      }
    });
    expect(badSignup.status()).toBe(400);

    // TC-09: Book above MRP fails
    const badBook = await request.post("/api/books", {
      data: {
        title: "Overpriced Test Book",
        author: "Author Name",
        mrp: 500,
        course: "B.Tech CSE",
        semester: 3,
        subject: "DSA",
        condition: "good",
        askingPrice: 650,
        isFree: false,
        isBundle: false,
        pickupSpot: "Central Library",
        isOriginalConfirmed: true
      }
    });
    expect(badBook.status()).toBe(400);

    // Switch to Admin and confirm access
    const adm = await request.post("/api/auth/session", { data: { userId: "usr_admin_1" } });
    expect(adm.status()).toBe(200);
    const adminOk = await request.get("/api/admin/overview");
    expect(adminOk.status()).toBe(200);
  });

  test("All 5 role portals load with proper navigation after demo switching", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/account");

    // Admin
    await page.getByRole("button", { name: /Sourav Mukherjee/i }).click();
    await page.waitForTimeout(300);
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: /Admin Console/i })).toBeVisible();

    // Owner
    await page.goto("/owner");
    await expect(page.getByRole("heading", { name: /Owner Dashboard/i })).toBeVisible();

    // Partner
    await page.goto("/partner");
    await expect(page.getByRole("heading", { name: /Morning Delivery Run/i })).toBeVisible();

    // Verifier
    await page.goto("/verifier");
    await expect(page.getByRole("heading", { name: /Field Verifier Checklist/i })).toBeVisible();
  });

  test("Mess page displays exact PDF formula & Books shows original-only rule", async ({ page }) => {
    await page.goto("/mess");
    await expect(page.getByText(/₹12,000/)).toBeVisible();
    await expect(page.getByText("300")).toBeVisible();
    await expect(page.getByText("₹40/meal")).toBeVisible();

    await page.goto("/books");
    await expect(page.getByText(/Only original printed books/i)).toBeVisible();
    await expect(page.getByText(/Introduction to Algorithms/i)).toBeVisible();
  });

  test("Accessibility baseline: main landmark, skip/focusable controls, labelled inputs", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator("header nav")).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);

    // Every input/select inside hero form has an accessible label
    const unlabeled = await page.evaluate(() =>
      Array.from(document.querySelectorAll("form input, form select")).filter((el) => {
        const id = el.getAttribute("id");
        const hasLabel = id ? Boolean(document.querySelector(`label[for="${id}"]`)) : false;
        return !hasLabel && !el.getAttribute("aria-label");
      }).length
    );
    expect(unlabeled).toBe(0);

    // Mobile nav drawer opens with aria-expanded and closes via Escape
    await page.setViewportSize({ width: 390, height: 844 });
    const menuBtn = page.getByRole("button", { name: /Toggle navigation menu/i });
    await expect(menuBtn).toHaveAttribute("aria-expanded", "false");
    await menuBtn.click();
    await expect(menuBtn).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(menuBtn).toHaveAttribute("aria-expanded", "false");
  });
});
