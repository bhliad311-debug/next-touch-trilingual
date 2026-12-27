"""Build 05 browser evidence, synthetic only. Part A drives the real signed-out Preview (every non-local request denied);
part B drives the harness (real routes and components over invented adapters). Mocked browser evidence, not device or Cloud proof."""
import asyncio, os, re
from datetime import datetime, timezone
from playwright.async_api import async_playwright, expect
D = 'http://localhost:8080'; H = 'http://127.0.0.1:8099'; OUT = os.environ.get('HARNESS_OUT', '/tmp/browser/mobile'); os.makedirs(OUT, exist_ok=True)
OVERFLOW = 'document.documentElement.scrollWidth - document.documentElement.clientWidth'
SMALL = """sel => [...document.querySelectorAll(sel)].filter(e => e.offsetParent !== null).map(e => e.getBoundingClientRect()).filter(r => r.width < 43.5 || r.height < 43.5).length"""
UUID = re.compile(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}')
expect.set_options(timeout=12000)
async def inview(loc, height):
    await expect(loc).to_be_visible(); b = await loc.bounding_box(); assert b and b['y'] >= 0 and b['y'] + b['height'] <= height + 0.5, f'not inside the viewport: {b}'
async def page_for(br, base, width, height, denied, errors, **kw):
    ctx = await br.new_context(viewport={'width': width, 'height': height}, locale='he-IL', device_scale_factor=2, **kw); page = await ctx.new_page()
    await page.add_locator_handler(page.get_by_test_id("release-close"), lambda: page.get_by_test_id("release-close").click())
    async def gate(route):
        if route.request.url.startswith(base): await route.continue_()
        else: denied.append(route.request.url); await route.abort()
    await page.route('**/*', gate); page.on('pageerror', lambda e: errors.append(str(e))); return ctx, page
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True); denied = []; errors = []
        # ───── A. real signed-out Preview ─────
        ctx, page = await page_for(br, D, 390, 844, denied, errors); btn = lambda t: page.get_by_role('button', name=t, exact=True)
        try:
            await page.goto(D + '/'); demo = page.get_by_role('link', name='הדגמת משחק', exact=True)
            await inview(demo, 844); await expect(page.locator('main a[href^="/auth"]')).to_have_count(1); await expect(page.locator('.pv img[src*="team"]')).to_have_count(0)
            await expect(page.locator('.pv')).to_contain_text('תצוגה מקדימה'); await expect(page.locator('.pv')).to_contain_text('עדיין לא נפתחו')
            await page.mouse.move(2, 2); await page.screenshot(path=f'{OUT}/preview-390.png')
            await demo.click(); await page.wait_for_function("() => { const r = document.getElementById('match-demo').getBoundingClientRect(); return Math.abs(r.top) < 40; }")
            await inview(btn('התחלת הדגמה'), 844); await inview(btn('משחק מוכן בלחיצה אחת'), 844)
            print('preview: one tap on "הדגמת משחק" (visible without scrolling at 390) brings "התחלת הדגמה" into view; one sign-in link; no photograph; labelled as a preview')
            await btn('משחק מוכן בלחיצה אחת').click(); a = page.get_by_test_id('score-a'); b = page.get_by_test_id('score-b')
            await expect(a).to_have_text('0'); await expect(b).to_have_text('0'); await expect(page.get_by_text('הגשה · צד B · #9 · יובל', exact=True)).to_be_visible()
            await btn('נקודה לצד A').click(); await expect(a).to_have_text('1'); await btn('פירוט לנקודה האחרונה').click(); await btn('טעות הגשה').click(); await btn('#9 · יובל').click(); await btn('שמירת פירוט לאותה נקודה').click(); await expect(a).to_have_text('1')
            await btn('נקודה לצד A').click(); await expect(a).to_have_text('2'); await btn('פירוט לנקודה האחרונה').click(); await btn('הנחתה מנצחת').click(); await btn('#7 · חן').click(); await btn('אזור 4').click(); await btn('שמירת פירוט לאותה נקודה').click(); await expect(a).to_have_text('2')
            await btn('נקודה לצד B').click(); await expect(b).to_have_text('1'); await page.locator('.mc-scoreboard').evaluate('e => e.scrollIntoView({block:"center"})'); await page.mouse.move(2, 2); await page.screenshot(path=f'{OUT}/game-390.png')
            await btn('ביטול פעולה אחרונה').click(); await expect(b).to_have_text('0'); await btn('פירוט לנקודה האחרונה').click(); await btn('אזור 2').click(); await btn('שמירת פירוט לאותה נקודה').click(); await expect(a).to_have_text('2'); await expect(b).to_have_text('0')
            print('quick rehearsal: ready set, B #9 serving; B serve error -> A kill zone 4 -> B point = 2-1; undo = 2-0; zone corrected to 2 without changing the score')
            await btn('התחלת הדגמה מחדש').click(); await expect(a).to_have_text('0'); await expect(page.get_by_text('הגשה · צד B · #9 · יובל', exact=True)).to_be_visible()
            await btn('חזרה לפתיחה').click(); await expect(btn('התחלת הדגמה')).to_be_visible(); await expect(a).to_have_count(0)
            await btn('משחק מוכן בלחיצה אחת').click(); await expect(a).to_have_text('0'); await btn('נקודה לצד A').click(); await expect(a).to_have_text('1'); await page.reload(); await expect(btn('התחלת הדגמה')).to_be_visible(); await expect(a).to_have_count(0)
            print('reset starts a fresh ready set; "חזרה לפתיחה" returns to the launcher; a refresh clears the demo')
            assert await page.evaluate(OVERFLOW) == 0 and not errors, errors; assert not [u for u in denied if 'supabase' in u or '_serverFn' in u], denied
        except Exception:
            print('FAILED A', page.url); print(await page.locator('body').aria_snapshot()); await page.screenshot(path=f'{OUT}/failure.png'); raise
        await ctx.close()
        # small phone: the correction sheet keeps its side, actor and confirmation in view
        for lang, quick, point, detail, action, save, actor in (('he', 'משחק מוכן בלחיצה אחת', 'נקודה לצד A', 'פירוט לנקודה האחרונה', 'טעות הגשה', 'שמירת פירוט לאותה נקודה', 'צד B'), ('en', 'Ready game in one tap', 'Point for side A', 'Detail the last point', 'Serve error', 'Save detail on the same point', 'Side B'), ('ru', 'Готовый матч одним нажатием', 'Очко стороне A', 'Детали последнего очка', 'Ошибка подачи', 'Сохранить детали того же очка', 'B')):
            ctx, page = await page_for(br, D, 360, 640, denied, errors); btn = lambda t: page.get_by_role('button', name=t, exact=True)
            try:
                await page.goto(D + '/'); await expect(btn('התחלת הדגמה')).to_be_visible()
                if lang != 'he': await page.get_by_role('combobox', name='שפה', exact=True).select_option(lang)
                await inview(page.locator('.pv-primary'), 640); await btn(quick).click(); await expect(page.get_by_test_id('score-a')).to_have_text('0'); await btn(point).click(); await expect(page.get_by_test_id('score-a')).to_have_text('1')
                assert await page.evaluate(SMALL, '.mc-point-buttons button, .mc-score-tools button') == 0; assert await page.evaluate(OVERFLOW) == 0, lang
                await btn(detail).click(); await btn(action).click(); await inview(btn(save), 640); head = page.locator('.mc-rally-detail h3').first; await expect(head).to_contain_text(actor); await inview(head, 640)
                await page.wait_for_function("() => document.querySelector('.mc-drawer').getAnimations().every(a => a.playState !== 'running')"); await page.screenshot(path=f'{OUT}/game-sheet-{lang}-360x640.png')
                await btn(save).click(); await expect(page.get_by_test_id('score-a')).to_have_text('1')
            except Exception:
                print('FAILED sheet', lang); print(await page.locator('body').aria_snapshot()); await page.screenshot(path=f'{OUT}/failure.png'); raise
            await ctx.close()
        print('360x640 he/en/ru: main action visible, quick set scores, sheet shows the acting side and its confirmation inside the screen, no overflow')
        # ───── B. harness: signed-in screens over synthetic adapters ─────
        ctx, page = await page_for(br, H, 390, 844, denied, errors); await page.clock.set_fixed_time(datetime(2027, 1, 3, 12, 0, tzinfo=timezone.utc))
        go = lambda path: page.evaluate(f'window.__go("{path}")'); sign = lambda k: page.evaluate(f'window.__harness.signOut(); window.__harness.signIn("{k}")')
        async def no_tour():
            tour = page.locator('.today-tour')
            if await tour.count(): await tour.get_by_role('button', name='דילוג').click()
        try:
            await page.goto(H + '/'); await expect(page.locator('.practice-card')).to_be_visible(); await expect(page.locator('.today-tour')).to_be_visible(); await no_tour()
            await expect(page.locator('.stage-time')).to_have_text('17:30'); await expect(page.get_by_role('heading', name='קבלה נמוכה ויציבה')).to_be_visible(); await expect(page.locator('.today-focus-heading')).to_have_count(0)
            await expect(page.locator('body')).not_to_contain_text('/ית'); await page.mouse.move(2, 2); await page.screenshot(path=f'{OUT}/today-player-390.png')
            print('today (player): one event and time, one focus, no second focus heading, no slash forms')
            # training: three areas in one control, match apart, deep links kept
            await go('/training'); areas = page.get_by_role('navigation', name='תחום אימון'); await expect(areas.get_by_role('link')).to_have_count(3); await expect(areas.get_by_role('link', name='מגרש')).to_have_attribute('aria-current', 'page')
            await expect(page.locator('.tr-card[data-kind=games]')).to_have_count(0); await expect(page.locator('.tr-card[data-kind=tactics]')).to_be_visible(); await expect(page.locator('.mode-tabs')).to_have_count(0)
            for mode, area in (('library', 'מגרש'), ('strength', 'כושר'), ('learn', 'למידה'), ('tactics', 'למידה')):
                await go(f'/training?mode={mode}'); await expect(areas.get_by_role('link', name=area)).to_have_attribute('aria-current', 'page'); assert await page.evaluate(OVERFLOW) == 0, mode
            await go('/training'); await page.locator('.tr-card[data-kind=tactics]').click(); await expect(page).to_have_url(re.compile('mode=tactics')); await expect(page.get_by_test_id('tb-caption')).to_be_visible()
            await page.go_back(); await expect(page).not_to_have_url(re.compile('mode=tactics')); await page.go_forward(); await expect(page.get_by_test_id('tb-caption')).to_be_visible()
            print('training (player): 3 areas, tactics entry, no games entry, every mode address still opens its area, Back/Forward work')
            # 5–1 lesson in the browser
            role = lambda r: page.locator(f'.tb-roles button[data-role="{r}"]'); cap = page.get_by_test_id('tb-caption'); benchtok = page.locator('[data-bench]')
            await expect(role('OH1')).to_have_attribute('aria-pressed', 'true'); await expect(role('OH1')).to_contain_text('קיצון 1'); await expect(cap).to_contain_text('איפה מתחילים'); await expect(cap).to_contain_text('לאן זזים'); await expect(cap).to_contain_text('מה התפקיד')
            assert await page.evaluate(SMALL, '.tb-roles button, .tb-rot-list button, .tb-chev, .tb-transport button, .tb-rally-buttons button, .tb-colors button, .seg button') == 0
            await benchtok.evaluate('e => e.scrollIntoView({block:"center"})'); await page.locator('.tb-about summary').scroll_into_view_if_needed(); nav = await page.locator('.mobile-nav').bounding_box(); bb = await page.locator('.tb-about summary').bounding_box(); assert bb and nav and bb['y'] + bb['height'] <= nav['y'] + 1, 'the end of the lesson is under the bottom navigation'
            order = await page.evaluate("() => [4,3,2,5,6,1].map(z => { const r = document.querySelector(`[data-zone='${z}']`).getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y)]; })")
            assert order[0][0] < order[1][0] < order[2][0] and order[3][0] < order[4][0] < order[5][0] and order[0][1] < order[3][1], 'court mirrored'
            await role('L').click(); await page.get_by_role('group', name='מצב').get_by_role('button', name='הגשה שלנו').click(); await page.get_by_role('group', name='סבב').get_by_role('button', name='R3', exact=True).click()
            await expect(cap).to_have_attribute('data-off', 'true'); await expect(cap).to_contain_text('מחוץ למגרש כרגע'); await expect(cap).to_contain_text('MB2 מגיש'); await expect(benchtok).to_have_attribute('data-display', 'L'); await expect(page.locator('[data-token]')).to_have_count(6)
            await page.locator('[data-rally=lost]').click(); await expect(page.get_by_test_id('tb-exchange')).to_contain_text('יציאה MB2'); await expect(page.get_by_test_id('tb-exchange')).to_contain_text('כניסה L'); await expect(benchtok).to_have_attribute('data-display', 'MB2'); await expect(role('L')).to_have_attribute('aria-pressed', 'true'); await expect(cap).to_have_attribute('data-off', 'false')
            await expect(page.locator('[data-exchange=out]')).to_have_count(1); await expect(page.locator('[data-exchange=in]')).to_have_count(1)
            await page.wait_for_function("() => Math.abs(document.querySelector('[data-bench]').getBoundingClientRect().left - document.querySelector('[data-bench-area] rect').getBoundingClientRect().left) < 60")
            await page.locator('.tb-court').evaluate('e => e.scrollIntoView({block:"center"})'); await page.mouse.move(2, 2); await page.screenshot(path=f'{OUT}/tactics-exchange-390.png')
            await role('MB2').click(); await expect(cap).to_contain_text('חזרה למגרש בסבב R6'); await expect(cap).not_to_contain_text('אזור התחלה')
            await role('OH1').focus(); await page.keyboard.press('Enter'); await expect(role('OH1')).to_have_attribute('aria-pressed', 'true'); await page.locator('.tb-colors button').nth(1).click(); await page.wait_for_function("() => getComputedStyle(document.querySelector('.tb-roles button[data-role=OH1]')).backgroundColor === 'rgb(106, 218, 255)'")
            await page.get_by_role('button', name='הפעלה', exact=True).click(); await expect(page.get_by_role('button', name='השהיה')).to_be_visible(); await page.get_by_role('button', name='השהיה').click(); await page.get_by_role('button', name='השלב הבא').click()
            await page.locator('.tb-head').evaluate('e => e.scrollIntoView({block:"start"})'); await page.mouse.move(2, 2); await page.screenshot(path=f'{OUT}/tactics-390.png'); assert await page.evaluate(OVERFLOW) == 0
            print('5-1 lesson: plain role names, three answers, bench clear of the navigation, physical 4-3-2 / 5-6-1, R3 serve L off -> lost rally L in for MB2 with out/in labels, selection kept, off-court player gets a return and no task, keyboard and highlight work')
            # guide: whole row opens the feature, help only on request
            await go('/guide'); row = page.locator('.guide-row').filter(has=page.get_by_role('heading', name='לוח האימונים', exact=True)); await expect(row).to_be_visible(); await expect(row.locator('ol')).to_be_hidden()
            await row.locator('summary').click(); await expect(row.locator('ol')).to_be_visible(); await expect(page).to_have_url(re.compile('/guide')); await expect(page.locator('.guide')).not_to_contain_text('פתחו את לוח הקבוצה')
            await page.mouse.move(2, 2); await page.evaluate('window.scrollTo(0,0)'); await page.screenshot(path=f'{OUT}/guide-390.png')
            box = await row.locator('.guide-row-main p').bounding_box(); await page.mouse.click(box['x'] + 8, box['y'] + box['height'] / 2); await expect(page).to_have_url(re.compile(r'/team\?tab=calendar&team='))
            await expect(page.get_by_role('heading', name='רישום נוכחות')).to_have_count(0)
            print('guide: tapping the row (not only its title) opens the exact calendar; steps open on request; no "open the …" step; staff-only rows absent for a player')
            # calendar + team navigation
            await expect(page.locator('.team-nav button[aria-pressed=true]')).to_have_text('לוח אימונים'); await expect(page.locator('.cal-strip')).to_be_visible(); await page.get_by_role('button', name=re.compile('17:30–18:30')).click(); await expect(page).to_have_url(re.compile('session='))
            await page.evaluate('window.scrollTo(0,0)'); await page.mouse.move(2, 2); await page.screenshot(path=f'{OUT}/calendar-390.png'); assert not UUID.search(await page.locator('main').inner_text()); assert await page.evaluate(OVERFLOW) == 0
            # account: approved never shows the waiting instructions; the id sits under technical details
            await go('/auth'); await expect(page.locator('.account-state')).to_have_attribute('data-state', 'approved'); summary = page.locator('.account-summary'); await expect(summary).not_to_contain_text('ימתין לאישור'); await expect(summary).not_to_contain_text('בעלות')
            await expect(page.locator('#user-id')).to_be_hidden(); await summary.get_by_text('פרטים טכניים', exact=True).click(); await expect(page.locator('#user-id')).to_be_visible(); await expect(summary).not_to_contain_text('מסור אותו בצ׳אט')
            await page.screenshot(path=f'{OUT}/account-390.png'); print('account (approved): no pending or ownership instructions; id and copy only under technical details')
            # coach
            await go('/'); await sign('coach'); await expect(page.locator('.practice-card .stage-action')).to_be_visible(); await no_tour(); await page.mouse.move(2, 2); await page.screenshot(path=f'{OUT}/today-coach-390.png')
            await page.locator('.practice-card .stage-action').click(); await expect(page.locator('.att-sticky')).to_be_visible(); print('today (coach): attendance in one tap')
            await go('/training'); games = page.locator('.tr-card[data-kind=games]'); await expect(games).to_be_visible(); await games.click(); await expect(page).to_have_url(re.compile('mode=match')); await expect(page.locator('.tr-areas')).to_have_count(0)
            await page.get_by_role('link', name='חזרה לאימון').click(); await expect(page.locator('.tr-areas')).to_be_visible()
            await go('/team'); await expect(page.locator('.team-nav button')).to_have_count(4); await page.locator('.team-nav-more').click(); more = page.locator('.team-more'); await expect(more.get_by_role('button')).to_have_count(2); await expect(more.get_by_role('link', name='משחקים')).to_have_attribute('href', re.compile('mode=match&team='))
            await more.get_by_role('button').nth(1).click(); await expect(page).to_have_url(re.compile('tab=history')); assert not UUID.search(await page.locator('main').inner_text()); await page.locator('.team-nav button').nth(1).click(); await expect(page).to_have_url(re.compile('tab=roster')); assert not UUID.search(await page.locator('main').inner_text())
            assert await page.evaluate(SMALL, '.team-nav button, .team-more button, .team-more a, .tr-card, .tr-areas a, .tr-modes a') == 0; assert await page.evaluate(OVERFLOW) == 0
            print('coach: games entry -> match screen -> back; team: one row + More (parents, history, games link with the team id); no raw id on roster or history')
            await go('/'); await sign('guardian'); await expect(page.get_by_role('heading', name='ילדה לדוגמה')).to_be_visible(); await go('/training'); await expect(page.locator('.tr-card[data-kind=games]')).to_have_count(0); await expect(page.locator('body')).not_to_contain_text('שחקנית 01')
            print('guardian: linked child only, no games entry, no roster names'); assert not errors, errors
        except Exception:
            print('FAILED B', page.url); print(await page.locator('body').aria_snapshot()); await page.screenshot(path=f'{OUT}/failure.png'); raise
        await ctx.close()
        # languages, widths, dark mode and reduced motion on the changed screens
        problems = []
        for width, height in ((360, 640), (390, 844), (1280, 900)):
            for lang in ('he', 'ru', 'en'):
                ctx, page = await page_for(br, H, width, height, denied, errors, reduced_motion='reduce' if lang == 'en' else 'no-preference'); await page.clock.set_fixed_time(datetime(2027, 1, 3, 12, 0, tzinfo=timezone.utc))
                await page.goto(H + '/'); await expect(page.locator('.practice-card')).to_be_visible(); await page.locator('.locale-select').select_option(lang); await expect(page.locator('html')).to_have_attribute('lang', lang)
                for path, ready, targets in (('/training?mode=tactics', '[data-testid=tb-caption]', '.tb-roles button, .tb-rot-list button, .tb-transport button, .tr-card, .tr-areas a, .tr-modes a'), ('/guide', '.guide-row', '.guide-row summary, .guide-row-main'), ('/team?tab=calendar', '.cal-strip', '.team-nav button, .cal-cell'), ('/training', '.tr-areas', '.tr-card, .tr-areas a, .tr-modes a'), ('/auth', '.account-summary', '.nt-identity summary')):
                    await page.evaluate(f'window.__go("{path}")'); await expect(page.locator(ready).first).to_be_visible()
                    if await page.evaluate(OVERFLOW) != 0: problems.append(f'{path} {lang}-{width}: overflow {await page.evaluate(OVERFLOW)}')
                    if width < 900 and await page.evaluate(SMALL, targets) != 0: problems.append(f'{path} {lang}-{width}: small targets')
                    if path.endswith('tactics'):
                        if lang == 'en': await expect(page.get_by_role('button', name='Play', exact=True)).to_have_count(0); await expect(page.locator('[data-arrow]').first).to_be_attached()
                        if lang == 'ru' and width == 390:
                            # Dark appearance through the app's own setting, then back in the app without a reload.
                            await page.evaluate('window.__go("/more")'); await page.locator('.nt-settings-panel summary').click(); await page.locator('.mode-row button').nth(1).click(); await expect(page.locator('html')).to_have_class(re.compile('dark'))
                            await page.evaluate('window.__go("/training?mode=tactics")'); await expect(page.locator('[data-testid=tb-caption]')).to_be_visible(); await expect(page.locator('html')).to_have_class(re.compile('dark'))
                            contrast = await page.evaluate("""() => { const lum = c => { const v = c.match(/[\\d.]+/g).slice(0, 3).map(Number).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }; const b = document.querySelector('.tb-roles button[aria-pressed=true]'); const s = getComputedStyle(b); const a = lum(s.color), d = lum(s.backgroundColor); return (Math.max(a, d) + .05) / (Math.min(a, d) + .05); }""")
                            assert contrast >= 7, f'selected role contrast {contrast}'; await page.locator('.tb-court').evaluate('e => e.scrollIntoView({block:"center"})'); await page.screenshot(path=f'{OUT}/tactics-ru-dark-390.png')
                        if (lang, width) in (('ru', 360), ('en', 1280)): await page.screenshot(path=f'{OUT}/tactics-{lang}-{width}.png')
                await ctx.close()
        # standalone layout with safe-area padding: nothing sits under the bottom bar
        ctx, page = await page_for(br, H, 390, 844, denied, errors); await page.clock.set_fixed_time(datetime(2027, 1, 3, 12, 0, tzinfo=timezone.utc)); await page.goto(H + '/'); await expect(page.locator('.practice-card')).to_be_visible()
        for path, ready in (('/training?mode=tactics', '.tb-about'), ('/guide', '.guide-row'), ('/team?tab=calendar', '.cal-strip')):
            await page.evaluate(f'window.__go("{path}")'); await expect(page.locator(ready).first).to_be_visible()
            hidden = await page.evaluate("""() => { document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, document.documentElement.scrollHeight); const nav = document.querySelector('.mobile-nav'); const last = [...document.querySelectorAll('.main-content a, .main-content button, .main-content summary')].filter(e => e.offsetParent !== null).pop(); return last ? Math.max(0, Math.round(last.getBoundingClientRect().bottom - nav.getBoundingClientRect().top)) : 0; }""")
            if hidden: problems.append(f'{path}: {hidden}px under the bottom navigation')
        await ctx.close(); assert not problems, problems
        print('360x640 / 390 / 1280 x he / ru (dark at 390 through the app setting) / en (reduced motion): tactics, guide, calendar, training, account — no overflow, 44px targets, nothing under the bottom bar')
        print('denied external requests:', len(denied), sorted({u.split('/')[2] for u in denied}), '| page errors:', errors)
        await br.close()
asyncio.run(main())
