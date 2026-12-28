"""Version 1.5. Exercise the synthetic player home and optionally refresh local example files."""
import asyncio
import os
from pathlib import Path
import subprocess
from playwright.async_api import async_playwright, expect

BASE = "http://127.0.0.1:8099"
ROOT = Path(__file__).resolve().parents[1]


async def run(browser, lang):
    ctx = await browser.new_context(viewport={"width": 390, "height": 1240}, device_scale_factor=2,
                                    reduced_motion="reduce", color_scheme="dark" if lang == "he" else "light")
    page = await ctx.new_page()
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.set_default_timeout(12000)

    async def local(route):
        if route.request.url.startswith(BASE + "/"):
            await route.continue_()
        else:
            await route.abort()

    await page.route("**/*", local)
    await page.goto(BASE + "/guide")
    await page.locator(".locale-select").select_option(lang)
    test = page.get_by_test_id
    await test("update-history").click()
    await page.locator('[data-version="1.5"]').click()
    await page.locator('[data-release-feature="playerHome"] a').click()
    card = test("player-preview")
    await expect(card).to_be_in_viewport()
    await expect(card.locator("a")).to_have_count(1)
    await expect(card.get_by_role("progressbar")).to_have_attribute("aria-valuenow", "50")
    for fragment in ["275", "280", "285", "2/3", "#7"]:
        await expect(card).to_contain_text(fragment)
    await card.evaluate("el=>el.scrollIntoView({block:'center'})")
    await page.wait_for_timeout(300)
    png = await card.screenshot(path=f"/tmp/playerHome-{lang}.png")
    if os.environ.get("CAPTURE_HOME") == "1":
        dest = ROOT / "public" / "examples" / f"playerHome-{lang}.webp"
        subprocess.run(["convert", "png:-", "-strip", "-quality", "86", str(dest)], input=png, check=True)
    for width in [320, 360, 768, 1280]:
        await page.set_viewport_size({"width": width, "height": 760})
        for el in [card, test("daily-play")]:
            assert await el.evaluate("el=>el.scrollWidth<=el.clientWidth+1"), (lang,width)
        assert await page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), (lang,width)
    await test("daily-play").click()
    await expect(page.locator("#nt-decisions[open]")).to_be_in_viewport()
    await expect(test("decisions").get_by_test_id("serve-preview")).to_be_visible()
    await page.evaluate("window.__go('/')")
    await expect(card).to_be_visible()
    await page.evaluate("window.__harness.signOut();window.__harness.signIn('guardian')")
    await expect(page.locator("#nt-playerHome")).to_have_count(0)
    await expect(card.get_by_role("progressbar").locator("svg")).to_have_count(0)
    assert not errors, errors
    print(lang, "home, responsive layout, daily game and guardian isolation OK", flush=True)
    await ctx.close()


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(**({"executable_path": os.environ["CHROMIUM_PATH"]}
                                              if os.environ.get("CHROMIUM_PATH") else {}))
        for lang in ("he", "en", "ru"):
            await run(browser, lang)
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
