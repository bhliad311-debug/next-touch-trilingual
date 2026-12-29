"""Owner and team workflows against synthetic local fixtures only."""
import asyncio, os
from playwright.async_api import async_playwright, expect
BASE='http://127.0.0.1:8099'

async def run(browser,lang,width):
    ctx=await browser.new_context(viewport={'width':width,'height':885},color_scheme='light' if lang=='ru' else 'dark',
                                  reduced_motion='reduce' if width==320 else 'no-preference')
    page=await ctx.new_page()
    errors=[]
    page.set_default_timeout(10500)
    page.on('pageerror',lambda e:errors.append(str(e)))
    async def local(route):
        if route.request.url.startswith(BASE+'/'): await route.continue_()
        else: await route.abort()
    await page.route('**/*',local)
    await page.add_init_script("""for(const a of ['owner','coach'])localStorage.setItem('next-touch-appearance:synthetic-'+a,JSON.stringify({system:true,palette:'courtClassic'}))""")
    await page.add_locator_handler(page.get_by_test_id('release-close'),lambda:page.get_by_test_id('release-close').click())
    await page.goto(BASE+'/guide')
    async def sign(role,path):
        await page.evaluate("window.__harness.signOut()")
        await page.evaluate("r=>window.__harness.signIn(r)",role)
        await page.locator('.locale-select').first.select_option(lang)
        await page.evaluate('p=>window.__go(p)',path)
    async def fits(name,anchor=None):
        await page.wait_for_timeout(300)
        if anchor:
            await page.locator(anchor).first.evaluate("e=>e.scrollIntoView({block:'start'})")
        else:
            await page.evaluate('window.scrollTo(0,0)')
        await page.wait_for_timeout(300)
        if lang=='he' and width==402: await page.screenshot(path='/tmp/club-'+name+'.png')
        for size in ['','125%']:
            await page.evaluate('s=>document.documentElement.style.fontSize=s',size)
            await page.wait_for_timeout(120)
            bad=await page.evaluate("""()=>[...document.querySelectorAll('html, main, .nt-owner-center, .nt-owner-tabs button, .club-team, .club-invites, .club-index, .club-request, .club-queues button,.club-person,.club-form,.club-steps')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+1).map(e=>[e.tagName,e.className,e.clientWidth,e.scrollWidth])""")
            assert not bad,(name,lang,width,size,bad)
        await page.evaluate("document.documentElement.style.fontSize=''")
    await sign('owner','/owner')
    await expect(page.locator('.club-person')).to_have_count(12)
    await fits('Owner')
    await page.locator('.club-filter button').last.click()
    await expect(page.locator('.club-person')).to_have_count(0)
    await page.locator('.club-filter button').nth(1).click()
    await page.locator('.club-directory input[type=search]').fill('01')
    await expect(page.locator('.club-person')).to_have_count(1)
    await page.locator('.club-person button').click()
    await expect(page.get_by_test_id('invite-athlete')).to_have_value('athlete-1')
    await expect(page.get_by_test_id('issue-personal')).to_be_disabled()
    await expect(page.locator('.club-form input[type=checkbox]')).not_to_be_checked()
    assert not await page.evaluate("window.__harness.state.calls.includes('issueInvitation')")
    await fits('Invite','#club-create')
    await page.locator('.club-form input[type=email]').fill('member@example.invalid')
    await page.locator('.club-form input[type=checkbox]').check()
    await expect(page.get_by_test_id('issue-personal')).to_be_enabled()
    await page.locator('.club-form select').nth(1).select_option('parent')
    await expect(page.locator('.club-form input[type=checkbox]')).not_to_be_checked()
    await expect(page.get_by_test_id('issue-personal')).to_be_disabled()
    await page.get_by_test_id('invite-athlete').select_option('athlete-1')
    await page.locator('.club-form input[type=checkbox]').check()
    await page.get_by_test_id('issue-personal').click()
    code=await page.get_by_test_id('code').inner_text()
    await sign('pending','/')
    await expect(page.locator('.nt-owner-center')).to_have_count(0)
    await page.locator('button').filter(has_text={'he':'יש לי קוד הזמנה','ru':'У меня есть код приглашения','en':'I have an invitation code'}[lang]).first.click()
    await page.locator('#invite-code').fill(code)
    await page.locator('[data-testid=invite-entry] [type=submit]').click()
    await expect(page.get_by_test_id('request-next')).to_have_attribute('data-next','you')
    await fits('Family','.club-steps')
    await sign('owner','/owner')
    await page.locator('[data-page=invites]').click()
    await expect(page.locator('.club-queues button')).to_have_count(1)
    await fits('Queue')
    await page.locator('.club-queues button').press('Enter')
    await expect(page.locator('.club-request')).to_be_focused()
    await expect(page.locator('.club-request input[type=checkbox]')).not_to_be_checked()
    await fits('Request','.club-request')
    await sign('coach','/team?tab=roster')
    await expect(page.locator('.nt-roster .club-face').first).to_be_visible()
    await fits('Team')
    await page.locator('.club-filter button').last.click()
    await expect(page.locator('.nt-roster .club-face')).to_have_count(0)
    await expect(page.get_by_test_id('issued-code')).to_have_count(0)
    await expect(page.locator('.club-request')).to_have_count(0)
    assert not errors,errors
    print(lang,width,'roster, invitation, confirmation reset, pending account, queue, keyboard, role change OK',flush=True)
    await ctx.close()

async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
        for lang,width in [('he',402),('ru',320),('en',360),('he',320),('en',1180)]:
            await run(browser,lang,width)
        await browser.close()
asyncio.run(main())
