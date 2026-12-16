import { expect, test } from "@playwright/test";

test("home page and health API respond", async ({ page, request }) => {
  const apiRes = await request.get("/api/health");
  expect(apiRes.status()).toBe(200);
  const json = await apiRes.json();
  expect(json.ok).toBe(true);

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dr Diet Subscription Platform" })).toBeVisible();
});
