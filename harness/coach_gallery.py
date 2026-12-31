"""Staff and academy gallery. Generate with the local synthetic harness only."""
import asyncio, os, subprocess
from pathlib import Path
from playwright.async_api import async_playwright, expect
BASE='http://127.0.0.1:8099'
OUT=Path(__file__).resolve().parents[1]/'public'/'examples'

async def capture(browser,lang,width,save):
    print('opening',lang,width,flush=True)
    page=await browser.new_page(viewport={'width':width,'height':1150},device_scale_factor=1.5,reduced_motion="reduce")
    page.set_default_timeout(7000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    await page.route("**/*",lambda r:r.continue_() if r.request.url.startswith(BASE+"/") else r.abort())
    await page.add_init_script("sessionStorage.setItem('next-touch-harness-account','coach')")
    await page.clock.set_fixed_time('2027-01-03T14:00:00Z')
    find=page.locator
    async def go(path):
        await page.evaluate("url=>window.__go(url)",path)
    async def shot(key,node):
        await expect(node).to_be_visible()
        await page.evaluate("document.fonts.ready")
        assert await node.evaluate('n=>n.scrollWidth<=n.clientWidth+1'),(lang,key)
        if save:
            await page.mouse.move(0,0)
            await page.add_style_tag(content="nav, [role=navigation]{visibility:hidden!important}.nt33-grid>.nt33-card:nth-child(n+4){display:none!important}")
            raw=await node.screenshot(animations="disabled")
            dest=OUT/f"{key}-{lang}.webp"
            subprocess.run(["convert","png:-","-strip","-quality","82",str(dest)],input=raw,check=True)
            assert dest.stat().st_size<90000
            print(key,lang,dest.stat().st_size,flush=True)
    async def show(selector):
        el=find(selector)
        await expect(el).to_be_visible()
        if not await el.evaluate("e=>e.open"):await el.locator(':scope > summary').first.click()
    try:
        await page.goto(BASE+'/training?mode=learn')
        await expect(find('.aj-levels button').first).to_be_visible()
        await find('.locale-select').select_option(lang)
        await expect(find('html')).to_have_attribute('lang',lang)
        print('ready',lang,flush=True)
        await find('.aj-levels button').last.click()
        await shot("academyPractice",find('.aj-shell'))
        await find('.aj-zones [data-zone="1"]').click()
        await expect(find('[data-explanation]')).to_be_visible()
        for k in ['openCourt','receiveCourt','rallyLab']:
            await show('#nt-'+k)
            await shot(k,find('#nt-'+k))
        await go('/training?mode=court&create=true')
        await show('#nt-quickPlan')
        await shot('quickPlan',find('.nt-plan-summary'))
        await page.get_by_test_id('quick-apply').click()
        await page.get_by_test_id('quick-confirm').click()
        await show('#nt-drillShelf')
        await expect(find('.nt33-card').first).to_be_visible()
        await shot('library',find('.nt33-grid'))
        await show('.nt341-stations')
        for i in range(3):
            await find('.nt341-options button').nth(i).click()
        panel=find('.nt341-stations')
        await expect(panel.locator('[data-group]')).to_have_count(3)
        await panel.locator('button.nt341-go').click()
        await expect(panel.locator('[data-group]').first).to_have_text('C')
        await shot('courtPlan',panel.locator('.nt341-hero'))
        await panel.locator('button.nt341-go').click()
        await panel.locator('button.nt341-go').click()
        await expect(panel.locator('[data-group]')).to_have_count(0)
        await panel.locator('button.nt341-go').click()
        await expect(panel.locator('[data-group]').first).to_have_text('A')
        await go('/team?tab=calendar&date=2027-01-03&session=00000000-0000-4000-8000-0000000000c1')
        await find('.ls34-head').click()
        modal=find('.ls34 dialog')
        await shot('attendance',modal.locator('.ls34-grid'))
        await modal.locator('.ls34-tabs button').nth(1).click()
        await modal.locator('[data-hit=true]').first.click()
        await modal.locator('[data-hit=false]').nth(1).click()
        await shot('livePractice',modal.locator('.ls34-inner'))
        await modal.locator('.ls34-top button').click()
        await find('.cal-detail-head button').click()
        await expect(find('.cal-detail')).to_have_count(0)
        await shot('calendar',find('.cal'))
        await show('.ls34-season')
        await shot('addSession',find('.ls34-season .nt341-hero'))
        await find('.ls34-season textarea').fill("Team goal")
        await find('.ls34-season .ls34-note button').click()
        await find('.nt341-goal button').first.click()
        await expect(find('.nt341-goal button').first).to_have_attribute('aria-pressed','true')
        await find('.nt341-goal button').last.click()
        await expect(find('.nt341-goal button').last).to_have_attribute('aria-pressed','true')
        assert not errors,errors
        print(lang,width,"OK",flush=True)
    except Exception:
        print(errors,(await page.locator('body').inner_text())[:550],flush=True)
        raise
    finally: await page.close()

async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(**({"executable_path":os.environ["CHROMIUM_PATH"]} if os.environ.get("CHROMIUM_PATH") else {}))
        for lang in ['he','ru','en']:
            await capture(browser,lang,390,os.getenv("GENERATE_STILLS")=="1")
            if not os.getenv('STILLS_ONLY'):await capture(browser,lang,320,False)
        await browser.close()
if __name__=='__main__':asyncio.run(main())
