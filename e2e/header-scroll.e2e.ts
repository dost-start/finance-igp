import { expect, test } from "@playwright/test";

// The shop header turns into a floating bar once the page scrolls. The page must not jump when it does, and the
// hero pictures must hold still under the frosted bar (moving pictures made it redraw on every frame).
test("the header changes on scroll without moving the page, and does not flip back and forth", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => sessionStorage.setItem("start-intro-seen", "1"));
  await page.goto("/");
  const skip = page.getByRole("button", { name: "Skip intro" });
  if (await skip.isVisible()) await skip.click();
  const html = page.locator("html");
  const scrollTo = (top: number) => page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), top);
  const heroTop = () => page.evaluate(() => Math.round(document.querySelector("main")!.getBoundingClientRect().top + window.scrollY));
  const floating = () => page.locator(".shop-float").first().evaluate((el) => getComputedStyle(el).animationPlayState);

  await expect.poll(floating).toBe("running");
  const before = await heroTop();
  await scrollTo(60);
  await expect(html).toHaveAttribute("data-scrolled", "");
  await page.waitForTimeout(600); // the header's own transition
  expect(await heroTop()).toBe(before);
  expect(await page.evaluate(() => window.scrollY)).toBe(60);
  expect(await floating()).toBe("paused");

  // Wobbling around the switch point keeps the floating header; only going back to the top restores the plain one.
  for (const y of [38, 42, 30, 41, 20]) {
    await scrollTo(y);
    await page.waitForTimeout(60);
    await expect(html).toHaveAttribute("data-scrolled", "");
  }
  await scrollTo(0);
  await expect(html).not.toHaveAttribute("data-scrolled", "");
  await expect.poll(floating).toBe("running");
});
