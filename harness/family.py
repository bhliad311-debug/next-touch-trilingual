"""Mocked browser run of one synthetic family: parent code, the parent's own terms step, owner verification and link,
the parent's separate decisions, the child's code and activation, then a withdrawal. Real routes and components,
synthetic adapters, every non-local request denied. Invitations and the legal prerequisites are pretended ready by the
harness only (window.__harness.family.legalOpen); the product constants stay false. Not database or live evidence."""
import asyncio, os, re
from playwright.async_api import async_playwright, expect
B = 'http://127.0.0.1:8099'; OUT = os.environ.get('HARNESS_OUT', '/tmp/browser/family'); os.makedirs(OUT, exist_ok=True)
T = {'he': dict(open='יש לי קוד הזמנה', back='חזרה', send='שליחת הקוד', tab='הזמנות', create='יצירת קוד', close='סגירה', approve='אישור הבקשה', accept='אישור', guardians='הורים והרשאות', grant='הסכמה', decline='סירוב / ביטול הסכמה', withdraw='משיכת ההסכמה', revoke='ביטול קישור'),
     'en': dict(open='I have an invitation code', back='Back', send='Send code', tab='Invitations', create='Create code', close='Close', approve='Approve request', accept='Accept'),
     'ru': dict(open='У меня есть код приглашения', back='Назад', send='Отправить код', tab='Приглашения', create='Создать код', close='Закрыть', approve='Одобрить заявку', accept='Принять')}
CHILD = 'שחקנית 01'; OTHER = 'שחקנית 02'
OVERFLOW = 'document.documentElement.scrollWidth - document.documentElement.clientWidth'
SMALL = """sel => [...document.querySelectorAll(sel)].filter(e => e.offsetParent !== null && e.type !== 'checkbox').map(e => e.getBoundingClientRect()).filter(r => r.width < 43.5 || r.height < 43.5).length"""
async def run():
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM_PATH')); problems = []; denied = []; errors = []
        for lang, width, full in (('he', 390, True), ('en', 360, False), ('ru', 360, False)):
            t = T[lang]; tag = f'{lang}-{width}'
            ctx = await br.new_context(viewport={'width': width, 'height': 844}, locale='he-IL'); page = await ctx.new_page()
            await page.add_locator_handler(page.get_by_test_id("release-close"), lambda: page.get_by_test_id("release-close").click())
            async def gate(route):
                if route.request.url.startswith(B): await route.continue_()
                else: denied.append(route.request.url); await route.abort()
            await page.route('**/*', gate); page.on('pageerror', lambda e: errors.append(str(e))); page.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
            h = lambda js: page.evaluate(f'window.__harness.{js}')
            async def sign(key):
                await h('signOut()'); await page.evaluate(f'window.__harness.signIn("{key}")'); await expect(page.locator('.locale-select')).to_be_visible(); await page.locator('.locale-select').select_option(lang); await expect(page.locator('html')).to_have_attribute('lang', lang)
            async def sign_plain(key):
                await h('signOut()'); await page.evaluate(f'window.__harness.signIn("{key}")')
            async def check(where, sel):
                for name, value in (('overflow', await page.evaluate(OVERFLOW)), ('small targets', await page.evaluate(SMALL, sel))):
                    if value != 0: problems.append(f'{where} {tag}: {name} = {value}')
            nav = page.locator('.mobile-nav'); entry = page.get_by_test_id('invite-entry'); nxt = page.get_by_test_id('request-next'); box = page.get_by_test_id('owner-invites'); card = box.get_by_role('article')
            async def invitations():
                await sign('owner'); await expect(nav).to_be_visible(); await page.evaluate('window.__go("/owner")'); await page.get_by_role('tab', name=t['tab']).click(); await expect(box).to_be_visible()
            async def issue(role):
                await invitations(); selects = box.get_by_role('combobox'); await selects.nth(0).select_option(index=1); await selects.nth(1).select_option(role)
                pick = page.get_by_test_id('invite-athlete'); await expect(pick.locator('option', has_text=CHILD)).to_have_count(1); await pick.select_option(label=CHILD)
                await box.locator('input[type=email]').fill(f'{role}@example.invalid')
                submit = box.get_by_test_id('issue-personal')
                await expect(submit).to_be_disabled()
                await box.locator('form input[type=checkbox]').check()
                await submit.click(); panel = page.get_by_test_id('issued-code'); await expect(panel).to_be_visible(); code = await panel.get_by_test_id('code').inner_text()
                await panel.get_by_role('button', name=t['close'], exact=True).click(); await expect(panel).to_have_count(0); return code
            async def claim(key, code):
                await sign(key); await expect(nav).to_have_count(0); await page.get_by_role('button', name=t['open'], exact=True).click(); await entry.get_by_role('textbox').fill(code)
                await entry.get_by_role('button', name=t['send'], exact=True).click(); await expect(nxt).to_be_visible(); await expect(entry).to_have_count(0)
            async def accept():
                step = page.get_by_test_id('notices-step'); await expect(nxt).to_have_attribute('data-next', 'you'); boxes = step.get_by_role('checkbox'); await expect(boxes).to_have_count(2)
                for i in (0, 1): await expect(boxes.nth(i)).not_to_be_checked()
                go = step.get_by_role('button', name=t['accept'], exact=True); await expect(go).to_be_disabled(); await boxes.nth(0).check(); await expect(go).to_be_disabled()
                await check('terms step', '[data-testid=notices-step] button, [data-testid=notices-step] a, [data-testid=notices-step] label')
                if full: await step.scroll_into_view_if_needed(); await page.screenshot(path=f'{OUT}/parent-terms-{tag}.png')
                await boxes.nth(1).check(); await go.click()
            try:
                await page.goto(B + '/'); await expect(page.locator('.locale-select')).to_be_visible(); await page.evaluate('window.__harness.family.legalOpen = true')
                # ---- parent: a redeemed code is not access; their own step is two separate, unticked boxes ----
                code = await issue('parent'); mark = len(await h('state.calls')); await claim('pending', code); await accept(); await expect(nxt).to_have_attribute('data-next', 'owner'); await expect(nav).to_have_count(0)
                for path in ('/team', '/progress'):
                    await page.evaluate(f'window.__go("{path}")'); await expect(page).to_have_url(re.compile(path)); await expect(nxt).to_be_visible(); await expect(nav).to_have_count(0); await expect(page.get_by_text(CHILD)).to_have_count(0)
                assert not [c for c in (await h('state.calls'))[mark:] if c in ('getTeamWorkspace', 'getProgress', 'getToday', 'getTeamCalendar')], 'a pending account loaded protected data'
                # ---- owner: unknown eligibility blocks; the owner records the band they verified, then the relationship ----
                await invitations(); await expect(card).to_have_count(1); await expect(card).to_contain_text(CHILD); why = card.get_by_test_id('request-blockers'); await expect(why).to_have_attribute('data-next', 'owner'); await expect(why.get_by_role('listitem')).to_have_count(1)
                ok = card.get_by_role('button', name=t['approve'], exact=True); await card.get_by_role('checkbox').check(); await expect(ok).to_be_disabled(); bands = card.get_by_test_id('eligibility'); await expect(bands.get_by_role('button')).to_have_count(3)
                await check('owner parent request', '[data-testid=owner-invites] button, [data-testid=owner-invites] select')
                if full: await card.scroll_into_view_if_needed(); await page.screenshot(path=f'{OUT}/owner-parent-request-{tag}.png')
                await bands.get_by_role('button').nth(0).click(); await expect(bands).to_have_count(0); await expect(why).to_have_attribute('data-next', 'owner'); await expect(ok).to_be_disabled()
                if not full:
                    print(f'{tag}: parent code, own terms step, owner eligibility and request layout — ok'); await ctx.close(); continue
                await card.get_by_role('textbox').fill('סינתטי: נפגשנו באולם עם הילדה'); await expect(ok).to_be_enabled(); await ok.dblclick(); await expect(card).to_have_count(0)
                assert await h('family.links.length') == 1 and await h('family.evidence') == 1, 'the parent approval did not create exactly one link'
                # ---- child: their own step is a short explanation, not adult terms; then they wait for the parent ----
                kid = await issue('trainee'); await claim('pending2', kid); await expect(nxt).to_have_attribute('data-next', 'you'); step = page.get_by_test_id('ack-step'); await expect(page.get_by_test_id('notices-step')).to_have_count(0)
                await expect(step.get_by_role('checkbox')).to_have_count(1); await expect(step.get_by_role('checkbox')).not_to_be_checked(); go = step.get_by_role('button', name='קראתי', exact=True); await expect(go).to_be_disabled()
                await step.scroll_into_view_if_needed(); await page.screenshot(path=f'{OUT}/child-explanation-{tag}.png'); await check('child explanation', '[data-testid=ack-step] button, [data-testid=ack-step] label')
                await step.get_by_role('checkbox').check(); await go.click(); await expect(nxt).to_have_attribute('data-next', 'guardian'); await expect(nav).to_have_count(0); await expect(page.get_by_text(CHILD)).to_have_count(0)
                await page.screenshot(path=f'{OUT}/child-waits-for-parent-{tag}.png'); await check('child waiting', 'main button, main a')
                await invitations(); await expect(card).to_have_count(1); why = card.get_by_test_id('request-blockers'); await expect(why).to_have_attribute('data-next', 'guardian'); await expect(why.get_by_role('listitem')).to_have_count(3)
                await card.get_by_role('checkbox').check(); await expect(card.get_by_role('button', name=t['approve'], exact=True)).to_be_disabled(); await expect(card.get_by_test_id('approval-blocked')).to_be_visible()
                await card.scroll_into_view_if_needed(); await page.screenshot(path=f'{OUT}/owner-child-blocked-{tag}.png')
                # ---- parent, now linked: one child only; accepts the child's documents for the named child, then each purpose separately ----
                await sign('pending'); await expect(nav).to_be_visible(); await page.evaluate('window.__go("/team")'); await expect(page.get_by_text(CHILD).first).to_be_visible(); await expect(page.get_by_text(OTHER)).to_have_count(0)
                await page.locator('.team-nav-more').click(); await page.get_by_role('button', name=t['guardians'], exact=True).click(); docs = page.get_by_test_id('child-docs'); await expect(docs).to_have_attribute('data-state', 'none'); await expect(docs).to_contain_text(CHILD)
                boxes = docs.get_by_role('checkbox'); await expect(boxes).to_have_count(2)
                for i in (0, 1): await expect(boxes.nth(i)).not_to_be_checked()
                send = docs.get_by_role('button', name=t['accept'], exact=True); await expect(send).to_be_disabled(); await boxes.nth(0).check(); await expect(send).to_be_disabled(); await boxes.nth(1).check()
                await check('child documents', '[data-testid=child-docs] button, [data-testid=child-docs] a, [data-testid=child-docs] label'); await docs.scroll_into_view_if_needed(); await page.screenshot(path=f'{OUT}/parent-child-documents-{tag}.png')
                await send.dblclick(); await expect(docs).to_have_attribute('data-state', 'current'); assert await h('family.childDocs.length') == 1, 'a double tap wrote the acceptance twice'
                line = page.get_by_test_id('guardian-next'); await expect(line).to_have_attribute('data-next', 'decide')
                grant = page.get_by_role('button', name=t['grant'], exact=True); await expect(grant).to_have_count(4); await expect(page.get_by_role('button', name=t['withdraw'], exact=True)).to_have_count(0); await expect(page.get_by_role('button', name=t['revoke'])).to_have_count(0)
                await check('guardian panel', 'main button'); await line.scroll_into_view_if_needed(); await page.screenshot(path=f'{OUT}/parent-decides-{tag}.png')
                await grant.nth(0).click(); await expect(page.get_by_role('button', name=t['withdraw'], exact=True)).to_have_count(1); await expect(line).to_have_attribute('data-next', 'decide')
                await grant.nth(1).click(); await expect(line).to_have_attribute('data-next', 'owner')
                await page.get_by_role('button', name=t['decline'], exact=True).nth(2).click(); await page.wait_for_function('window.__harness.family.consents.length === 3'); await expect(grant.nth(3)).to_be_enabled(); await expect(line).to_have_attribute('data-next', 'owner')
                assert await h('family.consents.map(c => c.purpose + ":" + c.granted).join(",")') == 'participation:true,data:true,internal_filming:false'
                # ---- owner activates the child; the child's app opens without any adult-terms receipt of their own ----
                await invitations(); await expect(card.get_by_test_id('request-blockers')).to_have_attribute('data-next', 'owner'); await card.get_by_role('checkbox').check(); await card.get_by_role('button', name=t['approve'], exact=True).click(); await expect(card).to_have_count(0)
                await sign('pending2'); await expect(nav).to_be_visible(); await page.evaluate('window.__go("/")'); await expect(page.get_by_text('אימון יום ראשון').first).to_be_visible(); await page.screenshot(path=f'{OUT}/child-active-{tag}.png')
                assert await h('family.receipts.includes("pending2")') is False, 'the child was asked for adult terms'
                # ---- withdrawal while the child is signed in elsewhere: the child gets a blocked screen with a reason, not load errors ----
                await sign('pending'); await page.evaluate('window.__go("/team")'); await page.locator('.team-nav-more').click(); await page.get_by_role('button', name=t['guardians'], exact=True).click()
                await page.get_by_role('button', name=t['withdraw'], exact=True).first.click(); await page.wait_for_function('window.__harness.family.consents.length === 4'); await expect(page.get_by_test_id('guardian-next')).to_have_attribute('data-next', 'decide')
                before = len(await h('state.calls')); await sign_plain('pending2'); blocked = page.get_by_test_id('access-blocked'); await expect(blocked).to_be_visible(); await expect(blocked).to_have_attribute('data-reason', 'guardian'); await expect(nav).to_have_count(0)
                await expect(page.get_by_text('אימון יום ראשון')).to_have_count(0); await expect(page.get_by_text(CHILD)).to_have_count(0); await expect(blocked.get_by_role('button', name='התנתקות')).to_be_visible(); await expect(blocked.get_by_role('link', name='תנאים, פרטיות ופרטי קשר')).to_be_visible()
                assert not [c for c in (await h('state.calls'))[before:] if c not in ('getMyAccess', 'getMyInvitation')], 'a closed account loaded protected data'
                await check('blocked child', '[data-testid=access-blocked] button, [data-testid=access-blocked] a'); await page.screenshot(path=f'{OUT}/child-blocked-{tag}.png')
                assert await h('family.consents.length') == 4, 'the withdrawal was not kept as its own row'
                # ---- same session: the parent grants again and the child's screen opens on the next check, with nothing cached from before ----
                await sign('pending'); await page.evaluate('window.__go("/team")'); await page.locator('.team-nav-more').click(); await page.get_by_role('button', name=t['guardians'], exact=True).click(); await page.get_by_role('button', name=t['grant'], exact=True).first.click(); await expect(page.get_by_test_id('guardian-next')).to_have_attribute('data-next', 'owner')
                # ---- a new version of the notices closes the approved parent until they accept it themselves ----
                await page.evaluate('window.__go("/")'); await expect(nav).to_be_visible(); await page.evaluate('window.__harness.family.receipts = window.__harness.family.receipts.filter(k => k !== "pending")')
                await page.get_by_role('link', name='התקדמות').first.click(); await page.evaluate('window.dispatchEvent(new Event("focus"))'); await expect(blocked).to_be_visible(timeout=20000); await expect(blocked).to_have_attribute('data-reason', 'terms'); await expect(nav).to_have_count(0)
                await page.screenshot(path=f'{OUT}/parent-new-version-{tag}.png'); step = page.get_by_test_id('notices-step'); await step.get_by_role('checkbox').nth(0).check(); await step.get_by_role('checkbox').nth(1).check(); await step.get_by_role('button', name=t['accept'], exact=True).click(); await expect(nav).to_be_visible()
                # ---- the legal page shows how to ask for review or deletion: an address, no sending, no child detail in any link ----
                await page.evaluate('window.__go("/legal")'); box = page.get_by_test_id('review-request'); await expect(box).to_contain_text('@'); href = await box.get_by_role('link').get_attribute('href'); assert href and href.startswith('mailto:') and '?' not in href, 'the mail link carries extra data'
                await check('review request', '[data-testid=review-request] button, [data-testid=review-request] a'); await box.scroll_into_view_if_needed(); await page.screenshot(path=f'{OUT}/review-request-{tag}.png')
                print(f'{tag}: parent code -> own terms -> owner verifies band and relationship -> child reads explanation -> parent accepts child documents and decides per purpose -> child activated -> withdrawal shows a blocked screen -> new version closes the parent until accepted -> review request — ok')
            except Exception:
                print('FAILED', tag, page.url); print((await page.locator('body').aria_snapshot())[:3500]); await page.screenshot(path=f'{OUT}/failure-{tag}.png'); raise
            await ctx.close()
        await br.close()
        print('denied external requests:', len(denied), sorted(set(u.split('/')[2] for u in denied))[:5], '| page errors:', errors[:3], '| layout problems:', problems)
        assert not errors and not problems
asyncio.run(run())
