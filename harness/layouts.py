"""Layout checks for the rebuilt surfaces, on synthetic data only: widths, languages, dark mode, reduced motion, keyboard, touch targets."""
import re
from datetime import datetime, timezone
from playwright.async_api import expect

TARGETS_TODAY = '.stage-action, .mobile-nav .nav-item, .top-controls .guide-button, .locale-select, .row-link, .wordmark'
TARGETS_CAL = '.att-btn, .seg button, .cal-step, .cal-cell, .cal-today, .cal-event'
SMALL = """sel => [...document.querySelectorAll(sel)].filter(e => e.offsetParent !== null).map(e => e.getBoundingClientRect()).filter(r => r.width < 43.5 || r.height < 43.5).length"""
OVERFLOW = 'document.documentElement.scrollWidth - document.documentElement.clientWidth'
ART_OVER_TEXT = """() => { const a = document.querySelector('.stage-art')?.getBoundingClientRect(); const m = document.querySelector('.stage-main'); if (!a || !m) return -1;
  return [...m.children].filter(c => { const r = c.getBoundingClientRect(); const range = document.createRange(); range.selectNodeContents(c); const t = range.getBoundingClientRect(); return t.width > 0 && t.left < a.right - 1 && t.right > a.left + 1 && r.top < a.bottom && r.bottom > a.top; }).length; }"""
HIDDEN_BY_NAV = """() => { window.scrollTo(0, document.documentElement.scrollHeight); const nav = document.querySelector('.mobile-nav'); if (!nav || getComputedStyle(nav).display === 'none') return 0;
  const last = [...document.querySelectorAll('.main-content a, .main-content button')].filter(e => e.offsetParent !== null).pop(); return last ? Math.max(0, Math.round(last.getBoundingClientRect().bottom - nav.getBoundingClientRect().top)) : 0; }"""

async def _page(br, B, width, denied, **kw):
    ctx = await br.new_context(viewport={'width': width, 'height': 844 if width < 900 else 900}, locale='he-IL', **kw); page = await ctx.new_page()
    await page.add_locator_handler(page.get_by_test_id("release-close"), lambda: page.get_by_test_id("release-close").click())
    async def gate(route):
        if route.request.url.startswith(B): await route.continue_()
        else: denied.append(route.request.url); await route.abort()
    await page.route('**/*', gate); await page.clock.set_fixed_time(datetime(2027, 1, 3, 12, 0, tzinfo=timezone.utc)); return ctx, page

async def layouts(br, B, OUT):
    denied = []; problems = []
    for width in (360, 390, 430, 1280):
        for lang in ('he', 'ru', 'en'):
            ctx, page = await _page(br, B, width, denied); tag = f'{lang}-{width}'
            await page.goto(B + '/'); await expect(page.locator('.practice-card')).to_be_visible()
            await page.locator('.locale-select').select_option(lang); await expect(page.locator('html')).to_have_attribute('lang', lang)
            await expect(page.locator('.stage-time')).to_have_text('17:30')
            for name, value in (('overflow', await page.evaluate(OVERFLOW)), ('small targets', await page.evaluate(SMALL, TARGETS_TODAY)), ('art over text', await page.evaluate(ART_OVER_TEXT)), ('hidden by nav', await page.evaluate(HIDDEN_BY_NAV))):
                if value != 0: problems.append(f'today {tag}: {name} = {value}')
            if (lang, width) in (('ru', 360), ('en', 1280)): await page.evaluate('window.scrollTo(0, 0)'); await page.screenshot(path=f'{OUT}/today-player-{tag}.png')
            await page.evaluate('window.__harness.signOut()'); await page.evaluate('window.__harness.signIn("coach")')
            await page.locator('.locale-select').select_option(lang); await expect(page.locator('html')).to_have_attribute('lang', lang)  # a new account starts in its own language
            action = page.locator('.practice-card .stage-action'); await expect(action).to_have_attribute('href', re.compile('session=')); await action.click()
            await expect(page.locator('.att-sticky')).to_be_visible(); await expect(page.locator('.att-row')).to_have_count(12); await expect(page.locator('html')).to_have_attribute('lang', lang)
            for name, value in (('overflow', await page.evaluate(OVERFLOW)), ('small targets', await page.evaluate(SMALL, TARGETS_CAL)), ('hidden by nav', await page.evaluate(HIDDEN_BY_NAV))):
                if value != 0: problems.append(f'attendance {tag}: {name} = {value}')
            if (lang, width) == ('ru', 360): await page.locator('.att-sticky').scroll_into_view_if_needed(); await page.screenshot(path=f'{OUT}/attendance-coach-{tag}.png')
            await ctx.close()
    print('layouts: 360/390/430/1280 x he/ru/en, Today and attendance:', 'ok' if not problems else problems)
    # A row keeps its place while a mark is saved.
    ctx, page = await _page(br, B, 390, denied); await page.goto(B + '/'); await page.evaluate('window.__harness.signOut()'); await page.evaluate('window.__harness.signIn("coach")')
    await page.locator('.practice-card .stage-action').click(); row = page.get_by_role('group', name='שחקנית 11'); nxt = page.get_by_role('group', name='שחקנית 12'); await expect(row).to_be_visible()
    await row.scroll_into_view_if_needed(); before = await nxt.bounding_box(); await row.get_by_role('button', name='נכח', exact=True).click(); await expect(row.get_by_role('status')).to_contain_text('נשמר'); after = await nxt.bounding_box()
    assert before and after and abs(before['y'] - after['y']) < 1, 'a roster row moved while saving'
    print('attendance: the next row did not move while a mark was saved')
    # Dark mode and signed-out entrance.
    await page.goto(B + '/more'); await page.locator('.nt-settings-panel summary').click(); await page.locator('.mode-row button').nth(1).click(); await expect(page.locator('html')).to_have_class(re.compile('dark'))
    # In-app navigation only: a reload would return the harness to its default account and appearance.
    await page.locator('.mobile-nav .nav-item').first.click(); await expect(page.locator('.practice-card')).to_be_visible(); await expect(page.locator('html')).to_have_class(re.compile('dark')); await page.screenshot(path=f'{OUT}/today-player-dark-390.png')
    await page.locator('.practice-card .stage-action').click(); await expect(page.locator('.cal-detail')).to_be_visible(); await expect(page.locator('html')).to_have_class(re.compile('dark')); await page.evaluate('window.scrollTo(0, 0)'); await page.screenshot(path=f'{OUT}/calendar-player-dark-390.png')
    await page.goto(B + '/more'); await page.locator('.nt-settings-panel summary').click(); await page.locator('.mode-row button').nth(0).click(); await expect(page.locator('html')).not_to_have_class(re.compile('dark'))
    await page.goto(B + '/'); await page.evaluate('window.__harness.signOut()'); entry = page.get_by_role('link', name='כבר יש לי חשבון'); await expect(entry).to_be_visible(); await expect(page.locator('main a[href^="/auth"]')).to_have_count(1); await expect(page.locator('.mobile-nav')).to_have_count(0)
    await page.screenshot(path=f'{OUT}/entrance-390.png')
    await entry.click(); await expect(page).to_have_url(re.compile('/auth')); await expect(page.locator('.auth-layout')).to_be_visible(); await page.screenshot(path=f'{OUT}/auth-390.png')
    if await page.evaluate(OVERFLOW) != 0: problems.append('auth 390: overflow')
    await ctx.close()
    print('dark mode, signed-out entrance (one sign-in link) and sign-in screen captured')
    # Reduced motion and keyboard.
    ctx, page = await _page(br, B, 390, denied, reduced_motion='reduce'); await page.goto(B + '/'); action = page.locator('.practice-card .stage-action'); await expect(action).to_be_visible()
    assert await action.evaluate('e => getComputedStyle(e).transitionDuration') in ('0s', '0s, 0s'), 'transition still runs with reduced motion'
    await page.get_by_role('region', name=re.compile('סיור קצר')).get_by_role('button', name='דילוג').click()
    await page.locator('.wordmark').focus()  # start from the top of the page, as a keyboard user arriving would
    for _ in range(12):
        await page.keyboard.press('Tab')
        if await action.evaluate('e => e === document.activeElement'): break
    assert await action.evaluate('e => e === document.activeElement'), 'the event action is not reachable by keyboard'
    await page.keyboard.press('Enter'); await expect(page).to_have_url(re.compile(r'tab=calendar.*session='))
    await ctx.close()
    print('reduced motion: no transition; keyboard: Tab reaches the event action and Enter opens the exact event')
    print('layout denied external requests:', len(denied))
    assert not problems, problems
