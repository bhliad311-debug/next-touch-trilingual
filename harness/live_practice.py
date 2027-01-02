"""Staff calendar, live observations, weekly handoff and release links on synthetic data only."""
import asyncio
import os
from playwright.async_api import async_playwright, expect
from releases import BASE, check_live_release

async def test(browser,lang,width):
    page=await browser.new_page(viewport={"width":width,"height":850},color_scheme="dark" if lang=="he" else "light",reduced_motion="reduce")
    page.set_default_timeout(10000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    await page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(BASE+"/") else r.abort())
    await page.add_init_script("sessionStorage.setItem('next-touch-harness-account','coach')")
    await page.goto(BASE+"/guide")
    await page.locator('.locale-select').select_option(lang)
    await check_live_release(page)
    url="/team?tab=calendar&date=2027-01-03&session=00000000-0000-4000-8000-0000000000c1"
    await page.evaluate("url=>window.__go(url)",url)
    live=page.get_by_test_id("live-practice")
    await live.locator(".ls34-head").click()
    modal=live.locator("dialog")
    async def fit():
        assert await modal.evaluate("n=>n.scrollWidth<=n.clientWidth+1"),lang
    await fit()
    await expect(modal.locator(".ls34-grid button:disabled")).to_have_count(8)
    await modal.locator(".ls34-inner > button:not(.ls34-main)").click()
    await modal.locator(".ls34-grid button").last.click()
    await page.evaluate("window.__harness.state.failNext=true")
    save=modal.locator(".ls34-inner > button.ls34-main")
    await save.click()
    await expect(modal.get_by_role("alert")).to_be_visible()
    await save.click()
    await expect(modal.locator(".ls34-person")).to_have_count(3)
    assert await page.evaluate("window.__harness.state.writes")==3
    await fit()
    await modal.locator(".ls34-dial button.ls34-main").click()
    await expect(modal.get_by_role("timer")).not_to_have_text("02:00")
    await modal.locator(".ls34-dial button.ls34-main").click()
    yes=modal.locator('[data-hit=true]')
    await yes.first.click()
    await modal.locator('[data-hit=false]').nth(1).click()
    await modal.locator('.ls34-split:visible button').first.click()
    await expect(modal.locator(".ls34-track [data-on=true]")).to_have_count(1)
    await modal.locator('[data-hit=false]').nth(1).click()
    await yes.nth(2).click()
    await modal.locator(".ls34-split:visible button").last.click()
    await expect(modal.locator(".ls34-person").first).to_contain_text("04")
    await yes.first.click()
    await fit()
    if lang=="he":
        await modal.screenshot(path="/tmp/live-coach-34.png")
    await modal.locator(".ls34-tabs button").last.click()
    await expect(modal.locator(".ls34-inner > button")).to_have_count(6)
    await modal.locator(".ls34-inner > button").last.click()
    await expect(modal.locator(".ls34-person").last).to_contain_text("11")
    await modal.locator(".ls34-tabs button").last.click()
    await fit()
    await modal.locator(".ls34-note textarea").fill("Group focus")
    await modal.locator(".ls34-note button").click()
    await expect(modal.locator(".ls34-note [role=status]")).to_be_visible()
    await modal.locator(".ls34-top button").click()
    await expect(page.get_by_text("Group focus",exact=False).last).to_be_visible()
    saved=await page.get_by_text("Group focus",exact=False).last.inner_text()
    assert "שחקנית" not in saved and "athlete-" not in saved and "4 / 10" in saved
    # The last unmarked player is marked absent elsewhere before the first bulk save.
    await live.locator(".ls34-head").click()
    await modal.locator(".ls34-tabs button").first.click()
    last=modal.locator(".ls34-grid button").last
    await last.click()
    await page.evaluate("""window.__harness.call('saveTeamAction',{data:{kind:'attendance',sessionId:'00000000-0000-4000-8000-0000000000c1',athleteId:'athlete-12',state:'absent'}})""")
    before=await page.evaluate("window.__harness.state.writes")
    await save.click()
    await expect(modal.get_by_role("alert")).to_be_visible()
    await expect(last).to_be_disabled()
    await expect(last).to_have_attribute("aria-pressed","false")
    assert await page.evaluate("window.__harness.state.writes")==before
    await modal.locator(".ls34-top button").click()
    await page.locator(".cal-detail-head button").click()
    season=page.locator(".ls34-season")
    await season.locator("summary").first.click()
    await expect(season.locator(".ls34-inner > button")).to_have_count(2)
    await season.locator(".ls34-inner > button").last.click()
    await season.locator("textarea").fill("Weekly focus")
    await season.locator(".ls34-note button").click()
    await expect(season.locator(".ls34-note [role=status]")).to_be_visible()
    await season.locator("details summary").click()
    await expect(season.locator("details")).to_contain_text("Weekly focus")
    await expect(season.locator("details")).not_to_contain_text("Group focus")
    assert await season.evaluate("n=>n.scrollWidth<=n.clientWidth+1")
    await page.evaluate("url=>window.__go(url)",url.replace('01-03','01-07').replace('00c1','00c3'))
    await expect(page.locator(".cal-detail-head h4")).to_have_text("אימון נוסף")
    await expect(live).to_have_count(0)
    await page.evaluate("window.__harness.signOut()")
    await page.evaluate("window.__harness.signIn('guardian')")
    await page.evaluate("url=>window.__go(url)",url)
    await expect(page.locator(".cal-detail-head h4")).to_have_text("אימון יום ראשון")
    await expect(live).to_have_count(0)
    await expect(season).to_have_count(0)
    assert not errors,errors
    print(lang,width,"passed",flush=True)
    await page.close()

async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"),args=["--disable-gpu"])
        for lang,width in [("he",390),("ru",320),("en",1024)]:
            await test(browser,lang,width)
        await browser.close()
if __name__=="__main__":
    asyncio.run(main())
