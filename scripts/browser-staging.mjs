import { chromium } from "playwright-core";
import assert from "node:assert/strict";

export async function browserChecks(base, origin) {
  const browser = await chromium.launch();
  try {
    for (const width of [1440, 390]) {
      for (const role of ["journey", "studio"]) {
        const context = await browser.newContext({
          viewport: { width, height: 900 },
          serviceWorkers: "block",
        });
        const page = await context.newPage();
        page.setDefaultTimeout(5000);
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        // Keep the configured secure origin in Chromium and route only to our test API.
        await context.route("**/*", async (route) => {
          const req = route.request();
          const url = new URL(req.url());
          if (url.origin !== origin) return route.abort();
          const headers = await req.allHeaders();
          const response = await fetch(base + url.pathname + url.search, {
            method: req.method(),
            headers,
            body: req.postDataBuffer() ?? undefined,
            redirect: "manual",
          });
          await route.fulfill({
            status: response.status,
            headers: Object.fromEntries(response.headers),
            body: Buffer.from(await response.arrayBuffer()),
          });
        });
        try {
          await page.goto(origin);
          await page
            .locator(".mast")
            .getByText("Login", { exact: true })
            .click();
          await page
            .getByPlaceholder("you@example.com")
            .fill(role + "@example.org");
          await page
            .locator('input[type="password"]')
            .fill("only for these tests");
          await page
            .getByRole("button", { name: "Log in", exact: true })
            .click();
          const nav = page.locator('nav[aria-label="Main"]');
          await nav.waitFor();
          const tabs =
            role === "journey"
              ? ["Applications", "Ranks", "Passport", "Coach", "Discover"]
              : ["Applicants", "Post a job", "Account"];
          for (const tab of tabs) {
            const button = nav.getByText(tab, { exact: true });
            await button.click();
            await nav
              .locator('[aria-current="page"]')
              .filter({ hasText: tab })
              .waitFor();
            if (tab === "Applicants")
              await page.getByText("Offers", { exact: true }).first().waitFor();
            if (tab === "Applications")
              await page
                .getByText("Reporting Analyst", { exact: false })
                .first()
                .waitFor();
            assert.ok(
              await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth + 1,
              ),
              tab + " overflows",
            );
          }
          assert.deepEqual(errors, []);
          console.log("Chromium passed", role, width, tabs.join(", "));
        } catch (error) {
          console.error(
            role,
            width,
            (await page.locator("body").innerText()).slice(0, 300),
          );
          throw error;
        } finally {
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
  }
}
