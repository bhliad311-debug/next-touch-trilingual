"""Release discovery through real routes. Synthetic accounts and loopback requests only."""
import asyncio
import os
from playwright.async_api import async_playwright, expect

BASE = "http://127.0.0.1:8099"

async def run(browser, lang, width):
    ctx = await browser.new_context(viewport={"width": width, "height": 710},
                                    color_scheme="dark" if lang=="he" else "light",
                                    reduced_motion="reduce")
    page = await ctx.new_page()
    errors = []
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.set_default_timeout(6500)

    async def local(route):
        if route.request.url.startswith(BASE + "/"):
            await route.continue_()
        else:
            await route.abort()
    await page.route("**/*",local)
    await page.goto(BASE+"/guide")
    await page.locator(".locale-select").select_option(lang)
    await expect(page.get_by_test_id("update-history")).to_be_visible()
    await page.evaluate("window.__go('/')")
    modal = page.get_by_test_id("release-notes")
    await expect(modal).to_be_visible()
    await expect(modal).to_have_attribute("lang",lang)
    await expect(modal).to_contain_text("v1.6")
    assert await modal.evaluate("e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().bottom<=innerHeight")
    await page.wait_for_timeout(220)
    await page.screenshot(path="/tmp/update-"+lang+".png")
    await page.get_by_test_id("see-history").click()
    await modal.locator('[data-version="1.0"]').click()
    await expect(modal).to_contain_text("v1.0")
    await expect(modal.locator('[data-release-feature="games"]')).to_have_count(0)
    await modal.locator('[data-version="1.1"]').click()
    await modal.locator('[data-release-feature="analytics"] a').click()
    await expect(page.locator("#nt-analytics")).to_be_in_viewport()
    await expect(modal).to_have_count(0)
    assert await page.evaluate("new URLSearchParams(location.search).get('profile')")== '00000000-0000-4000-8000-0000000000b1'
    await page.get_by_test_id("open-match-insights").click()
    await expect(page.get_by_test_id("match-fraction")).to_have_text("17 / 32")
    await page.goto(BASE+"/")
    await expect(page.get_by_test_id("player-preview")).to_be_visible()
    await expect(modal).to_have_count(0)
    await page.locator(".locale-select").select_option(lang)
    await page.locator("a.guide-button[href*='guide']").click()
    await page.get_by_test_id("update-history").click()
    await modal.locator('[data-version="1.3"]').click()
    await modal.locator('[data-release-feature="decisions"] a').click()
    await expect(page.locator("#nt-decisions[open]")).to_be_in_viewport()
    await page.evaluate("window.__go('/guide')")
    await page.get_by_test_id("update-history").click()
    await modal.locator('[data-version="1.3"]').click()
    await modal.locator('[data-release-feature="missionAwards"] a').click()
    await expect(page.locator("#nt-missionAwards[open]")).to_be_in_viewport()
    await page.evaluate("window.__go('/guide')")
    await page.get_by_test_id("update-history").click()
    await modal.locator('[data-version="1.2"]').click()
    await modal.locator('[data-release-feature="academyPractice"] a').click()
    await expect(page.locator("#nt-academyPractice")).to_be_in_viewport()
    await expect(page.locator("#nt-academyImport")).to_have_count(0)
    await page.evaluate("window.__go('/guide')")
    await page.get_by_test_id("update-history").click()
    await modal.locator('[data-version="1.1"]').click()
    await modal.locator('[data-release-feature="courtIQ"] a').click()
    await expect(page.locator("#nt-courtIQ")).to_be_in_viewport()
    await page.evaluate("window.__go('/guide')")
    await page.locator(".guide-search").fill({"he":"מפות חום","ru":"тепловые","en":"heatmaps"}[lang])
    await expect(page.locator('.guide-row')).to_have_count(1)
    await page.locator('.guide-row summary').click()
    await expect(page.locator('.guide-row li')).to_have_count(3)
    await page.evaluate("window.__go('/')")
    await page.evaluate("window.__harness.signOut()")
    await expect(page.get_by_test_id("player-preview")).to_have_count(0)
    await page.evaluate("window.__harness.signIn('guardian')")
    await expect(modal).to_be_visible()
    for key in ["missionAwards","week","courtIQ","dailyRound","playerWeek"]:
        await expect(modal.locator('[data-release-feature="'+key+'"]')).to_have_count(0)
    await page.keyboard.press("Escape")
    await expect(modal).to_have_count(0)
    await page.evaluate("window.__harness.signOut()")
    await page.evaluate("window.__harness.signIn('pending')")
    await expect(modal).to_have_count(0)
    await page.evaluate("window.__harness.signOut()")
    await page.evaluate("localStorage.setItem('next-touch-release:synthetic-player','1.5')")
    await page.goto(BASE+"/")
    await expect(modal).to_be_visible()
    await page.get_by_test_id("release-close").click()
    assert await page.evaluate("localStorage.getItem('next-touch-release:synthetic-player')")=="1.6"
    assert not errors,errors
    print(lang,"release, history, scoped links, guide search, account switch, version change passed",flush=True)
    await ctx.close()

async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(**({"executable_path":os.environ["CHROMIUM_PATH"]} if os.environ.get("CHROMIUM_PATH") else {}))
        for lang,width in [("he",360),("ru",320),("en",1100)]:
            await run(browser,lang,width)
        await browser.close()
if __name__=="__main__":
    asyncio.run(main())
