"""Synthetic browser only. Run with NT_FAKE_COURT=1 and with storage off."""
import asyncio
import os
from playwright.async_api import async_playwright,expect
BASE='http://127.0.0.1:8099'
STORAGE=os.getenv('NT_FAKE_COURT')=='1'
async def test(browser,lang,width):
    ctx=await browser.new_context(viewport={'width':width,'height':860},device_scale_factor=2,reduced_motion='reduce')
    page=await ctx.new_page()
    page.set_default_timeout(9000)
    await page.add_locator_handler(page.get_by_test_id('release-close'),lambda:page.get_by_test_id('release-close').click())
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    async def local(route):
        if route.request.url.startswith(BASE+'/'):await route.continue_()
        else:await route.abort()
    await page.route('**/*',local)
    await page.goto(BASE+'/progress')
    await page.locator('.locale-select').select_option(lang)
    await page.wait_for_function('!!window.__harness')
    hub=page.get_by_test_id('development-hub')
    lab=hub.get_by_test_id('role-track')
    await lab.locator('summary').click()
    await expect(lab.locator('select')).to_have_value('outside')
    for i in range(3):
        idx=int(await lab.locator('[data-read-index]').get_attribute('data-read-index'))
        z=[4,1,5,3,6][idx]
        if i==0:
            wrong=z%6+1
            await lab.locator(f'[data-track-zone="{wrong}"]').click()
            await lab.locator(f'[data-track-zone="{(wrong%6)+1}"]').click()
        await lab.locator(f'[data-track-zone="{z}"]').click()
        await lab.locator('[data-track-next]').click()
    summary=lab.locator('[data-track-summary]')
    await expect(summary).to_contain_text('67%')
    await expect(summary).to_contain_text('2 / 3')
    assert await summary.locator('[data-score-fraction]').evaluate('e=>e.offsetHeight<=parseFloat(getComputedStyle(e).lineHeight)+1 && e.scrollWidth<=e.clientWidth+1')
    await expect(summary.locator('[data-miss-review]')).to_have_count(1)
    await expect(summary.locator(f'[data-review-zone="{wrong}"]')).to_contain_text('×')
    await expect(summary.locator('[data-review-zone]')).to_have_count(6)
    assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    await summary.evaluate("e=>e.scrollIntoView({block:'center'})")
    await page.wait_for_timeout(180)
    await summary.screenshot(path='/tmp/nt21-review-'+lang+'.png')
    log=page.get_by_test_id('court-log')
    if STORAGE:
        await log.locator('[data-save-read]').click()
        await expect(log.locator('[data-history-total]')).to_contain_text('2 / 3')
        await page.reload()
        await lab.locator('summary').click()
        await expect(log.locator('[data-history-total]')).to_contain_text('67%')
        await expect(log.locator('[data-save-read]')).to_have_count(0)
        async def switch(who):
            await page.evaluate("window.__harness.signOut()")
            await expect(log).to_have_count(0)
            await page.evaluate("role=>{window.__harness.signIn(role);window.__go('/progress')}",who)
            await expect(page.get_by_test_id('athlete-card')).to_be_visible()
            if who=='player':await lab.locator('summary').click()
            if who=='coach':await page.locator('[data-staff-history] summary').click()
        await switch('coach')
        await expect(log).to_be_visible()
        await expect(log.locator('[data-history-total]')).to_have_count(0)
        await switch('player')
        button=log.locator('[data-share-read]')
        label=await button.inner_text()
        await button.click()
        await expect(button).not_to_have_text(label)
        await switch('coach')
        await expect(log.locator('[data-history-total]')).to_contain_text('67%')
        await expect(log.locator('[data-share-read]')).to_have_count(0)
        await switch('guardian')
        await expect(log).to_have_count(0)
        await switch('player')
        await button.click()
        await expect(button).to_have_text(label)
        await switch('coach')
        await expect(log).to_be_visible()
        await expect(log.locator('[data-history-total]')).to_have_count(0)
    else:
        await expect(log).to_have_count(0)
        assert await page.evaluate("!window.__harness.state.calls.includes('getCourtHistory')")
        await lab.locator('[data-retry-track]').click()
        await expect(lab).to_contain_text('1 / 1')
    assert not errors,errors
    print(lang,width,'round map, score and storage boundary',STORAGE,'OK',flush=True)
    await ctx.close()
async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
        for lang,width in [('he',390),('ru',320),('en',1160)]:await test(browser,lang,width)
        await browser.close()
if __name__=='__main__':asyncio.run(main())
