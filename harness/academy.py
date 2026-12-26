import asyncio, os
from playwright.async_api import async_playwright,expect
B='http://127.0.0.1:8099'
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(**({'executable_path': os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
  for lang in ['he','en','ru']:
   ctx=await browser.new_context(viewport={'width':360,'height':740});page=await ctx.new_page();page.set_default_timeout(7000);errors=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   async def route(r):
    if r.request.url.startswith(B+'/'): await r.continue_()
    else: await r.abort()
   await page.route('**/*',route);await page.goto(B+'/');await page.evaluate("window.__harness.signIn('player')")
   await page.locator('.locale-select').select_option(lang)
   await page.evaluate("window.__go('/training')")
   await page.locator('[data-area=learn]').click()
   names={'he':['הכדור הראשון','למה מסתובבים?','קבלת הגשה ביחד','תפקידים בכדורעף','מתחילים לתקוף'],'en':['The first rally','Why rotate?','Serve receive together','Volleyball roles','Starting to attack'],'ru':['Первый розыгрыш','Зачем нужен переход?','Приём подачи вместе','Амплуа в волейболе','Начинаем атаковать']}
   path=page.get_by_test_id('beginner-path');await expect(path.locator('li')).to_have_count(5)
   for title in names[lang]:
    item=page.locator('article').filter(has_text=title);await expect(item).to_have_count(1)
    await path.get_by_role('button').filter(has_text=title).click()
    await expect(page.get_by_role('heading',name=title)).to_be_visible()
    if title==names[lang][1]:
     illustration=page.get_by_test_id('rotation-illustration');await expect(illustration).to_be_visible();await expect(illustration.locator('[role=img]')).to_have_attribute('dir','ltr')
     practice=page.get_by_test_id('court-challenge');await expect(practice).to_be_visible();await practice.locator('button').first.click();await expect(practice.locator('[data-zone]')).to_have_count(6);await practice.locator('[data-zone="2"]').click()
    if title==names[lang][2]:
     illustration=page.get_by_test_id('illustration-receive');await expect(illustration).to_be_visible();await expect(illustration.locator('figcaption')).not_to_be_empty();await expect(illustration.locator('[role=img]')).to_have_attribute('dir','ltr')
    if title==names[lang][4]:
     illustration=page.get_by_test_id('illustration-attack');await expect(illustration).to_be_visible();
     if lang=='he': await illustration.screenshot(path='../academy-attack-visual.png')
     await expect(illustration.locator('figcaption')).not_to_be_empty();await expect(illustration.locator('[role=img]')).to_have_attribute('dir','ltr')
     practice=page.get_by_test_id('play-lab');await expect(practice).to_be_visible();await practice.locator('button').first.click();await expect(practice.locator('[data-target]')).to_have_count(6);await practice.locator('[data-target="2"]').click()
    await page.locator('fieldset input').first.check()
    await page.locator('button').filter(has_text={'he':'סיום השיעור','en':'Complete lesson','ru':'Завершить урок'}[lang]).click()
    await expect(page.locator('text=1/1')).to_be_visible()
    assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    if title==names[lang][0]: await page.screenshot(path='academy-'+lang+'.png',full_page=True)
    await page.locator('button').filter(has_text={'he':'לכל השיעורים','en':'All lessons','ru':'Все уроки'}[lang]).click()
   assert not errors,errors
   print(lang,'lesson, quiz, result and layout passed')
   await ctx.close()
  await browser.close()
asyncio.run(main())
