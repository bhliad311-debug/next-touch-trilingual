"""Local route tests only. All accounts, quizzes and athlete records are synthetic."""
import asyncio
import json
import os
from pathlib import Path
from playwright.async_api import async_playwright, expect

BASE = 'http://127.0.0.1:8099'
ROOT = Path(__file__).resolve().parents[1]
KID = '00000000-0000-4000-8000-0000000000b1'


async def test(browser, lang):
    context = await browser.new_context(viewport={'width': 360, 'height': 760},
                                        color_scheme='dark' if lang == 'he' else 'light',
                                        reduced_motion='reduce')
    page = await context.new_page()
    await page.add_locator_handler(page.get_by_test_id("release-close"), lambda: page.get_by_test_id("release-close").click())
    page.set_default_timeout(10000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))

    async def local(route):
        if route.request.url.startswith(BASE + '/'):
            await route.continue_()
        else:
            await route.abort()

    await page.route('**/*', local)
    await page.goto(BASE + '/')
    await page.wait_for_function('!!window.__harness')
    await page.evaluate("window.__harness.signIn('player')")
    await page.locator('.locale-select').select_option(lang)
    preview = page.get_by_test_id('player-preview')
    await expect(preview).to_be_visible()
    await expect(preview.get_by_test_id('player-week')).to_have_count(0)
    await preview.locator('a').click()
    card = page.get_by_test_id('athlete-card')
    week = page.get_by_test_id('player-week')
    path = page.get_by_test_id('player-learning')
    mission = card.get_by_test_id('weekly-mission')
    await expect(week.locator('[data-badge]')).to_have_count(4)
    await expect(week).to_contain_text('2 / 3')
    await expect(card.get_by_role('progressbar').first).to_have_attribute('aria-valuenow','50')
    await expect(mission).to_be_visible()
    await expect(path.get_by_role('progressbar')).to_have_attribute('aria-valuenow','0')
    assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    await card.locator('a[href*="assignments"]').click()
    await page.wait_for_url('**/assignments?**')
    assert await page.evaluate("new URLSearchParams(location.search).get('ctx')") == 'trainee:' + KID
    await page.go_back()
    for i, slug in enumerate(['first_rally', 'rotation_basics']):
        await path.get_by_test_id('player-next-lesson').click()
        questions = json.loads((ROOT / 'docs' / 'academy' / (slug + '.json')).read_text())[lang]['quiz']
        for quiz in questions:
            await page.get_by_role('radio', name=quiz['o'][quiz['a']],exact=True).check()
        await page.get_by_role('button',name={'he':'סיום השיעור','en':'Complete lesson','ru':'Завершить урок'}[lang],exact=True).click()
        await expect(page.get_by_test_id('academy-action')).to_be_visible()
        await page.evaluate("window.__go('/progress')")
        await expect(path.get_by_role('progressbar')).to_have_attribute('aria-valuenow',str(i+1))
        await expect(path.get_by_test_id('quiz-near')).to_have_count(1-i)
        await expect(week.locator('[data-badge=combined]')).to_have_count(1)
        await expect(week.locator('[data-badge=knowledge]')).to_have_count(i)
    await page.reload()
    await page.locator('.locale-select').select_option(lang)
    await expect(week.locator('[data-badge]')).to_have_count(6)
    await expect(path.get_by_role('progressbar')).to_have_attribute('aria-valuenow','2')
    await expect(mission).to_be_visible()
    await mission.get_by_test_id('mark-personal').click()
    await expect(mission.get_by_test_id('mark-personal')).to_have_attribute('aria-pressed','true')
    await expect(week.locator('[data-badge]')).to_have_count(6)
    assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    await page.set_viewport_size({'width':360,'height':1100})
    await week.evaluate("e=>e.scrollIntoView({block:'center'})")
    await page.wait_for_timeout(300)
    await week.screenshot(path='/tmp/hub-'+lang+'.png')
    await page.set_viewport_size({'width': 1200,'height': 900})
    await card.screenshot(path='/tmp/hub-full-'+lang+'.png')
    # A missing weekly RPC and an independent failed academy read must not erase sports data.
    await page.evaluate("window.__harness.state.weeklyOffline=true")
    await mission.locator('button').first.click()
    await expect(mission.get_by_test_id('mark-personal')).to_have_count(0)
    await expect(mission.get_by_role('progressbar')).to_have_count(0)
    await expect(week.locator('[data-badge]')).to_have_count(6)
    await page.evaluate("window.__harness.state.learnOffline=true")
    await page.evaluate("window.__go('/assignments')")
    await expect(week).to_have_count(0)
    await page.evaluate("window.__go('/progress')")
    await expect(card.get_by_role('status').get_by_role('button')).to_be_visible()
    await expect(week.locator('[data-badge]')).to_have_count(4)
    await expect(path).to_have_count(0)
    await page.evaluate("window.__harness.state.learnOffline=false")
    await card.get_by_role('status').get_by_role('button').click()
    await expect(week.locator('[data-badge]')).to_have_count(6)
    for role in ['guardian','coach','guardian2']:
        await page.evaluate("window.__harness.signOut()")
        await expect(card).to_have_count(0)
        await page.evaluate("role=>{window.__harness.state.calls=[];window.__harness.signIn(role)}",role)
        if role != 'guardian2':
            await expect(card).to_be_visible()
            await expect(card).to_contain_text('נועם דוגמה')
        else:
            await page.wait_for_function("window.__harness.state.calls.includes('getProgress')")
            await page.wait_for_timeout(350)
            await expect(card).to_have_count(0)
        await expect(week).to_have_count(0)
        await expect(path).to_have_count(0)
        await expect(mission).to_have_count(0)
        assert await page.evaluate("!window.__harness.state.calls.some(n=>['getLearn','getWeeklyMission'].includes(n))")
    assert not errors, errors
    print(lang, 'profile, actions, achievements, reload and role isolation passed',flush=True)
    await context.close()


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(**({'executable_path': os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
        for lang in ['he','en','ru']:
            await test(browser, lang)
        await browser.close()


if __name__ == '__main__':
    asyncio.run(main())
