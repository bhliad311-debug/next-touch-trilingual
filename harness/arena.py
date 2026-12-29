"""Isolated real screens with a local demo and explicitly synthetic library/report data."""
import asyncio, os
from playwright.async_api import async_playwright, expect
BASE='http://127.0.0.1:8099'

async def run(browser,lang,width):
    ctx=await browser.new_context(viewport={'width':width,'height':880 if width>360 else 690},color_scheme='light' if lang=='ru' else 'dark',reduced_motion='reduce' if width<=360 else 'no-preference')
    page=await ctx.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(9000)
    page.set_default_navigation_timeout(30000)
    async def local(route):
        if route.request.url.startswith(BASE+'/'): await route.continue_()
        else: await route.abort()
    await page.route('**/*',local)
    await page.add_init_script("""localStorage.setItem('next-touch-appearance:synthetic-player',JSON.stringify({system:true,palette:"courtClassic"}));sessionStorage.setItem('arena-fixture','1');localStorage.setItem('next-touch-release:synthetic-player','2.1.4')""")
    close=page.get_by_test_id('release-close')
    await page.add_locator_handler(close,lambda:close.click())
    await page.goto(BASE+'/guide')
    await page.locator('.locale-select').first.select_option(lang)
    L=page.locator
    async def go(path):
        await page.evaluate('p=>window.__go(p)',path)
    async def check(label,anchor,align=True):
        node=L(anchor).first
        await expect(node).to_be_visible()
        await page.wait_for_timeout(300)
        if align: await node.evaluate("e=>e.scrollIntoView({block:'start',behavior:'instant'})")
        await page.wait_for_timeout(200)
        if lang=='he' and width==390: await page.screenshot(path='/tmp/arena-'+label+'.png')
        for zoom in ('','125%'):
            await page.evaluate('s=>document.documentElement.style.fontSize=s',zoom)
            await page.wait_for_timeout(100)
            overflow=await page.evaluate("""()=>[...document.querySelectorAll('html,main,.mc-live-sticky,.nt-run,.mc-score-tools button,.mc-stats,.nt-feedback-dialog,.nt-feedback-scroll,.nt-report-tabs button,.nt-reports,.nt-report-detail,.nt-collection,.nt-shelf,.nt-lesson,.nt-reading,.nt-shelf-filter,.account-summary')].filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+1).map(e=>[e.className,e.scrollWidth,e.clientWidth])""")
            assert not overflow,(label,lang,width,zoom,overflow,errors)
        await page.evaluate("document.documentElement.style.fontSize=''")
    try:
        await go('/training?mode=library')
        await check('Library','.nt-shelf')
        await expect(L('.nt-shelf-item')).to_have_count(3)
        await L('.nt-shelf-filter summary').click()
        await L('.nt-shelf-extra select').first.select_option('intro')
        await expect(L('.nt-shelf-item')).to_have_count(0)
        await L('.nt-shelf-options button').click()
        await L('.nt-shelf-item').first.click()
        await check('Drill','.nt-reading')
        await go('/training?mode=learn')
        await L('.nt-study>button.nt-collection').click()
        await expect(L('#nt-lesson-search')).to_be_focused()
        await check('Lessons','#nt-lesson-search')
        await L('#nt-lesson-search input').first.fill('zzzz-none')
        await expect(L('.nt-lessons article')).to_have_count(0)
        await L('#nt-lesson-search button').click()
        await expect(L('.nt-lessons article')).to_have_count(5)
        await go('/auth')
        await check('Account','.auth-layout')
        await L('.account-summary summary').press('Enter')
        await expect(L('.account-summary textarea')).to_be_visible()
        await L('#nt-feedback').click()
        await check('Feedback','.nt-feedback-dialog',False)
        await L('.nt-report-tabs button').last.click()
        await L('.nt-reports select').first.select_option('resolved')
        await expect(L('.nt-report-empty')).to_be_visible()
        await L('.nt-reports select').first.select_option('')
        await L('button.nt-feedback-card').click()
        await check('Reply','.nt-report-detail',False)
        await page.keyboard.press('Escape')
        await page.evaluate('window.__harness.signOut()')
        await go('/')
        await L('[data-quick-demo]').click()
        await check('Empty','.mc-live-sticky')
        await L('.ntg-toggle input').uncheck()
        scores=[0,0]
        for ch in ('ABBAABAA' if width==390 else 'AB'):
            i=int(ch=='B')
            if not sum(scores):
                await L('.mc-point-buttons button').nth(i).dblclick()
                await page.wait_for_timeout(400)
            else:
                await page.wait_for_timeout(390)
                await L('.mc-point-buttons button').nth(i).click()
            scores[i]+=1
            await expect(page.get_by_test_id('score-'+ch.lower())).to_have_text(str(scores[i]))
            await expect(L('.mc-point-buttons button').first).to_be_enabled()
            if width==390 and sum(scores)<=7:
                # Assign the original rally rather than adding a new point.
                actions=['הנחתה מנצחת','חסימה','הנחתה מנצחת','הנחת כדור','הנחתה מנצחת','הנחתה מנצחת','חסימה']
                zone=[4,3,2,4,2,4,3][sum(scores)-1]
                await L('.mc-score-tools button').last.click()
                dialog=L('.mc-rally-detail')
                await dialog.get_by_role('button',name=actions[sum(scores)-1],exact=True).click()
                await dialog.locator('.mc-player-grid button').nth(1).click()
                await dialog.get_by_role('button',name='אזור '+str(zone),exact=True).click()
                await dialog.locator('.mc-actions .mc-primary').click()
                await expect(dialog).to_have_count(0)
                await expect(page.get_by_test_id('score-'+ch.lower())).to_have_text(str(scores[i]))
        await check('Live','.mc-live-sticky')
        await L('.mc-score-tools button').first.click()
        await expect(L('.nt-run li')).to_have_count(sum(scores)-1)
        await L('.nt-run + .mc-actions button').last.click()
        await expect(L('.nt-comparison')).to_have_count(9)
        await check('Stats','.mc-stat-tiles')
        await expect(L('.mc-zone-stats .mc-zone-counts i')).to_have_count(12)
        if width==390:
            await check('Zones','.mc-zone-stats')
            assert await L('.mc-zone-stats').first.locator('.mc-zone-counts b').all_text_contents()==['2','1','1','0','0','0']
            heat=await L('.mc-zone-stats .mc-zone-counts i').evaluate_all("items=>items.map(e=>Number(e.style.opacity))")
            assert heat[0]>heat[1]==heat[6]>heat[3]==0,heat
            bars=await L('.nt-comparison').evaluate_all("rows=>rows.map(e=>e.querySelector('i').style.width)")
            assert bars[0]=='100%' and bars[3]=='50%' and bars[5]=='25%',bars
        assert not errors,errors
        print(lang,width,'catalog, lesson jump/reset, account, reports, score, undo and stats OK',flush=True)
    except Exception:
        print(lang,width,errors,await page.evaluate("document.body.innerText.slice(-380)"),flush=True)
        await page.screenshot(path='/tmp/arena-fail.png')
        raise
    finally: await ctx.close()

async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
        await run(browser,'he',390)
        await asyncio.gather(*(run(browser,l,w) for l,w in [('ru',320),('en',360),('he',320),('en',1100)]))
        await browser.close()
asyncio.run(main())
