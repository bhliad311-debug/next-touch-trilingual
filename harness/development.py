"""Local-only 2.0 smoke test. No real profiles or remote services."""
import asyncio
import os
from playwright.async_api import async_playwright,expect

BASE='http://127.0.0.1:8099'
async def test(browser,lang,width):
    ctx=await browser.new_context(viewport={'width':width,'height':820},device_scale_factor=2,
        color_scheme='dark' if lang=='he' else 'light',reduced_motion='reduce')
    page=await ctx.new_page()
    page.set_default_timeout(9000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    async def local(route):
        if route.request.url.startswith(BASE+'/'):
            await route.continue_()
        else:
            await route.abort()
    await page.route('**/*',local)
    await page.goto(BASE+'/guide')
    await page.locator('.locale-select').select_option(lang)
    await page.get_by_test_id('update-history').click()
    await page.locator('[data-version="2.1"]').click()
    await page.locator('[data-release-feature="development"] a').click()
    hub=page.get_by_test_id('development-hub')
    await expect(hub).to_be_in_viewport()
    await expect(hub.get_by_test_id('goal-trend')).to_contain_text('+5')
    await expect(hub.locator('[data-week-focus]')).to_have_count(3)
    action=hub.locator('[data-focus-action]')
    old=await action.inner_text()
    await hub.locator('[data-week-focus="0"]').click()
    assert old!=await action.inner_text()
    track=hub.get_by_test_id('role-track')
    await track.locator('summary').click()
    await expect(track.locator('select')).to_have_value('outside')
    async def capture(part,key):
        await page.set_viewport_size({'width':width,'height':1700})
        await part.evaluate("e=>e.scrollIntoView({block:'center'})")
        await page.wait_for_timeout(220)
        await part.screenshot(path='/tmp/'+key+'-'+lang+'.png')
        await page.set_viewport_size({'width':width,'height':820})
    await capture(hub,'hub20')
    assert await page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    await page.evaluate("window.__go('/guide')")
    await page.get_by_test_id('update-history').click()
    await page.locator('[data-version="2.1"]').click()
    await page.locator('[data-release-feature="roleTrack"] a').click()
    lab=page.locator('#nt-roleTrack[open]')
    await expect(lab).to_be_in_viewport()
    for key in ['outside','opposite','libero','middle','learning','setter']:
        await lab.locator('select').select_option(key)
        buttons=lab.locator('[data-track-zone]')
        await expect(buttons).to_have_count(6)
        order=await buttons.evaluate_all("els=>els.map(e=>+e.dataset.trackZone)")
        side=await lab.locator('[data-track-side]').get_attribute('data-track-side')
        assert order==([4,3,2,5,6,1] if side=='own' else [1,6,5,2,3,4])
        assert await buttons.evaluate_all("els=>els[0].getBoundingClientRect().x<els[2].getBoundingClientRect().x")
        assert await page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    for i in range(3):
        # Miss exactly once on the first setter read.
        if i==0:
            await lab.locator('[data-track-zone="5"]').click()
            await expect(lab.locator('[data-track-next]')).to_have_count(0)
        question=int(await lab.locator('[data-read-index]').get_attribute('data-read-index'))
        answer=[4,2,3,6,1][question]
        await lab.locator(f'[data-track-zone="{answer}"]').click()
        await lab.locator('[data-track-next]').click()
    await expect(lab.locator('[data-track-summary]')).to_contain_text('2 / 3')
    await lab.locator('[data-retry-track]').click()
    await expect(lab).to_contain_text('1 / 1')
    await page.evaluate("window.__harness.signOut()")
    await expect(lab).to_have_count(0)
    await page.evaluate("window.__harness.signIn('guardian');window.__go('/progress')")
    await expect(page.get_by_test_id('athlete-card')).to_be_visible()
    await expect(hub).to_have_count(0)
    assert not errors,errors
    print(lang,width,'development, goal trend, court direction, six tracks, retry and guardian isolation OK',flush=True)
    await ctx.close()

async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
        for lang,width in [('he',390),('ru',320),('en',1160)]:
            await test(browser,lang,width)
        await browser.close()

if __name__=='__main__':
    asyncio.run(main())
