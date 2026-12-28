"""Check actual gallery, empty stats and re-entry with local synthetic identities."""
import asyncio
import os
from playwright.async_api import async_playwright, expect

BASE = "http://127.0.0.1:8099"


async def run(browser, lang, width):
    ctx = await browser.new_context(viewport={"width": width, "height": 760}, reduced_motion="reduce")
    page = await ctx.new_page()
    errors = []
    page.set_default_timeout(11000)
    page.on("pageerror", lambda err: errors.append(str(err)))

    async def local(route):
        if route.request.url.startswith(BASE + "/"):
            await route.continue_()
        else:
            await route.abort()
    await page.route("**/*", local)
    await page.goto(BASE + "/guide")
    await page.locator(".locale-select").select_option(lang)
    test = page.get_by_test_id
    gallery = page.locator("#nt-gallery")
    await test("update-history").click()
    await page.locator('[data-version="1.4"]').click()
    await page.locator('[data-release-feature="gallery"] a').click()
    await expect(gallery).to_be_in_viewport()
    await expect(gallery.locator("[data-pick]")).to_have_count(8)
    await gallery.locator(".nt-ex-heading button").last.click()
    await expect(gallery).to_have_attribute("data-scene", "tactics")
    await gallery.locator(".nt-ex-heading button").first.click()
    for key in ("analytics", "playerXp", "skillMap", "playerHome", "playerWeek", "decisions", "missionAwards", "tactics"):
        await gallery.locator(f'[data-pick="{key}"]').click()
        shot = gallery.locator(f'[data-example="{key}"]')
        await shot.scroll_into_view_if_needed()
        await expect(shot.locator("img")).to_have_attribute("src", f"/examples/{key}-{lang}.webp")
        await shot.locator("img").evaluate("im=>im.decode()")
        assert await page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if key == "analytics":
            await page.mouse.move(0, 0)
            await gallery.evaluate("el=>el.scrollIntoView({block:'center'})")
            await gallery.screenshot(path=f"/tmp/example-{lang}.png")
        await shot.click()
        dialog = page.locator(".nt-ex-dialog")
        await expect(dialog).to_be_visible()
        await dialog.locator("summary").click()
        await expect(dialog.locator("details p")).to_be_visible()
        assert await dialog.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        await page.keyboard.press("Escape")
        await expect(dialog).to_have_count(0)
        await expect(shot).to_be_focused()
    await gallery.locator('[data-pick="analytics"]').click()
    await page.evaluate("window.__harness.state.statsMode='empty'")
    await gallery.locator("a").click()
    await test("open-match-insights").click()
    sample = page.locator('[data-example="analytics"]')
    await expect(sample).to_be_visible()
    await expect(page.locator("[data-profile-rate]")).to_have_text("—")
    await sample.click()
    await page.keyboard.press("Escape")
    await page.evaluate("window.__harness.state.statsMode='denied'")
    await page.locator("[data-profile] .ntp-head button").click()
    await test("open-match-insights").click()
    await expect(test("stats-unavailable")).to_be_visible()
    await expect(sample).to_have_count(0)
    await page.evaluate("window.__go('/guide')")
    await expect(gallery).to_be_visible()
    await page.evaluate("window.__harness.signOut();window.__harness.signIn('guardian')")
    await expect(gallery.locator("[data-pick]")).to_have_count(4)
    await expect(gallery.locator('[data-pick="playerWeek"]')).to_have_count(0)
    await page.evaluate("window.__harness.signOut();window.__harness.signIn('pending')")
    await expect(gallery).to_have_count(0)
    assert not errors, errors
    print(lang, width, "gallery, zoom, links, empty/denied and role switch passed", flush=True)
    await ctx.close()


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(**({"executable_path": os.environ["CHROMIUM_PATH"]}
                                              if os.environ.get("CHROMIUM_PATH") else {}))
        for lang, width in [("he", 390), ("ru", 320), ("en", 1160)]:
            await run(browser, lang, width)
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
