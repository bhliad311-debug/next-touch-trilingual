"""Mocked signed-in browser smoke: real components and router, synthetic adapters, every non-local request denied."""
import asyncio, re, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from layouts import layouts
from datetime import datetime, timezone
from playwright.async_api import async_playwright, expect
B = 'http://127.0.0.1:8099'; OUT = os.environ.get('HARNESS_OUT', '/tmp/browser/harness'); os.makedirs(OUT, exist_ok=True)
TOTALS = lambda a, b, c: re.compile(rf'{a}\s*נכח.*{b}\s*נעדר.*{c}\s*לא סומן', re.S)
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(headless=True); ctx = await br.new_context(viewport={'width': 390, 'height': 844}, locale='he-IL')
        page = await ctx.new_page(); denied = []; errors = []
        await page.add_locator_handler(page.get_by_test_id("release-close"), lambda: page.get_by_test_id("release-close").click())
        async def gate(route):
            if route.request.url.startswith(B): await route.continue_()
            else: denied.append(route.request.url); await route.abort()
        await page.route('**/*', gate)
        page.on('pageerror', lambda e: errors.append(str(e)))
        await page.clock.set_fixed_time(datetime(2027, 1, 3, 12, 0, tzinfo=timezone.utc))  # Sunday 14:00 at the venue
        h = lambda js: page.evaluate(f'window.__harness.{js}')
        card = page.locator('.practice-card'); detail = page.get_by_role('region', name='פרטי האימון')
        try:
            # ---- player ----
            await page.goto(B + '/')
            tour = page.get_by_role('region', name=re.compile('סיור קצר'))
            await expect(tour).to_contain_text('1')
            await tour.get_by_role('button', name='הבא').click(); await tour.get_by_role('button', name='הבא').click()
            await expect(tour).to_contain_text('כפתור הספר'); await tour.get_by_role('button', name='סיום').click(); await expect(tour).to_have_count(0)
            await page.reload(); await expect(card.get_by_role('heading', name='אימון יום ראשון')).to_be_visible(); await expect(tour).to_have_count(0)
            print('player: tour shown once, 3 steps, not repeated after reload')
            await expect(card).to_contain_text('17:30–18:30'); await expect(card).to_contain_text('אולם הספורט'); await expect(card).to_contain_text('יום ראשון')
            await expect(page.get_by_role('heading', name='קבלה נמוכה ויציבה')).to_be_visible(); await expect(page.get_by_text('להביא בקבוק מים')).to_be_visible()
            await expect(page.get_by_role('link', name='להתקדמות שלי')).to_be_visible()
            await page.screenshot(path=f'{OUT}/today-player-390.png')
            await card.get_by_role('link', name='פתיחה בלוח').click()
            await expect(page).to_have_url(re.compile(r'tab=calendar.*session=')); await expect(detail).to_contain_text('17:30–18:30')
            await expect(detail.get_by_role('group')).to_have_count(0); await expect(page.get_by_text('שחקנית 01')).to_have_count(0)
            await page.go_back(); await expect(card.get_by_role('heading', name='אימון יום ראשון')).to_be_visible()
            print('player: Today -> exact event -> Back ok; no roster or attendance shown')
            await page.get_by_role('link', name='מדריך').click(); await expect(page.get_by_role('heading', level=1, name='מדריך')).to_be_visible()
            await expect(page.get_by_role('heading', name='לוח האימונים')).to_be_visible(); await expect(page.get_by_role('heading', name='רישום נוכחות')).to_have_count(0); await expect(page.get_by_role('heading', name='מרכז הבעלים')).to_have_count(0)
            await page.screenshot(path=f'{OUT}/guide-player-390.png')
            await page.get_by_role('heading', name='לוח האימונים', exact=True).get_by_role('link').click(); await expect(page).to_have_url(re.compile(r'/team\?tab=calendar&team='))
            await expect(page.get_by_role('button', name=re.compile('17:30–18:30'))).to_be_visible()
            await page.get_by_role('button', name='חודש', exact=True).click(); await expect(page).to_have_url(re.compile('view=month'))
            await expect(page.get_by_role('button', name=re.compile(r'יום ראשון, 3 בינואר.*1 אימונים'))).to_be_visible()
            await expect(page.get_by_text('טוען את הלוח')).to_have_count(0); await page.mouse.move(5, 400); await page.locator('.cal').screenshot(path=f'{OUT}/calendar-month-390.png')
            await page.go_back(); await expect(page).not_to_have_url(re.compile('view=month'))
            print('player: Guide -> calendar ok; month view; Back restores the view')
            # ---- switch account: nothing of the player may remain ----
            await page.goto(B + '/'); await expect(page.get_by_role('heading', name='קבלה נמוכה ויציבה')).to_be_visible()
            await h('signOut()'); await expect(page.get_by_role('heading', name='קבלה נמוכה ויציבה')).to_have_count(0); await expect(card).to_have_count(0)
            await h('signIn("coach")'); await expect(page.get_by_role('heading', name='קבלה נמוכה ויציבה')).to_have_count(0)
            await expect(card.get_by_role('link', name='נוכחות')).to_be_visible(); await expect(page.get_by_text('להביא בקבוק מים')).to_be_visible()
            await expect(page.get_by_role('heading', name='קבלה נמוכה ויציבה')).to_have_count(0)
            print('switch: player content cleared on sign-out and absent for the coach')
            # ---- coach ----
            t = page.get_by_role('region', name=re.compile('סיור קצר')); await t.get_by_role('button', name='דילוג').click()
            await card.get_by_role('link', name='נוכחות').click()
            totals = detail.get_by_role('group', name='נוכחות', exact=True); await expect(totals).to_have_text(TOTALS(7, 1, 4))
            row = detail.get_by_role('group', name='שחקנית 08'); await row.get_by_role('button', name='נכח', exact=True).dblclick()
            await expect(totals).to_have_text(TOTALS(8, 1, 3)); assert await h('state.writes') == 1, 'double tap wrote twice'
            await detail.get_by_role('button', name='זוגות').click(); await expect(detail.get_by_role('list', name='תצוגה מקדימה לחלוקה').get_by_role('listitem')).to_have_count(4)
            await detail.get_by_role('button', name='שני צדדים').click(); await expect(detail.get_by_role('list', name='תצוגה מקדימה לחלוקה').get_by_role('listitem')).to_have_count(2)
            assert await h('state.writes') == 1
            await totals.scroll_into_view_if_needed(); await page.screenshot(path=f'{OUT}/attendance-coach-390.png')
            await page.locator('.cal').first.screenshot(path=f'{OUT}/calendar-day-coach-390.png')
            print('coach: Today -> attendance in one tap; 12 players 8/1/3; one write for a double tap; grouping 4 pairs / 2 sides, no write')
            await h('state.failNext = true'); row10 = detail.get_by_role('group', name='שחקנית 10'); await row10.get_by_role('button', name='נעדר', exact=True).click()
            await expect(row10.get_by_role('alert')).to_contain_text('לא נשמר'); await expect(totals).to_have_text(TOTALS(8, 1, 3)); assert await h('state.writes') == 1
            await row10.get_by_role('button', name='ניסיון נוסף').click(); await expect(totals).to_have_text(TOTALS(8, 2, 2)); assert await h('state.writes') == 2
            print('coach: failed save changed nothing and said so; retry wrote exactly once')
            # ---- guardian ----
            await page.goto(B + '/'); await h('signOut()'); await h('signIn("guardian")')
            await expect(page.get_by_role('heading', name='ילדה לדוגמה')).to_be_visible(); await expect(card.get_by_role('link', name='פתיחה בלוח')).to_be_visible(); await expect(card.get_by_role('link', name='נוכחות')).to_have_count(0)
            await page.get_by_role('region', name=re.compile('סיור קצר')).get_by_role('button', name='דילוג').click()
            await page.screenshot(path=f'{OUT}/today-guardian-390.png')
            await card.get_by_role('link', name='פתיחה בלוח').click(); await expect(detail).to_contain_text('17:30–18:30'); await expect(detail.get_by_role('group')).to_have_count(0)
            await page.goto(B + '/team?tab=calendar&team=00000000-0000-4000-8000-0000000000ff'); await expect(page.get_by_role('alert')).to_be_visible(); await expect(page.get_by_text('אימון יום ראשון')).to_have_count(0)
            print('guardian: one linked child, event only; another team is refused, not replaced')
            ov = await page.evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth')
            print('overflow', ov, '| denied external requests:', len(denied), denied[:3], '| page errors:', errors[:3])
            assert not errors
        except Exception:
            print('URL', page.url); print(await page.locator('body').aria_snapshot()); await page.screenshot(path=f'{OUT}/failure.png'); raise
        await layouts(br, B, OUT)
        await br.close()
asyncio.run(main())
