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
          if (url.href === "https://example.org/opening")
            return route.fulfill({ body: "Test portal" });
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
          if (role === "journey") {
            await page
              .getByRole("button", { name: "Filters", exact: true })
              .click();
            const choose = (name, value) =>
              page
                .locator(".jobFilters")
                .getByLabel(name, { exact: true })
                .selectOption(value);
            for (const [name, value] of [
              ["Job type", "Internship"],
              ["Field", "Data analytics"],
              ["My experience", "0"],
              ["Work mode", "Remote"],
              ["Location", "Pune"],
              ["Source", "Fixture portal"],
            ])
              await choose(name, value);
            const result = page.getByText("External Analyst", { exact: true });
            await result.waitFor();
            await result.click();
            const sheet = page.getByRole("dialog");
            await sheet.waitFor();
            assert.equal(context.pages().length, 1);
            assert.equal(
              await sheet
                .getByRole("link", { name: "Apply on Fixture portal ↗" })
                .getAttribute("href"),
              "https://example.org/opening",
            );
            await page.keyboard.press("Escape");
            await sheet.waitFor({ state: "hidden" });
            assert.ok(
              await page.evaluate(
                () => document.documentElement.scrollWidth <= innerWidth + 1,
              ),
            );
            await choose("My experience", "3");
            await result.waitFor({ state: "detached" });
            await page.getByText("Reset filters", { exact: true }).click();
            await page
              .locator(".nativeRole")
              .filter({ hasText: "Open Hire direct" })
              .first()
              .waitFor();
            const popup = context.waitForEvent("page", { timeout: 5000 });
            await page
              .getByRole("link", { name: /Apply on example.org/ })
              .click();
            const portal = await popup;
            await portal.waitForURL("https://example.org/opening", {
              timeout: 5000,
            });
            await portal.close();
            await page.getByText("Opened · Track", { exact: true }).click();
            const status = page.getByLabel("Your status", { exact: false });
            assert.equal(await status.inputValue(), "Opened");
            await status.selectOption("Applied");
            await page
              .locator(".partnerGrid select option:checked")
              .filter({ hasText: "Applied" })
              .waitFor({ state: "attached" });
            await page
              .getByRole("button", { name: "Remove", exact: true })
              .first()
              .waitFor();
            page.once("dialog", (d) => d.accept());
            await page
              .locator(".partnerGrid")
              .getByText("Remove", { exact: true })
              .click();
            await status.waitFor({ state: "detached" });
          }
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
