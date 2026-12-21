import asyncio, re, os
from playwright.async_api import async_playwright, expect
OUT='/tmp/browser/match'; os.makedirs(OUT,exist_ok=True)
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  for lang,width in [('he',390),('en',360),('ru',360)]:
   context=await browser.new_context(viewport={'width':width,'height':844});page=await context.new_page(); errors=[];denied=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   async def gate(route):
    if route.request.url.startswith('http://localhost:8080/'): await route.continue_()
    else: denied.append(route.request.url);await route.abort()
   await page.route('**/*',gate)
   words={'he':['התחלת הדגמה','מאשר את המשתתפים והחלוקה','יצירת המשחק','התחלת המשחק','מאשר את ההרכב הפותח','פתיחת מערכה','נקודה לצד A','נקודה לצד B','פירוט לנקודה האחרונה','טעות הגשה','הנחתה מנצחת','שמירת פירוט לאותה נקודה','ביטול פעולה אחרונה','פתיחת הסיכום'], 'en':['Start demo','I confirm the players and sides','Create match','Start match','I confirm the starting lineup','Open set','Point for side A','Point for side B','Detail the last point','Serve error','Attack kill','Save detail on the same point','Undo last action','Open summary'], 'ru':['Начать демо','Подтверждаю игроков и стороны','Создать матч','Начать матч','Подтверждаю стартовый состав','Открыть партию','Очко стороне A','Очко стороне B','Детали последнего очка','Ошибка подачи','Результативная атака','Сохранить детали того же очка','Отменить последнее действие','Открыть итог']}[lang]
   btn=lambda text:page.get_by_role('button',name=text,exact=True)
   try:
    await page.goto('http://localhost:8080/'); await expect(btn('התחלת הדגמה')).to_be_visible()
    if lang!='he':await page.get_by_role('combobox',name='שפה',exact=True).select_option(lang)
    await btn(words[0]).click();await page.get_by_label(words[1],exact=True).check();await btn(words[2]).click();await btn(words[3]).click();await expect(page.get_by_label(words[4],exact=True)).to_be_visible()
    if lang=='he':
     await page.get_by_role('heading',name='הרכב פותח · מערכה 1',exact=True).scroll_into_view_if_needed();await page.screenshot(path=OUT+'/setup.png')
    await page.get_by_label(words[4],exact=True).check();await btn(words[5]).click();await expect(page.get_by_test_id('score-a')).to_have_text('0')
    if lang=='he':
     await expect(page.get_by_text('הגשה · צד B · #9 · יובל',exact=True)).to_be_visible()
     await btn(words[6]).click();await expect(page.get_by_test_id('score-a')).to_have_text('1');await btn(words[8]).click();await btn(words[9]).click();await btn('#9 · יובל').click();await btn(words[11]).click();await expect(page.get_by_test_id('score-a')).to_have_text('1')
     await btn(words[6]).click();await expect(page.get_by_test_id('score-a')).to_have_text('2');await btn(words[8]).click();await btn(words[10]).click();await btn('#7 · חן').click();await btn('אזור 4').click();await btn(words[11]).click();await expect(page.get_by_test_id('score-a')).to_have_text('2')
     await btn(words[7]).click();await expect(page.get_by_test_id('score-b')).to_have_text('1');await page.get_by_role('group',name='נקודות קבוצתיות',exact=True).scroll_into_view_if_needed();await page.screenshot(path=OUT+'/live.png')
     await btn(words[12]).click();await expect(page.get_by_test_id('score-b')).to_have_text('0');await btn(words[8]).click();await btn('אזור 2').click();await btn(words[11]).click();await expect(page.get_by_test_id('score-a')).to_have_text('2')
     await page.get_by_text('הרכב וחילופים',exact=True).click();await page.get_by_role('combobox',name='יוצא',exact=True).select_option(label='#12 · ניר');await btn('כניסת ליברו').click();await expect(btn('יציאת ליברו')).to_be_visible();await btn('יציאת ליברו').click();await expect(btn('כניסת ליברו')).to_be_visible()
     await page.get_by_role('combobox',name='יוצא',exact=True).select_option(label='#7 · חן');await page.get_by_role('combobox',name='נכנס',exact=True).select_option(label='#15 · איתי');await btn('ביצוע חילוף').click();await expect(page.get_by_text('הגשה · R2 · חילוף 1 · פסק זמן 0 / 2',exact=True)).to_be_visible()
     await btn(words[12]).click();await expect(page.get_by_text('הגשה · R2 · חילוף 0 · פסק זמן 0 / 2',exact=True)).to_be_visible()
     # Trigger a failed synthetic reply using the real user-facing rehearsal control (no console).
     await page.get_by_role('group',name='נקודות קבוצתיות',exact=True).scroll_into_view_if_needed()
     await btn(words[7]).dblclick();await expect(page.get_by_test_id('score-b')).to_have_text('1');await btn(words[12]).click();await expect(page.get_by_test_id('score-b')).to_have_text('0')
     tools=page.locator('details.mc-demo-tools');await tools.get_by_text('הדגמה סינתטית בלבד',exact=True).click();await btn('תרגול שמירה שנכשלה').click();await btn(words[6]).click();await expect(page.get_by_role('alert')).to_contain_text('השמירה לא אושרה');await expect(page.get_by_test_id('score-a')).to_have_text('2');await expect(btn(words[6])).to_be_disabled();await btn('ניסיון נוסף').click();await expect(page.get_by_test_id('score-a')).to_have_text('3');await btn(words[12]).click();await expect(page.get_by_test_id('score-a')).to_have_text('2')
     await btn(words[13]).click();stats=page.get_by_role('region',name='סיכום וסטטיסטיקה',exact=True)
     await expect(stats.locator('.mc-player-stats').filter(has_text='#7 · חן')).to_contain_text('נקודות אישיות 1 · טעויות 0');await expect(stats.locator('.mc-player-stats').filter(has_text='#9 · יובל')).to_contain_text('נקודות אישיות 0 · טעויות 1')
     await stats.get_by_role('heading',name='סיכום וסטטיסטיקה',exact=True).evaluate('(el)=>el.scrollIntoView({block:"start"})');await page.screenshot(path=OUT+'/stats.png')
     await stats.get_by_role('button',name='כל המשחקים',exact=True).click();await expect(stats.locator('.mc-stat-tiles')).to_contain_text('2');await expect(stats.locator('.mc-player-stats').filter(has_text='#7 · חן')).to_contain_text('נקודות אישיות 3')
     await page.get_by_role('button',name='סיכום וסטטיסטיקה',exact=True).click();await btn('סיום מערכה').click();await btn('אישור סיום מערכה').click();await expect(page.get_by_role('heading',name='הרכב פותח · מערכה 2',exact=True)).to_be_visible();await btn('שימוש בהרכב מהמערכה הקודמת').click();await page.get_by_label(words[4],exact=True).check();await btn(words[5]).click();await expect(page.get_by_test_id('score-a')).to_have_text('0');await expect(page.get_by_test_id('score-b')).to_have_text('0')
     await page.reload();await expect(btn('התחלת הדגמה')).to_be_visible();await expect(page.get_by_test_id('score-a')).to_have_count(0)
     print('HE: legal 2–1, undo 2–0, correction zone2, libero/substitution/undo, doubletap, failed save retry, stats two games, next set; reload explicitly resets public demo')
    else:
     await btn(words[6]).click();await expect(page.get_by_test_id('score-a')).to_have_text('1');await page.get_by_role('group',name='Team points' if lang=='en' else 'Командные очки',exact=True).scroll_into_view_if_needed();await page.screenshot(path=OUT+'/'+lang+'-360.png');print(lang,'360 scoring smoke passed')
    assert await page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth'), 'overflow'
    assert not errors, errors
    # There may be a base app font request, blocked; the demo itself calls no service.
    assert not [u for u in denied if 'supabase' in u or '_serverFn' in u],denied
    print(lang,'external requests blocked:',len(denied),'errors:',errors)
   except:
    print('FAILED',lang,page.url);print(await page.locator('body').aria_snapshot());await page.screenshot(path=OUT+'/failure.png');raise
   await context.close()
  await browser.close()
asyncio.run(main())
