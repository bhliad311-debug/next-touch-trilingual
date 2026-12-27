"""Daily decisions on synthetic accounts. No requests to external services."""
import asyncio, os
from playwright.async_api import async_playwright, expect
BASE='http://127.0.0.1:8099'
async def run(browser,lang,width):
    ctx=await browser.new_context(viewport={'width':width,'height':810},color_scheme='dark' if lang=='he' else 'light',reduced_motion='reduce')
    page=await ctx.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    async def route(r):
        if r.request.url.startswith(BASE+'/'):await r.continue_()
        else:await r.abort()
    await page.route('**/*',route)
    page.set_default_timeout(9000)
    await page.add_locator_handler(page.get_by_test_id('release-close'),lambda:page.get_by_test_id('release-close').click())
    await page.goto(BASE+'/')
    await page.locator('.locale-select').select_option(lang)
    await page.locator('a[href*="nt-decisions"]').first.click()
    game=page.get_by_test_id('decisions')
    await expect(game.locator('button[data-choice]')).to_have_count(6)
    await expect(game).to_be_in_viewport()
    assert await game.evaluate("g=>g.open")
    await game.evaluate("g=>g.scrollIntoView({block:'center'})")
    for size in [320,360,901,1024,1200,1280,width]:
        await page.set_viewport_size({'width':size,'height':810})
        await page.evaluate("document.fonts.ready")
        assert await page.evaluate("document.documentElement.scrollWidth<=innerWidth"),(lang,size)
    correct=[]
    for i in range(5):
        buttons=game.locator('button[data-choice]')
        assert await buttons.evaluate_all("buttons=>buttons.map(b=>b.dataset.choice)")==['4','3','2','5','6','1']
        boxes=await buttons.evaluate_all("buttons=>buttons.map(b=>b.getBoundingClientRect().toJSON())")
        assert boxes[0]['x'] < boxes[1]['x'] < boxes[2]['x'] and all(min(b['width'],b['height'])>=44 for b in boxes)
        assert await page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        if i in (0,2):await game.screenshot(path=f'/tmp/decisions-{lang}-{i}.png')
        await buttons.first.evaluate('b=>{b.click();b.click()}')
        await expect(game.locator('button[data-choice]:disabled')).to_have_count(6)
        right=await game.locator('button[data-choice].bg-primary').get_attribute('data-choice')
        if right!='4':correct.append(right)
        await game.get_by_test_id('decision-next').click()
    await expect(game.get_by_test_id('first-score')).to_have_text(f'{5-len(correct)} / 5')
    await game.get_by_test_id('mistakes').click()
    for zone in correct:
        await game.locator(f'[data-choice="{zone}"]').click()
        await game.get_by_test_id('decision-next').click()
    await expect(game.get_by_test_id('mistakes')).to_have_count(0)
    await expect(game.get_by_test_id('first-score')).to_have_text(f'{5-len(correct)} / 5')
    await game.get_by_test_id('play-again').click()
    await expect(game.locator('button[data-choice]:enabled')).to_have_count(6)
    assert not errors,errors
    print(lang,width,'placement, tap size, first score, retry, reset OK',flush=True)
    await ctx.close()
async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
        for lang,width in [('he',360),('ru',320),('en',1024)]:await run(browser,lang,width)
        await browser.close()
asyncio.run(main())
