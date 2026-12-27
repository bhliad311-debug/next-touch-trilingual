"""Regenerate localized gallery stills from the synthetic Vite harness only.
Run from the repo root with ImageMagick and Playwright installed and the harness on 8099.
"""
import asyncio
import os
import subprocess
from pathlib import Path
from playwright.async_api import async_playwright, expect

BASE = "http://127.0.0.1:8099"
OUT = Path(__file__).resolve().parents[1] / "public" / "examples"


async def capture(browser, lang):
    ctx = await browser.new_context(viewport={"width": 395, "height": 1400},
                                    device_scale_factor=2, color_scheme="dark", reduced_motion="reduce")
    page = await ctx.new_page()
    await page.clock.set_fixed_time("2026-12-27T12:00:00Z")  # Keep seam ownership aligned with captions.
    page.set_default_timeout(9000)

    async def local(route):
        if route.request.url.startswith(BASE + "/"):
            await route.continue_()
        else:
            await route.abort()

    async def save(key, node):
        await expect(node).to_be_visible()
        await page.mouse.move(0, 0)
        await page.evaluate("document.fonts.ready")
        await node.evaluate("el => el.scrollIntoView({block:'center'})")
        await expect(node).to_be_in_viewport()
        png = await node.screenshot(animations="disabled")
        subprocess.run(["convert", "png:-", "-strip", "-quality", "86",
                        str(OUT / f"{key}-{lang}.webp")], input=png, check=True)
        print(lang, key, flush=True)

    await page.route("**/*", local)
    await page.goto(BASE + "/")
    await page.wait_for_function("!!window.__harness")
    await page.add_locator_handler(page.get_by_test_id("release-close"),
                                   lambda: page.get_by_test_id("release-close").click())
    await page.locator(".locale-select").select_option(lang)
    test = page.get_by_test_id
    await test("weekly-mission").locator("button").first.click()
    await test("mark-personal").click()
    await test("mark-together").click()
    await expect(test("award-count")).to_have_text("3 / 3")
    await page.locator("#nt-missionAwards summary").click()
    await save("missionAwards", page.locator("#nt-missionAwards"))
    await test("player-preview").locator("a").click()
    await expect(test("player-week").locator("[data-badge]")).to_have_count(4)
    await save("playerWeek", test("player-week"))
    await test("open-match-insights").click()
    await expect(test("match-fraction")).to_have_text("17 / 32")
    await save("analytics", test("landing-map"))
    await page.evaluate("window.__go('/training?mode=tactics')")
    await save("tactics", page.locator(".tb-court"))
    await page.evaluate("window.__go('/training?mode=learn')")
    await test("decisions").locator("summary").click()
    await expect(test("decisions").locator("[data-choice]")).to_have_count(6)
    await save("decisions", test("decisions"))
    await ctx.close()


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch(**({"executable_path": os.environ["CHROMIUM_PATH"]}
                                              if os.environ.get("CHROMIUM_PATH") else {}))
        for lang in ("he", "en", "ru"):
            await capture(browser, lang)
        await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
