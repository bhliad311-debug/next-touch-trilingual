"""Synthetic family report in the local app. Deny every non-local request."""
import asyncio
import os
from playwright.async_api import async_playwright, expect

BASE = 'http://127.0.0.1:8099'

async def run(browser, lang):
    ctx = await browser.new_context(viewport={'width':360,'height':780}, reduced_motion='reduce')
    page = await ctx.new_page()
    page.set_default_timeout(8500)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    async def local(route):
        if route.request.url.startswith(BASE+'/'):
            await route.continue_()
        else:
            await route.abort()
    await page.route('**/*', local)
    await page.goto(BASE+'/progress')
    await page.wait_for_function('!!window.__harness')
    await page.locator('.locale-select').select_option(lang)
    launch = page.get_by_test_id('open-match-insights')
    await launch.click()
    panel = page.get_by_test_id('match-insights')
    ratio = panel.get_by_test_id('match-fraction')
    rate = panel.locator('[data-profile-rate]')
    land = panel.get_by_test_id('landing-map')
    court = panel.get_by_test_id('contact-map')
    await expect(ratio).to_have_text('17 / 32')
    await expect(rate).to_have_text('53%')
    await expect(panel.locator('[data-efficiency]')).to_contain_text('38%')
    await expect(land.locator('[data-landing="1"]')).to_contain_text('75%')
    assert await land.locator('[data-landing]').evaluate_all("els=>els.map(e=>+e.dataset.landing)")==[1,6,5,2,3,4]
    assert await court.locator('[data-area]').evaluate_all("els=>els.map(e=>+e.dataset.area)")==[4,3,2,5,6,1]
    assert await court.locator('[data-area="4"]').evaluate("e=>e.getBoundingClientRect().left<e.parentElement.lastElementChild.getBoundingClientRect().left")
    async def layout():
        assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert await panel.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    await layout()
    await panel.locator('[data-volume="true"]').click()
    await expect(court.locator('[data-area="4"]')).to_contain_text('53%')
    await court.locator('[data-unknown]').click()
    await expect(court.locator('[data-zone-info]')).to_contain_text('5 / 5')
    await panel.locator('[data-metric="defended"]').click()
    await expect(ratio).to_have_text('10 / 32')
    await court.locator('[data-area="2"]').click()
    await expect(court.locator('[data-zone-info]')).to_contain_text('10 / 10')
    await panel.locator('[data-metric="kill"]').click()
    await panel.locator('[data-older]').click()
    await panel.locator('[data-game="0"]').click()
    await expect(ratio).to_have_text('1 / 4')
    await expect(land).to_have_count(0)
    await panel.locator('[data-newer]').click()
    await panel.locator('[data-game="3"]').click()
    await expect(rate).to_have_text('—')
    await expect(court).to_have_count(0)
    await panel.locator('[data-reset-game]').click()
    await panel.locator('[data-period="3"]').click()
    await expect(ratio).to_have_text('11 / 17')
    await expect(panel.get_by_test_id('trend-comparison')).to_contain_text('+24.7')
    await expect(land).to_have_count(0)
    await panel.locator('[data-period="5"]').click()
    await expect(ratio).to_have_text('16 / 28')
    await expect(panel.get_by_test_id('trend-comparison')).to_have_count(0)
    await panel.locator('[data-period="0"]').click()
    for skill,expected in [('serve','36 / 48'),('receive','18 / 24'),('dig','24 / 24'),('block','0 / 12'),('attack','17 / 32')]:
        await panel.locator('[data-skill="'+skill+'"]').click()
        await expect(ratio).to_have_text(expected)
        await layout()
        if skill=='serve':
            await expect(court).to_have_count(0)
            await panel.locator('[data-metric="ace"]').click()
            await expect(ratio).to_have_text('6 / 48')
    await page.set_viewport_size({'width':360,'height':2200})
    await panel.evaluate("e=>e.scrollIntoView({block:'center'})")
    await page.wait_for_timeout(250)
    await panel.screenshot(path='/tmp/insights-'+lang+'.png')
    await page.set_viewport_size({'width':1280,'height':900})
    await layout()
    # Refetch while the user is still viewing results. No stale data after a denial.
    await page.evaluate("window.__harness.state.statsMode='denied';window.dispatchEvent(new Event('visibilitychange'))")
    unavailable = page.get_by_test_id('stats-unavailable')
    await expect(unavailable).to_be_visible()
    await expect(panel).to_have_count(0)
    await page.evaluate("window.__harness.state.statsMode=undefined")
    await unavailable.locator('button').first.click()
    await expect(ratio).to_have_text('17 / 32')
    await page.evaluate("window.__harness.state.statsMode='empty'")
    await page.locator('[data-profile] .ntp-head button').click()
    await launch.click()
    await expect(rate).to_have_text('—')
    await expect(panel.locator('[data-game]')).to_have_count(0)
    await page.evaluate("window.__harness.state.statsMode='denied'")
    await page.locator('[data-profile] .ntp-head button').click()
    await launch.click()
    await expect(unavailable).to_be_visible()
    await expect(panel).to_have_count(0)
    await expect(launch).to_have_count(0)
    await page.evaluate("window.__harness.state.statsMode=undefined")
    for role in ['guardian','coach','guardian2']:
        await page.evaluate('window.__harness.signOut()')
        await expect(panel).to_have_count(0)
        await page.evaluate('role=>window.__harness.signIn(role)',role)
        if role=='guardian2':
            await page.wait_for_timeout(600)
            await expect(launch).to_have_count(0)
        else:
            await launch.click()
            await expect(ratio).to_have_text('17 / 32')
    # The signed-out example makes no private stats calls.
    await page.evaluate("window.__harness.signOut();window.__harness.state.calls=[]")
    await page.set_viewport_size({'width':360,'height':760})
    await page.evaluate("window.__go('/')")
    await page.locator('[data-open-profile]').click()
    await expect(ratio).to_have_text('34 / 70')
    await expect(land).to_be_visible()
    await expect(page.locator('[data-target][type=range]')).to_have_count(1)
    await layout()
    assert await page.evaluate("!window.__harness.state.calls.includes('readPersonalMatchStats')")
    assert not errors,errors
    print(lang,'performance profile, windows, gaps, outcomes, maps, roles and denial passed',flush=True)
    await ctx.close()

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(**({'executable_path': os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
        for lang in ['he','en','ru']:
            await run(browser,lang)
        await browser.close()

if __name__=='__main__':
    asyncio.run(main())
