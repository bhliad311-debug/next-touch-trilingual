"""Synthetic coach editor. No network beyond loopback, no real session writes."""
import asyncio, os
from playwright.async_api import async_playwright, expect
BASE='http://127.0.0.1:8099'
async def exercise(browser,lang,width):
    page=await browser.new_page(viewport={'width':width,'height':810}, reduced_motion="reduce")
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(9500)
    async def local(route):
        if route.request.url.startswith(BASE+'/'):await route.continue_()
        else:await route.abort()
    await page.route('**/*', local)
    await page.goto(BASE+'/guide')
    await page.evaluate("window.__harness.signIn('coach')")
    await page.locator('.locale-select').select_option(lang)
    await expect(page.locator('.locale-select')).to_have_value(lang)
    test=page.get_by_test_id
    await test('update-history').click()
    await page.locator('[data-version="1.8"]').click()
    await page.locator('[data-release-feature="quickPlan"] a').click()
    box=page.locator('#nt-quickPlan[open]')
    await expect(box).to_be_in_viewport()
    await expect(test('quick-groups')).to_have_text("2 + 2 + 2 + 2 + 2 + 2 = 12")
    await expect(box.locator('[data-plan-row]')).to_have_count(9)
    assert await box.evaluate("n=>n.scrollWidth<=n.clientWidth+1")
    first=box.locator('[data-plan-row="exercise"]').first
    await first.locator("summary").click()
    await expect(first.locator('strong')).to_have_count(2)
    await first.locator("summary").click()
    await test('quick-level').select_option("start")
    await test('quick-net').check()
    await test('quick-apply').click()
    await test('quick-cancel').click()
    await expect(test('quick-confirm')).to_have_count(0)
    balls=box.locator('input[type="number"]').first
    await balls.fill("2")
    await expect(box.get_by_role('alert')).to_be_visible()
    await expect(test('quick-apply')).to_have_count(0)
    await balls.fill("3")
    await expect(test('quick-groups')).to_have_text("4 + 4 + 4 = 12")
    await test("quick-apply").click()
    await test("quick-net").uncheck()
    await expect(test("quick-confirm")).to_have_count(0)
    await test("quick-apply").click()
    await test("quick-confirm").click()
    await expect(box.get_by_role("status")).to_be_visible()
    await expect(page.locator('form input[type=text]').nth(1)).to_have_value({'he':'מראה בתנועה','ru':'Зеркало','en':'Mirror movement'}[lang])
    await page.evaluate("window.__harness.signOut();window.__harness.signIn('player')")
    await expect(test('quick-plan')).to_have_count(0)
    assert not errors,errors
    print(lang,width,"coach template, equipment, replacement, locale and role switch OK",flush=True)
    await page.close()
async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
        for lang,width in [('he',390),('ru',320),('en',1200)]: await exercise(browser,lang,width)
        await browser.close()
asyncio.run(main())
