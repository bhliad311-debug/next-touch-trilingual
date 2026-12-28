"""Exercise 1.6 on synthetic accounts only. CAPTURE_16=1 refreshes guide examples."""
import os
import asyncio
import subprocess
from pathlib import Path
from playwright.async_api import async_playwright, expect

BASE = 'http://127.0.0.1:8099'
DEST = Path(__file__).resolve().parents[1] / "public/examples"


async def run(browser, lang):
    ctx = await browser.new_context(viewport={"width":390,"height":1420},device_scale_factor=2,
                                    reduced_motion="reduce", color_scheme="light" if lang=="en" else "dark")
    page = await ctx.new_page()
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.set_default_timeout(10000)

    async def route(r):
        if r.request.url.startswith(BASE+'/'):
            await r.continue_()
        else:
            await r.abort()

    async def capture(node, key):
        await node.evaluate("el=>el.scrollIntoView({block:'center'})")
        await page.evaluate("document.fonts.ready")
        png = await node.screenshot(path=f"/tmp/{key}-{lang}.png", animations="disabled")
        if os.environ.get("CAPTURE_16")=="1":
            subprocess.run(["convert","png:-","-strip","-quality","86",str(DEST/f"{key}-{lang}.webp")],input=png,check=True)

    await page.route("**/*",route)
    await page.goto(BASE+"/guide")
    await page.locator(".locale-select").select_option(lang)
    test=page.get_by_test_id
    await test('update-history').click()
    await page.locator('[data-version="1.6"]').click()
    await page.locator('[data-release-feature="playerXp"] a').click()
    total=test("xp-total")
    await expect(total).to_have_text("50 / 100 XP")
    await expect(test("xp-card")).to_be_in_viewport()
    await expect(test("xp-unlock")).to_have_count(0)
    personal=test("mark-personal")
    await page.evaluate("window.__harness.state.failNext=true")
    await personal.click()
    await expect(test("weekly-mission").get_by_role("alert")).to_be_visible()
    await expect(total).to_have_text("50 / 100 XP")
    await expect(personal).to_be_enabled()
    await personal.evaluate("b=>{b.click();b.click()}")
    await expect(total).to_have_text("75 / 100 XP")
    await expect(test("xp-unlock")).to_be_visible()
    await expect(test("xp-streak")).to_be_visible()
    await page.reload()
    await page.locator(".locale-select").select_option(lang)
    await expect(test("xp-card")).to_contain_text({"he":"המסלול השבועי שלי","ru":"Моя неделя","en":"My weekly run"}[lang])
    if not await test("xp-card").evaluate("el=>el.open"):
        await test("xp-card").locator("summary").first.click()
    await expect(total).to_have_text("75 / 100 XP")
    await expect(test("xp-unlock")).to_have_count(0)
    await capture(test("xp-card"),"playerXp")
    await test("mark-together").click()
    await expect(total).to_have_text("100 / 100 XP")
    await personal.click()
    await expect(total).to_have_text("75 / 100 XP")
    await expect(test("xp-streak")).to_have_count(0)
    for width in [320,360,1280,390]:
        await page.set_viewport_size({"width":width,"height":1200})
        assert await test("xp-card").evaluate("n=>n.scrollWidth<=n.clientWidth+1")
    await page.evaluate("window.__go('/guide')")
    await test("update-history").click()
    await page.locator('[data-version="1.6"]').click()
    await page.locator('[data-release-feature="skillMap"] a').click()
    game=test("decisions")
    await expect(game).to_be_in_viewport()
    await game.locator('[data-mode="guided"]').click()
    await expect(test("decision-tip")).to_be_visible()
    await game.locator('[data-choice="1"]').click()
    await test("decision-next").click()
    await game.locator('[data-mode="advanced"]').click()
    await expect(test("decision-tip")).to_have_count(0)
    await expect(game.locator('button[data-choice]:enabled')).to_have_count(6)
    misses=[]
    for i in range(5):
        for width in [320,390]:
            await page.set_viewport_size({"width":width,"height":1200})
            assert await page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        await game.locator('[data-choice="4"]').click()
        correct=await game.locator("[data-choice].bg-primary").get_attribute("data-choice")
        if correct!="4":
            misses.append(correct)
        await test("decision-next").click()
    board=test("skills-map")
    await expect(board.locator('[data-skill="retry"]')).to_have_count(len(misses))
    await test("mistakes").click()
    for i,choice in enumerate(misses):
        await game.locator(f'[data-choice="{choice if i else "4"}"]').click()
        await test("decision-next").click()
    await expect(board.locator('[data-skill="corrected"]')).to_have_count(len(misses)-1)
    await expect(board.locator('[data-skill="retry"]')).to_have_count(1)
    await expect(test("first-score")).to_have_text(f"{5-len(misses)} / 5")
    await expect(board).to_contain_text({"he":"מפת המיומנויות שלי","en":"My skill map","ru":"Карта навыков"}[lang])
    await capture(board,"skillMap")
    await test("mistakes").click()
    await game.locator(f'[data-choice="{misses[0]}"]').click()
    await test("decision-next").click()
    await expect(board.locator('[data-skill="corrected"]')).to_have_count(len(misses))
    await expect(board.locator('[data-skill="retry"]')).to_have_count(0)
    await expect(test("first-score")).to_have_text(f"{5-len(misses)} / 5")
    await page.evaluate("window.__harness.signOut();window.__harness.signIn('guardian');window.__go('/')")
    await expect(test("xp-card")).to_have_count(0)
    await expect(test("skills-map")).to_have_count(0)
    assert not errors,errors
    print(lang,"XP, streak, undo, difficulty, retries, links and permissions OK",flush=True)
    await ctx.close()


async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(**({"executable_path":os.environ["CHROMIUM_PATH"]} if os.environ.get("CHROMIUM_PATH") else {}))
        for lang in ["he","en","ru"]:
            await run(browser,lang)
        await browser.close()


if __name__=="__main__":
    asyncio.run(main())
