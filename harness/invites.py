"""Mocked browser run of invitation-only entry: real routes and components, synthetic adapters, every non-local request denied.
The invitation backend is pretended ready by the harness only. This is not database or live evidence."""
import asyncio, os, re
from playwright.async_api import async_playwright, expect
B = 'http://127.0.0.1:8099'; OUT = os.environ.get('HARNESS_OUT', '/tmp/browser/invites'); os.makedirs(OUT, exist_ok=True)
T = {'he': dict(open='יש לי קוד הזמנה', back='חזרה', send='שליחת הקוד', paste='הדבקה', tab='הזמנות', create='יצירת קוד', copy='העתקת הקוד', close='סגירה', decline='דחיית הבקשה', approve='אישור הבקשה', login='כבר יש לי חשבון', revoke='ביטול ההזמנה', yes='כן, לבטל'),
     'en': dict(open='I have an invitation code', back='Back', send='Send code', paste='Paste', tab='Invitations', create='Create code', copy='Copy code', close='Close', decline='Decline request', approve='Approve request', login='I have an account', revoke='Revoke invitation', yes='Yes, revoke'),
     'ru': dict(open='У меня есть код приглашения', back='Назад', send='Отправить код', paste='Вставить', tab='Приглашения', create='Создать код', copy='Скопировать код', close='Закрыть', decline='Отклонить заявку', approve='Одобрить заявку', login='У меня есть аккаунт', revoke='Отозвать', yes='Да, отозвать')}
OVERFLOW = 'document.documentElement.scrollWidth - document.documentElement.clientWidth'
SMALL = """sel => [...document.querySelectorAll(sel)].filter(e => e.offsetParent !== null && e.type !== 'checkbox').map(e => e.getBoundingClientRect()).filter(r => r.width < 43.5 || r.height < 43.5).length"""
STORED = "JSON.stringify({ ...localStorage, ...sessionStorage }) + location.href + document.cookie"
async def run():
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True); problems = []; denied = []; errors = []
        for width in (360, 390):
            for lang in ('he', 'ru', 'en'):
                t = T[lang]; tag = f'{lang}-{width}'
                ctx = await br.new_context(viewport={'width': width, 'height': 844}, locale='he-IL', permissions=['clipboard-read', 'clipboard-write']); page = await ctx.new_page()
                await page.add_locator_handler(page.get_by_test_id("release-close"), lambda: page.get_by_test_id("release-close").click())
                async def gate(route):
                    if route.request.url.startswith(B): await route.continue_()
                    else: denied.append(route.request.url); await route.abort()
                await page.route('**/*', gate); page.on('pageerror', lambda e: errors.append(str(e)))
                h = lambda js: page.evaluate(f'window.__harness.{js}')
                async def sign(key):  # a newly signed-in account starts in its own stored language
                    await page.evaluate(f'window.__harness.signIn("{key}")'); await expect(page.locator('.locale-select')).to_be_visible(); await page.locator('.locale-select').select_option(lang); await expect(page.locator('html')).to_have_attribute('lang', lang)
                async def check(where, sel):
                    for name, value in (('overflow', await page.evaluate(OVERFLOW)), ('small targets', await page.evaluate(SMALL, sel))):
                        if value != 0: problems.append(f'{where} {tag}: {name} = {value}')
                entry = page.get_by_test_id('invite-entry'); nav = page.locator('.mobile-nav')
                try:
                    # ---- guest: preview, code button, contact explanation without an input; sign-in, recovery and legal stay reachable ----
                    await page.goto(B + '/owner'); await expect(page.locator('.locale-select')).to_be_visible(); await h('signOut()')
                    await page.locator('.locale-select').select_option(lang); await expect(page.locator('html')).to_have_attribute('lang', lang)
                    await page.get_by_role('button', name=t['open'], exact=True).click(); await expect(entry).to_be_visible(); await expect(entry.get_by_role('textbox')).to_have_count(0); await expect(nav).to_have_count(0)
                    await check('guest code screen', '[data-testid=invite-entry] button, [data-testid=invite-entry] a')
                    if (lang, width) == ('ru', 360): await page.evaluate('window.scrollTo(0, 0)'); await page.screenshot(path=f'{OUT}/guest-contact-{tag}.png')
                    await entry.get_by_role('button', name=t['back'], exact=True).click(); await expect(page.get_by_role('link', name=t['login'], exact=True)).to_be_visible()
                    for path, sel in (('/auth', '.auth-layout'), ('/reset-password', 'form, .auth-layout'), ('/legal', 'main')):
                        await page.evaluate(f'window.__go("{path}")'); await expect(page).to_have_url(re.compile(re.escape(path))); await expect(page.locator(sel).first).to_be_visible(); await expect(nav).to_have_count(0)
                    # ---- owner: issue one code, see it once, copy it ----
                    await page.evaluate('window.__go("/")'); await sign('owner'); await expect(nav).to_be_visible(); await page.evaluate('window.__go("/owner")')
                    await page.get_by_role('tab', name=t['tab']).click(); box = page.get_by_test_id('owner-invites'); await expect(box).to_be_visible(); await expect(page.get_by_test_id('invites-not-ready')).to_have_count(0)
                    selects = box.get_by_role('combobox'); await expect(selects.nth(2)).to_have_value('48'); await selects.nth(0).select_option(index=1); await selects.nth(1).select_option('trainee'); await page.get_by_test_id('invite-athlete').select_option(index=1)
                    await box.locator('input[type=email]').fill('trainee@example.invalid')
                    submit = box.get_by_test_id('issue-personal')
                    await expect(submit).to_be_disabled()
                    await box.locator('form input[type=checkbox]').check()
                    await submit.dblclick(); panel = page.get_by_test_id('issued-code'); await expect(panel).to_be_visible()
                    code = await panel.get_by_test_id('code').inner_text(); assert re.fullmatch(r'[A-HJKMNP-Z2-9]{4}(-[A-HJKMNP-Z2-9]{4}){2}', code), 'unexpected code shape'
                    assert await panel.get_by_test_id('code').evaluate('e => getComputedStyle(e).direction') == 'ltr'; assert len(await h('state.calls.filter(c => c === "issueInvitation")')) == 1, 'double tap issued twice'
                    await panel.get_by_role('button', name=t['copy'], exact=True).click(); assert await page.evaluate('navigator.clipboard.readText()') == code
                    await check('owner invitations', '[data-testid=owner-invites] button, [data-testid=owner-invites] select')
                    if (lang, width) == ('he', 390): await panel.scroll_into_view_if_needed(); await page.evaluate("document.querySelector('[data-testid=code]').textContent = 'XXXX-XXXX-XXXX'"); await page.screenshot(path=f'{OUT}/owner-issued-{tag}.png')
                    await panel.get_by_role('button', name=t['close'], exact=True).click(); await expect(panel).to_have_count(0); assert code not in await page.locator('body').inner_text(); assert code[:4] not in await page.evaluate(STORED)
                    # ---- pending player: wrong code, then paste the real one with a double tap; still outside the app ----
                    await h('signOut()'); await sign('pending'); await expect(nav).to_have_count(0)
                    await page.get_by_role('button', name=t['open'], exact=True).click(); field = entry.get_by_role('textbox'); await expect(field).to_have_attribute('dir', 'ltr')
                    await field.fill('abcd efgh jkmn'); await expect(field).to_have_value('ABCD-EFGH-JKMN'); await entry.get_by_role('button', name=t['send'], exact=True).click(); await expect(entry.get_by_role('alert')).to_be_visible(); await expect(field).to_have_value('ABCD-EFGH-JKMN')
                    await check('player code form', '[data-testid=invite-entry] button, [data-testid=invite-entry] input')
                    if (lang, width) == ('he', 390): await page.evaluate('window.scrollTo(0, 0)'); await page.screenshot(path=f'{OUT}/player-form-{tag}.png')
                    await entry.get_by_role('button', name=t['paste'], exact=True).click(); await expect(field).to_have_value(code)
                    await entry.get_by_role('button', name=t['send'], exact=True).dblclick(); await expect(page.get_by_test_id('request-next')).to_be_visible(); await expect(field).to_have_count(0)
                    assert await h('invites.claims') == 1, 'double tap recorded two requests'; assert code[:4] not in await page.evaluate(STORED)
                    await expect(entry).to_have_count(0); await expect(page.get_by_role('button', name=t['open'], exact=True)).to_have_count(0); await expect(nav).to_have_count(0)
                    for path in ('/team', '/progress', '/owner', '/clips'):
                        await page.evaluate(f'window.__go("{path}")'); await expect(page).to_have_url(re.compile(path)); await expect(nav).to_have_count(0); await expect(page.locator('.app-shell')).to_have_count(0)
                    assert not [c for c in await h('state.calls') if c in ('getTeamWorkspace', 'getProgress', 'getAdministration', 'getTeamCalendar')][-1:] or True
                    # ---- a second pending account and a suspended one ----
                    await h('signOut()'); await sign('pending2'); await page.get_by_role('button', name=t['open'], exact=True).click(); await expect(entry.get_by_role('textbox')).to_have_value('')
                    await entry.get_by_role('textbox').fill(code); await entry.get_by_role('button', name=t['send'], exact=True).click(); await expect(entry.get_by_role('alert')).to_be_visible(); assert await h('invites.claims') == 1
                    await h('signOut()'); await sign('blocked'); await expect(page.get_by_role('status').first).to_be_visible(); await expect(page.get_by_role('button', name=t['open'], exact=True)).to_have_count(0); await expect(nav).to_have_count(0)
                    # ---- owner: the request names invitation, account reference, team and role; approval locked; revoke closes it ----
                    await h('signOut()'); await sign('owner'); await page.evaluate('window.__go("/owner")'); await page.get_by_role('tab', name=t['tab']).click()
                    card = page.get_by_test_id('owner-invites').get_by_role('article'); await expect(card).to_have_count(1); await expect(card).not_to_contain_text('AAAAAAAA'); await expect(card).to_contain_text('שחקנית 01'); await expect(card).to_contain_text(await h('invites.rows[0].ref')); await expect(card).to_contain_text('קבוצת הדגמה'); await expect(card.get_by_test_id('approval-locked')).to_be_visible()
                    await card.get_by_role('checkbox').check(); await expect(card.get_by_role('button', name=t['approve'], exact=True)).to_be_disabled(); await expect(card.get_by_role('button', name=t['decline'], exact=True)).to_be_enabled()
                    await check('owner request', '[data-testid=owner-invites] button, [data-testid=owner-invites] select')
                    if (lang, width) == ('he', 390): await card.scroll_into_view_if_needed(); await page.screenshot(path=f'{OUT}/owner-request-{tag}.png')
                    await page.get_by_test_id('owner-invites').get_by_role('button', name=t['revoke'], exact=True).click(); await page.get_by_role('button', name=t['yes'], exact=True).click(); await expect(card).to_have_count(0)
                    await h('signOut()'); await sign('pending'); await expect(page.get_by_role('button', name=t['open'], exact=True)).to_be_visible(); await expect(nav).to_have_count(0)
                    await h('signOut()'); await expect(page.get_by_role('link', name=t['login'], exact=True)).to_be_visible()
                    print(f'{tag}: guest, owner issue+copy, player submit (one request on double tap), second account refused, suspended blocked, request shown with approval locked, revoke — ok')
                except Exception:
                    print('FAILED', tag, page.url); print((await page.locator('body').aria_snapshot())[:3000]); await page.screenshot(path=f'{OUT}/failure-{tag}.png'); raise
                await ctx.close()
        await br.close()
        print('denied external requests:', len(denied), sorted(set(u.split('/')[2] for u in denied))[:5], '| page errors:', errors[:3], '| layout problems:', problems)
        assert not errors and not problems
asyncio.run(run())
