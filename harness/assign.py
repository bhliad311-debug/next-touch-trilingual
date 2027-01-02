"""Mocked browser run of build 03: a coach assigns a 20-minute personal workout to one athlete, who picks 17:30, changes
it to 18:00 and completes it; then a real reload, the coach's follow-up, the linked parent, a second family, a team
assignment tied to a session, refusals, self-building and loss of access in the same session. Real routes and
components, synthetic adapters, every non-local request denied. The assignment storage is pretended ready by the
harness only; the product constant stays false. Not database or live evidence."""
import asyncio, json, os, re
from datetime import datetime, timezone
from playwright.async_api import async_playwright, expect
B = 'http://127.0.0.1:8099'; OUT = os.environ.get('HARNESS_OUT', '/tmp/browser/assign'); os.makedirs(OUT, exist_ok=True)
TEAM = '00000000-0000-4000-8000-0000000000a1'; KID = '00000000-0000-4000-8000-0000000000b1'; NAME = 'שחקנית לדוגמה'; TITLE = 'אימון אישי: קבלה ותנועה'
T = {'he': dict(coach='הקצאת אימון', mine='האימונים שלי', none='עדיין לא הוקצה לך אימון.'), 'en': dict(coach='Assign a workout', mine='My workouts', none='No workout has been assigned to you yet.'), 'ru': dict(coach='Назначить тренировку', mine='Мои тренировки', none='Тебе ещё не назначили тренировку.')}
OVERFLOW = 'document.documentElement.scrollWidth - document.documentElement.clientWidth'
SMALL = """() => [...document.querySelectorAll('[data-testid=workouts] button, [data-testid=workouts] a, [data-testid=workouts] select, [data-testid=workouts] label:has(input), [data-testid=workouts] summary, [data-testid=workout-strip] a')].filter(e => e.offsetParent !== null).map(e => e.getBoundingClientRect()).filter(r => r.width < 43.5 || r.height < 43.5).length"""
async def run():
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True,executable_path=os.environ.get('CHROMIUM_PATH')); problems = []; denied = []; errors = []
        for lang, width, full in (('he', 390, True), ('en', 360, False), ('ru', 360, False)):
            t = T[lang]; tag = f'{lang}-{width}'; ctx = await br.new_context(viewport={'width': width, 'height': 844}, locale='he-IL'); page = await ctx.new_page()
            await page.add_locator_handler(page.get_by_test_id("release-close"), lambda: page.get_by_test_id("release-close").click())
            async def gate(route):
                if route.request.url.startswith(B): await route.continue_()
                else: denied.append(route.request.url); await route.abort()
            await page.route('**/*', gate); page.on('pageerror', lambda e: errors.append(str(e)))
            await page.clock.set_fixed_time(datetime(2027, 1, 3, 12, 0, tzinfo=timezone.utc))  # Sunday 14:00 at the venue; team practice 17:30–18:30 that day
            h = lambda js: page.evaluate(f'window.__harness.{js}')
            async def call(name, data): return await page.evaluate('([n, d]) => window.__harness.call(n, { data: d }).then(r => JSON.stringify(r)).catch(e => "THROWN " + e.message)', [name, data])
            async def sign(key, to='/assignments'):
                await h('signOut()'); await page.evaluate(f'window.__harness.signIn("{key}")'); await expect(page.locator('.locale-select')).to_be_visible(); await page.locator('.locale-select').select_option(lang); await expect(page.locator('html')).to_have_attribute('lang', lang)
                await page.evaluate(f'window.__go("{to}")')
            async def check(where):
                for name, value in (('overflow', await page.evaluate(OVERFLOW)), ('small targets', await page.evaluate(SMALL))):
                    if value != 0: problems.append(f'{where} {tag}: {name} = {value}')
            box = page.get_by_test_id('workouts'); form = page.get_by_test_id('assign-form'); preview = page.get_by_test_id('assign-preview'); note = page.get_by_test_id('assign-note'); card = page.get_by_test_id('workout'); strip = page.get_by_test_id('workout-strip')
            try:
                await page.goto(B + '/'); await expect(page.locator('.locale-select')).to_be_visible(); await page.evaluate('sessionStorage.clear()'); await page.reload(); await expect(page.locator('.locale-select')).to_be_visible(); sig = await h('sessionsSig()')
                # ---- coach: one template, one athlete by name, a window, a staff-only note, a preview and a single confirmation ----
                await sign('coach'); await expect(box).to_contain_text(t['coach']); await expect(box).to_contain_text('קבוצת הדגמה'); await expect(page.get_by_text(TEAM)).to_have_count(0)
                go = form.locator('button[type=submit]'); await expect(go).to_be_disabled(); await page.get_by_test_id('assign-template').select_option(index=1); await expect(page.get_by_test_id('template-review')).to_have_attribute('data-reviewed', 'true')
                await page.get_by_test_id('assign-athlete').select_option(label=NAME); await form.locator('textarea').fill('סינתטי: הערת צוות חסויה'); await expect(preview).to_have_attribute('data-count', '1'); await expect(preview).to_contain_text(NAME); await check('coach form')
                if full: await form.scroll_into_view_if_needed(); await page.screenshot(path=f'{OUT}/coach-assign-{tag}.png')
                if not full:
                    await sign('player'); await expect(box).to_contain_text(t['mine']); await expect(box).to_contain_text(t['none']); await check('player empty'); print(f'{tag}: coach form and player list render in {lang} — ok'); await ctx.close(); continue
                await go.dblclick(); await expect(note).to_contain_text('הוקצה ל־1'); assert await h('work.assignments.length') == 1 and await h('work.assignments[0].recipients.length') == 1, 'a double tap created more than one assignment'
                await expect(page.get_by_test_id('assignment')).to_have_count(1); await expect(page.get_by_test_id('assignment').locator('li')).to_have_attribute('data-state', 'assigned'); await expect(page.get_by_test_id('staff-note')).to_contain_text('חסויה')
                # youth never gets unreviewed content
                await page.get_by_test_id('assign-template').select_option(index=2); await expect(page.get_by_test_id('template-review')).to_have_attribute('data-reviewed', 'false'); await page.get_by_test_id('assign-athlete').select_option(label=NAME); await go.click()
                await expect(note).to_have_attribute('role', 'alert'); await expect(note).to_contain_text('לא נבדק'); assert await h('work.assignments.length') == 1
                # ---- athlete: Today shows it; 17:30 on the practice day is refused clearly; Monday 17:30, then 18:00; then start and complete ----
                await sign('player', '/'); await page.get_by_role('dialog').get_by_role('button', name='דילוג').click(); await expect(strip).to_contain_text(TITLE); await expect(page.get_by_test_id('strip-workout')).to_have_attribute('data-state', 'assigned'); await strip.scroll_into_view_if_needed(); await page.screenshot(path=f'{OUT}/today-athlete-{tag}.png')
                await strip.get_by_role('link').click(); await expect(page).to_have_url(re.compile('/assignments')); await expect(card).to_have_count(1); await expect(card).to_have_attribute('data-step', 'schedule'); await expect(card).not_to_contain_text('חסויה')
                await card.get_by_role('button', name='בחירת זמן').click(); tf = page.get_by_test_id('time-form'); await tf.locator('input[type=date]').fill('2027-01-03'); await tf.locator('input[type=time]').fill('17:30')
                await expect(page.get_by_test_id('time-problem')).to_have_attribute('data-problem', 'overlap'); await expect(tf.locator('button[type=submit]')).to_be_disabled(); await page.screenshot(path=f'{OUT}/athlete-conflict-{tag}.png')
                await tf.locator('input[type=date]').fill('2027-01-04'); await expect(page.get_by_test_id('time-problem')).to_have_count(0); await check('athlete time form'); await tf.locator('button[type=submit]').dblclick()
                await expect(card).to_have_attribute('data-state', 'scheduled'); await expect(page.get_by_test_id('workout-when')).to_contain_text('17:30'); assert await h('work.assignments[0].recipients[0].scheduledAt') == '2027-01-04T15:30:00.000Z'
                await card.get_by_role('button', name='שינוי זמן').click(); await tf.locator('input[type=time]').fill('18:00'); await tf.locator('button[type=submit]').click(); await expect(page.get_by_test_id('workout-when')).to_contain_text('18:00')
                assert await h('work.assignments[0].recipients[0].scheduledAt') == '2027-01-04T16:00:00.000Z' and await h('work.assignments[0].recipients.length') == 1 and await h('sessionsSig()') == sig, 'changing the time made a second record or moved a team session'
                await page.screenshot(path=f'{OUT}/athlete-scheduled-{tag}.png')
                await page.evaluate('window.__go("/team?tab=calendar")'); await expect(strip).to_contain_text('18:00'); await expect(page.get_by_role('button', name=re.compile('17:30–18:30'))).to_be_visible(); await page.evaluate('window.__go("/training")'); await expect(strip).to_contain_text(TITLE)
                await page.evaluate('window.__go("/assignments")'); await card.get_by_role('button', name='התחלת האימון').click(); await expect(card).to_have_attribute('data-state', 'in_progress'); boxes = card.get_by_role('checkbox'); await expect(boxes).to_have_count(3)
                await boxes.nth(0).check(); await boxes.nth(1).check(); await check('athlete runner'); await page.screenshot(path=f'{OUT}/athlete-workout-{tag}.png')
                await h('state.failNext = true'); done = card.get_by_role('button', name='סיום האימון'); await done.click(); await expect(page.get_by_test_id('workout-note')).to_have_attribute('role', 'alert'); await expect(card).to_have_attribute('data-state', 'in_progress'); assert await h('work.assignments[0].recipients[0].state') == 'in_progress', 'a failed save was shown or stored as completed'
                before = await h('work.writes'); await done.dblclick(); history = page.get_by_test_id('workouts-history'); await expect(history.get_by_test_id('workout')).to_have_attribute('data-state', 'completed'); await expect(history).to_contain_text('2 מתוך 3'); assert await h('work.writes') == before + 1, 'the completion was written more than once'
                # ---- a real reload: the same record, from storage, on Today and in history ----
                await page.reload(); await expect(page.get_by_test_id('workouts-history').get_by_test_id('workout')).to_have_attribute('data-state', 'completed'); await expect(page.get_by_test_id('workouts-open')).to_have_count(0); await page.get_by_test_id('workouts-history').scroll_into_view_if_needed(); await page.screenshot(path=f'{OUT}/athlete-history-after-reload-{tag}.png')
                assert await h('work.assignments.length') == 1 and await h('work.assignments[0].recipients[0].completedAt') is not None
                # ---- coach follow-up, linked parent (read-only), second family (nothing) ----
                await sign('coach'); row = page.get_by_test_id('assignment').locator('li'); await expect(row).to_have_attribute('data-state', 'completed'); await expect(row).to_contain_text(NAME); await page.get_by_test_id('assign-status').scroll_into_view_if_needed(); await page.screenshot(path=f'{OUT}/coach-status-{tag}.png')
                await sign('guardian', '/'); await page.get_by_role('dialog').get_by_role('button', name='דילוג').click(); await expect(strip).to_be_visible(); await strip.get_by_role('link').click(); kid = page.get_by_test_id('child-workout'); await expect(kid).to_have_count(1); await expect(kid).to_have_attribute('data-state', 'completed'); await expect(kid).to_contain_text('18:00')
                await expect(box.get_by_role('button')).to_have_count(0); await expect(box.get_by_role('checkbox')).to_have_count(0); await expect(box).not_to_contain_text('חסויה'); await check('parent view'); await page.screenshot(path=f'{OUT}/parent-view-{tag}.png')
                rid = await h('work.assignments[0].recipients[0].id'); tries = [await call('scheduleWorkout', {'operationId': 'x1', 'recipientId': rid, 'date': '2027-01-05', 'time': '10:00', 'revision': 5}), await call('progressWorkout', {'operationId': 'x2', 'recipientId': rid, 'action': 'start', 'done': [], 'revision': 5}),
                         await call('assignWorkout', {'operationId': 'x3', 'teamId': TEAM, 'templateKey': f'court:00000000-0000-4000-8000-0000000000d1', 'whole': True, 'athleteIds': [], 'schedule': {'mode': 'personal', 'from': '2027-01-03', 'to': '2027-01-05'}, 'staffNote': ''}), await call('getTeamWorkouts', {'teamId': TEAM})]
                assert all('"ok":false' in x or x.startswith('THROWN') for x in tries) and await h('work.assignments.length') == 1 and await h('work.assignments[0].recipients[0].state') == 'completed', f'a parent write got through: {tries}'
                await sign('guardian2'); await expect(box).to_contain_text('עדיין לא הוקצה אימון'); await expect(page.get_by_test_id('child-workout')).to_have_count(0); await expect(page.get_by_text(TITLE)).to_have_count(0); assert (await call('getChildWorkouts', {'athleteId': KID})).startswith('THROWN'), 'a second family read the first family\'s child'
                # ---- one team assignment tied to a session by id; wrong team refused; the fixed practice stays as it was ----
                await sign('coach'); await page.get_by_test_id('assign-template').select_option(index=1); await form.get_by_role('radio').nth(2).check(); await form.get_by_role('radio').nth(4).check(); await form.locator('fieldset').nth(1).locator('select').select_option(index=2)
                await expect(preview).to_have_attribute('data-count', '14'); await go.click(); await expect(note).to_contain_text('הוקצה ל־14'); assert await h('work.assignments[1].recipients.length') == 14 and await h('work.assignments[1].sessionId') is not None
                assert '"reason":"forbidden"' in await call('assignWorkout', {'operationId': 'x4', 'teamId': '00000000-0000-4000-8000-0000000000ff', 'templateKey': 'court:00000000-0000-4000-8000-0000000000d1', 'whole': True, 'athleteIds': [], 'schedule': {'mode': 'personal', 'from': '2027-01-03', 'to': '2027-01-05'}, 'staffNote': ''})
                assert '"reason":"forbidden"' in await call('assignWorkout', {'operationId': 'x5', 'teamId': TEAM, 'templateKey': 'court:00000000-0000-4000-8000-0000000000d1', 'whole': False, 'athleteIds': ['athlete-of-another-team'], 'schedule': {'mode': 'personal', 'from': '2027-01-03', 'to': '2027-01-05'}, 'staffNote': ''})
                await sign('player'); fixed = page.get_by_test_id('workouts-open').get_by_test_id('workout'); await expect(fixed).to_have_count(1); await expect(fixed).to_contain_text('הזמן קבוע'); await expect(fixed.get_by_role('button', name='שינוי זמן')).to_have_count(0); await expect(fixed.get_by_role('button', name='בחירת זמן')).to_have_count(0)
                assert await h('sessionsSig()') == sig and await h('work.assignments.length') == 2, 'a team session changed'
                # ---- self-building: off by default, owner grants one athlete, reviewed content only, revoked at the next write ----
                await expect(page.get_by_test_id('own-builder')).to_have_count(0); assert '"reason":"forbidden"' in await call('buildOwnWorkout', {'operationId': 'x6', 'title': 'x', 'versionIds': ['00000000-0000-4000-8000-0000000000d2'], 'from': '2027-01-03', 'to': '2027-01-10'})
                await sign('coach'); await expect(page.get_by_test_id('self-build')).to_have_count(0); await sign('owner'); sb = page.get_by_test_id('self-build'); await sb.locator('summary').click(); await sb.get_by_role('button').first.click(); await expect(sb.get_by_role('button').first).to_have_attribute('aria-pressed', 'true'); await check('owner self-build'); await sb.scroll_into_view_if_needed(); await page.screenshot(path=f'{OUT}/owner-self-build-{tag}.png')
                await sign('player'); ob = page.get_by_test_id('own-builder'); await ob.locator('summary').click(); await ob.locator('input[maxlength="120"]').fill('סינתטי: האימון שלי'); await ob.get_by_role('checkbox').first.check(); await ob.locator('button[type=submit]').dblclick(); await expect(page.get_by_test_id('workouts-open')).to_contain_text('בניתי בעצמי')
                assert await h('work.assignments.length') == 3 and await h('work.assignments[2].self') is True and '"reason":"unreviewed"' in await call('buildOwnWorkout', {'operationId': 'x7', 'title': 'x', 'versionIds': ['00000000-0000-4000-8000-00000000dead'], 'from': '2027-01-03', 'to': '2027-01-10'})
                await sign('owner'); sb = page.get_by_test_id('self-build'); await sb.locator('summary').click(); await sb.get_by_role('button').first.click(); await expect(sb.get_by_role('button').first).to_have_attribute('aria-pressed', 'false'); await expect(page.get_by_test_id('assignment')).to_have_count(2)
                await sign('player'); await expect(page.get_by_test_id('own-builder')).to_have_count(0); assert '"reason":"forbidden"' in await call('buildOwnWorkout', {'operationId': 'x8', 'title': 'x', 'versionIds': ['00000000-0000-4000-8000-0000000000d2'], 'from': '2027-01-03', 'to': '2027-01-10'})
                # ---- rescinded access, same sign-in: the workouts disappear behind a blocked screen and nothing more is loaded ----
                await expect(page.get_by_test_id('workouts-open').get_by_test_id('workout')).to_have_count(2); await h('work.closed.push("player")'); await page.evaluate('window.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("focus"))')
                blocked = page.get_by_test_id('access-blocked'); await expect(blocked).to_be_visible(timeout=20000); await expect(page.get_by_test_id('workout')).to_have_count(0); await expect(page.get_by_text(TITLE)).to_have_count(0); assert (await call('getMyWorkouts', {'locale': 'he'})).startswith('THROWN'); await page.screenshot(path=f'{OUT}/athlete-access-closed-{tag}.png')
                # ---- the guide lists the feature for an account that can use it ----
                await sign('coach', '/guide'); await expect(page.get_by_role('heading', name='אימונים מוקצים', exact=True)).to_be_visible(); await page.locator('article').filter(has=page.get_by_role('heading', name='אימונים מוקצים', exact=True)).get_by_role('link').click(); await expect(page).to_have_url(re.compile('/assignments'))
                print(f'{tag}: coach assigns 20 min to one athlete -> athlete picks 17:30 (practice-day clash refused), changes to 18:00, completes (failed save not shown as done) -> real reload shows the same record -> coach and linked parent see it, second family and parent writes do not -> team assignment by session id, wrong team and unreviewed youth content refused -> self-build grant/revoke -> access closed in the same session — ok')
            except Exception:
                print('FAILED', tag, page.url); print((await page.locator('body').aria_snapshot())[:3000]); await page.screenshot(path=f'{OUT}/failure-{tag}.png'); raise
            await ctx.close()
        await br.close()
        print('denied external requests:', len(denied), '| page errors:', errors[:3], '| layout problems:', problems)
        assert not errors and not problems
asyncio.run(run())
