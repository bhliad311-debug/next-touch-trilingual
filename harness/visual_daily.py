"""Check the four daily routes, permissions and responsive layouts using local samples only."""
import asyncio, os
from playwright.async_api import async_playwright,expect
BASE='http://127.0.0.1:8099'
async def test(browser,lang,width,dark):
    ctx=await browser.new_context(viewport={'width':width,'height':898},device_scale_factor=1,
                 color_scheme='dark' if dark else 'light',reduced_motion='reduce' if width==320 else 'no-preference')
    page=await ctx.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(16000)
    await page.add_init_script("""for (const account of ['player','coach']) localStorage.setItem('next-touch-appearance:synthetic-'+account,JSON.stringify({system:true,palette:"courtClassic"}))""")
    async def local(route):
        if route.request.url.startswith(BASE+'/'):await route.continue_()
        else:await route.abort()
    await page.route('**/*',local)
    await page.add_locator_handler(page.get_by_test_id('release-close'),lambda:page.get_by_test_id('release-close').click())
    async def go(path,selector):
        await page.evaluate('(p)=>window.__go(p)',path)
        await expect(page.locator(selector).first).to_be_visible()
        await page.evaluate('window.scrollTo(0,0)')
        await page.wait_for_timeout(360)
    async def check(label):
        await page.evaluate('window.scrollTo(0,0)')
        await page.wait_for_timeout(300)
        if lang=='he' and width==402:
            await page.screenshot(path='/tmp/ux-'+label+'-new.png')
        for size in ('','125%'):
            await page.evaluate("s=>document.documentElement.style.fontSize=s",size)
            await page.wait_for_timeout(100)
            bad=await page.evaluate("""()=>[...document.querySelectorAll('html, main, .practice-card, .nt-shortcuts a,.daily-calendar-link, .daily-training a,.daily-goal,.daily-player,.daily-week,.cal-strip,.cal-agenda button,.tr-areas a')].filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+1).map(e=>[e.tagName,e.className,e.clientWidth,e.scrollWidth])""")
            assert not bad,(lang,width,label,size,bad)
        await page.evaluate("document.documentElement.style.fontSize=''")
    await page.goto(BASE+'/guide')
    await page.locator('.topbar .locale-select').select_option(lang)
    await go('/','.practice-card')
    await page.locator('.today-tour .today-intro-head button').click()
    await check('daily')
    await page.locator('.practice-card .stage-action').click()
    await expect(page.locator('.cal-detail')).to_be_visible()
    await go('/training','.daily-calendar-link')
    await check('training')
    await expect(page.locator('.tr-card[data-kind=games]')).to_have_count(0)
    assert await page.locator('.daily-court text').all_text_contents()==list('432561')
    await page.locator('.daily-calendar-link').click()
    await expect(page.locator('.cal-strip')).to_be_visible()
    await go('/progress','.daily-ring')
    await expect(page.locator('.daily-ring')).to_have_attribute('aria-valuenow','50')
    await check('progress')
    await go('/team?tab=calendar&view=week&date=2027-01-03','.daily-week')
    assert await page.locator('.daily-week strong').all_text_contents()==['2','150']
    assert await page.locator('.daily-load i').evaluate_all('els=>els.map(e=>parseInt(e.style.height))')==[66,0,100,0,0,0,0]
    await check('calendar')
    await page.locator('.cal-cell').nth(1).click()
    await page.locator('.daily-empty button').focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('.cal-agenda .cal-event-time')).to_have_text('18:00–19:30')
    await page.locator('.cal-step').last.click()
    await expect(page.locator('.daily-week')).to_have_count(0)
    await go('/training','.daily-calendar-link')
    await page.locator('[data-kind=tactics]').click()
    await expect(page.get_by_test_id('tb-caption')).to_be_visible()
    await page.evaluate("window.__harness.signOut()")
    await page.evaluate("window.__harness.signIn('coach')")
    await go('/training','.tr-card[data-kind=games]')
    await expect(page.locator('.daily-calendar-link')).to_have_count(0)
    await check('coach')
    assert not errors,errors
    print('OK',lang,width,dark,flush=True)
    await ctx.close()

async def main():
    async with async_playwright() as a:
        b=await a.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
        for case in [('he',402,True),('ru',320,False),('en',360,True),('he',320,False),('en',1280,False)]:
            await test(b,*case)
        await b.close()
asyncio.run(main())
