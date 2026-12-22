> עדכון לאחר 17A ובהרשאת המפעיל להשלים ולפרסם את המדיניות — חבילת 0032–0042 כבר הותקנה. אין להריץ אותה שוב. סדר הפעולות העדכני נמצא ב־[START-HERE](install/stage-17a/START-HERE.md), והנוסח המלא ב־[מדיניות הבטא](NEXT-TOUCH-Private-Beta-Policy.md). הסעיפים להלן מתעדים את שלבי ההכנה הקודמים. הפרסום הוא מטעם המפעיל באמצעות העוזר ואינו מוצג כאישור משפטי מקצועי.

# NEXT TOUCH | מסירת בטא סגורה · 22.12.2026

**המצב כעת — מוכן לבדיקה מבודדת. אין אישור התקנה, הפעלה או פרסום.** המסמך מרכז את סדר העבודה העדכני. סעיפי ההמתנה הישנים ב־16B מתייחסים לגרסה קודמת.

[תוצאות הבדיקות](https://github.com/bhliad311-debug/next-touch-trilingual/actions/runs/50910996128) לגרסה 55aef59 לפני עדכון טקסטי הטיוטות. 556 בדיקות קוד, 87+10 לפני התקנה, 155 בדיקות נוספות אחרי התקנה בסביבה זמנית עם כניסה ואחסון. 38 בדיקות שחזור מקומיות בנפרד. [פירוט וגבולות הראיות](next-touch-16c-preparation.md). יש לבדוק גם את תוצאת הבנייה של הגרסה שתותקן.

## מה ליעד בודק עכשיו בלי קרדיטים

1. בהגדרות Git לוודא שהענף beta/player-attempts-06b מסונכרן עם הגרסה שנבדקה. אם מוצג preview-before-access לעצור. אין צורך למזג ל־main.
2. ב־Users → Settings → Sign in methods לרשום אילו ספקים פעילים והאם Disable sign-up מופעל. לשמור את הכניסה הנוכחית פתוחה ולבדוק בחלון פרטי את כפתור הקישור במייל לחשבון הקיים. יש לוודא שחוזרים לאותו חשבון בעלים ולבדוק אמצעי שחזור. הכפתור אינו יוצר משתמש. אין לכבות את ספק Google. כפתור Google בגרסת הבטא יופיע רק אחרי אימות חסימת הרשמה עצמאית ועדכון signupEnforcedByProvider בקוד. אז יש לבדוק גם חזרה דרך Google. אין צורך לשלוח סיסמה, מפתח או צילום של רשימת המשתמשים.
3. אחרי שהכניסה החוזרת הצליחה, להפעיל Disable sign-up ולהשאיר Enable anonymous users כבוי. לפני התקנה להוכיח עם כתובות בדיקה בשליטת המפעיל שהזמנה מנהלית מתקבלת, הרשמה עצמית חסומה בכל ספק פעיל והבעלים ממשיך להיכנס. מייל אימות מובנה ומייל הודעות אפליקציה הם מסלולים שונים. אם חסימת הרשמה משבשת הזמנות, לעצור ולתקן לפני שממשיכים.
4. עדכון מפעיל — ליעד ביקש להשאיר את החשבונות במצבם ולהתקדם בהתקנה. הבדיקה האחרונה מצאה 24 חשבונות, 2 מאושרים ובהם בעלים אחד, מושהה אחד ו־21 ממתינים. אין להניח שכל החשבונות האחרים מלאכותיים. לא משנים אותם כתנאי להתקנה. יש לאמת את הספירות ואת הבעלים לפני ההתקנה ולשמור אותן לאחריה. המאושר הנוסף יוגבל לפי דרישות 0035, ללא שינוי מצב החשבון.
5. בדיקת הזמנה מנהלית לכתובת בדיקה חדשה בשליטת ליעד עשויה להוסיף ממתין. יש לתעד את ההפרש במדויק ולבדוק שהחשבון אינו מקבל גישה. אין לאשר אותו. אין לפרסם פרטים מזהים. לצורך בדיקת הספירות אפשר להריץ ב־SQL Editor את השאילתה לקריאה בלבד.

```sql
SELECT a.state, count(*) AS accounts,
 count(*) FILTER (WHERE EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=a.user_id AND r.role='owner')) AS owners
FROM public.account_access a GROUP BY a.state ORDER BY a.state;
```

**שחזור** — עותק שנלקח לפני שינויי החשבונות עלול להחזיר גישה לארבעה חשבונות. יש לשמור עותק מאומת אחרי שינויי החשבונות ולפני ההתקנה. אם הייצוא מוגבל זמנית, ממתינים לייצוא העדכני. בכל שחזור משאירים את השירות סגור עד לאימות ההרשאות מחדש.

נוסח אפשרי להודעה אישית — ״אנחנו מעדכנים את הגישה ל־NEXT TOUCH. במהלך העדכון הגישה לחשבון שלך עשויה להיעצר עד לאישור המסמכים ולהשלמת האימות. אין צורך ליצור חשבון חדש. אעדכן אותך אישית כשהגישה תיפתח. ליעד״

## אישורים שמכינים במקביל

- [טיוטות בשלוש השפות](../src/lib/next-touch/legal-drafts.ts) במסך /legal. ליעד בן הרוש הוא איש הקשר. להשלים כל סימון בסוגריים כפולים, כולל מועד תחילה, זיהוי מפעיל, בסיס העיבוד, ספקים ומדינות, שדות AI, בדיקת גיל וקשר, סיום, אחריות, מענה לפניות ושמירת גיבויים והסכמות. 90 יום אחרי עזיבה הם הצעה בלבד. אין מחיקה אוטומטית. לקבוע מי מטפל ידנית בבקשות ובמחיקה ולבדוק ביצוע.
- לתעד אישור מקצועי ומשפטי אמיתי לגרסאות הרלוונטיות. לפרסם רק נוסחים שאושרו, עם שפה וגרסה תואמות לטקסט המוצג ולקבלה שנשמרת. גיל מינימום מוצע 10. בגילי 10–17 אימות מפעיל, הורה מקושר מאשר בשם הילד והילד מאשר שקרא הסבר.
- ארבע החלטות נפרדות ללא סימון מראש — השתתפות באפליקציה ועיבוד נדרש לגישה, צילום פנימי ופרסום כרשות. **הודעת נתוני משחק נפרדת** עם החלטה נפרדת לכל הורה פעיל. אין להכניס כמטרה חמישית לטבלה הישנה. הנוסח הבא הוא בסיס לעיון בלבד.
- לתאם בודק תוכן מתאים לכל תחום ושפה. לבדוק בפועל תבנית אימון ותרגילים לגרסה הרלוונטית. אישור בעלים לחשבון אינו אישור תוכן.

### הצעת הודעת נתוני משחק בלבד · לא אושרה

**עברית** — כדי לעקוב אחר התקדמות במשחק, צוות הקבוצה יוכל לתעד השתתפות והרכב, פעולות וניסיונות, תוצאות ואזורי מגרש. הצוות המורשה יראה את המשחק. לשחקן ולהורה המקושר יוצגו סיכומים אישיים בלבד, כולל אחוזים ואזורי נחיתה כשיש נתונים. אפשר לסרב ולהמשיך באימונים. נדרשת הסכמה נפרדת של כל ההורים המקושרים. משיכת הסכמה מסתירה את המשחק המשותף כולו ואינה מוחקת את הרשומות. הסכמה מחודשת חלה על משחקים עתידיים בלבד.

**English** — To track progress, team staff may record participation, lineups, actions, attempts, results and court zones. Authorized staff can view the match. Players and linked guardians see only personal summaries, including percentages and landing zones when recorded. You can decline and continue training. All linked guardians must consent separately. Withdrawal hides the entire shared match without erasing its records. Renewed consent applies only to future matches.

**Русский** — Для отслеживания прогресса тренеры могут отмечать участие, состав, действия, попытки, результаты и зоны площадки. Уполномоченный персонал видит матч. Игрок и его подтверждённый родитель видят только личную сводку, включая проценты и зоны приземления мяча при наличии данных. Можно отказаться и продолжить тренировки. Необходимо отдельное согласие всех связанных родителей или опекунов. Отзыв согласия скрывает весь матч, но не удаляет записи. Повторное согласие действует только на будущие матчи.

## התקנה בענן · רק אחרי אישור מפורש של ליעד

Preview והאתר חולקים מסד לפי דוח המפעיל. לעצור שימוש, לאמת גיבוי יומי עדכני ולייצא מסד מיד לפני ההתקנה. לשמור את הייצוא פרטי ולבדוק בנפרד אם נוספו קבצים באחסון. שחזור ענן עלול למחוק שינויים מאוחרים. לא נוסה שחזור מנוהל. אין להשתמש ב־ZIP הישן.

### הודעה 1 ל־Lovable · רק כשכל התנאים לעיל אומתו

```text
Stage 16C — install the reviewed backend bundle only. I authorize installation on this connected project during this maintenance window. I have confirmed owner sign-in, enabled Disable sign-up and prepared a database backup/export. Keep accounts as they are. Do not require further account cleanup.

Confirm beta/player-attempts-06b contains b0be2a9 and the current launch handoff. Verify bundle.py and MANIFEST.json SHA256 54f70471f50454825204bdb30b90351ad392af814cdb83d68293adcd5e10b2bf. Verify the backup/export covers the current state and inspect storage coverage; if this cannot be established, report only that concrete missing item before writing.

Run docs/install/stage-16b/preflight-readonly.sql. Require 32 matching originals, no STOP, NOT INSTALLED, one confirmed approved owner with coach membership. Latest counts were 24 total, 2 approved including owner, 1 suspended, 21 pending. Re-read current counts; explain any difference before writing. Preserve all account states, roles and memberships. The remaining approved non-owner may lose app access under 0035 until prerequisites are met. Do not promote, suspend or delete anyone.

Apply the eleven manifest files 0032–0042 in order using the managed migration tool with exact source_path, one file per transaction. Re-run preflight after each. Require PARTIAL N OF 11 in order and finally INSTALLED 11 OF 11 with ledger/source matches. Stop on failure, unexpected state or approval pause and identify the last verified installed file. Do not rerun completed files blindly. Do not restore or execute destructive rollbacks automatically.

Keep every code and SQL release gate false, including legal approval. Approved wording, reviewer content and email acceptance remain activation work and do not require fictional approval to install the schema. No dummy data, real emails, package updates, merge or publishing. Verify owner access where possible; distinguish database proof from an untested browser login. Finish with installed count, gates, unchanged account counts and the single next activation action.
```

אם נעצר באמצע, לא להריץ שוב את ההודעה. לבדוק את היומן ואת הקובץ האחרון שהושלם. כל חידוש מתחיל מהקובץ הבא שאומת ובאישור נפרד. אם יש נזק, לעצור כתיבות ולבחון שחזור עם הבעלים. אין להפעיל אוטומטית סקריפט מחיקה.

### הודעה 2 ל־Lovable · הכנת הפעלה אחרי אימות בעלים בהתקנה

```text
Stage 17 preparation only. Check installed 11/11, actual provider evidence and the exact approved multilingual versions supplied by the operator. Prepare a reviewable activation diff and trusted publication plan only. Map every LEGAL_STATUS fact to evidence, versioned receipts, four consent purposes, separate match_stat_notices, reviewer scopes and approved content. Stage access_invitation_prerequisites_met and INVITES_BACKEND_READY first, then ASSIGNMENTS_BACKEND_READY, JUMP_TESTS_READY, SESSION_TOOLS_READY, ATHLETE_CARD_READY, OBSERVATIONS_READY and finally match_stat_enabled plus YOUTH_MATCH_READY. Do not flip legacy PERSISTENCE_READY. Keep missing prerequisites blocked. No synthetic fixtures or dummy approval. Include a way to close new access without deleting data. No live changes, deployment, messages or switch flips. Return exact diff and missing evidence.
```

הודעה זו אינה מפעילה את המערכת. אחרי בדיקת השינויים ואישור נפרד לכל שינוי חי, מפרסמים את המסמכים המאושרים במסלול המורשה ומפעילים לפי הסדר שבדוח, בקבוצת בדיקה סגורה. אם אי אפשר להגביל חשיפה לחשבונות הבדיקה, אין להפעיל. לא להסתמך על מספר קבוע של הודעות או על יתרת קרדיטים.

## מבחן קבלה לפני משפחה ראשונה

להשתמש בחשבונות בדיקה בשליטת המפעיל ובדמויות מומצאות. לתעד גרסה, מכשיר, צעד ותוצאה ללא פרטים מזהים.

- [ ] כניסה חוזרת כבעלים. הזמנה אישית מגיעה פעם אחת. קוד שגוי, פג, מבוטל, משומש או של כתובת אחרת לא מכניס. אין הרשמה פתוחה.
- [ ] שם פרטי ומשפחה בסגל. מאמן חדש משויך לקבוצה שנבחרה בלבד. אין אישור לאחרים. הרשאות קודמות עוצרות אישור מאמן חדש לבדיקה.
- [ ] הורה מאומת, קישור, מסמכים והסבר לילד. סירוב לצילום לא חוסם אימון. הורה רואה רק את הילד המקושר, ללא הערות צוות או עריכת ביצוע. משפחה אחרת חסומה.
- [ ] מאמן מקצה אימון מאושר. שינוי שעה אישית לא מזיז קבוצה. השלמה נשמרת בכניסה חדשה. בנייה עצמית רק בהרשאה. לבדוק גם RSVP, נוכחות, מדידת קפיצה וכרטיס אישי.
- [ ] משחק בסגל בדיקה עם אישור משחק נפרד. לבדוק רוטציה במעבר הגשה, ליברו, נקודה אחת בלחיצה כפולה, תיקון וביטול. לרשום שתי התקפות מדורגות, אחת מנצחת ואחת שנבלמה בהגנה ללא נקודה אישית. לצפות ב־1/2 וב־50% ולבדוק שמפת הנחיתה מציגה יעד ולא מקור. לבדוק מול כניסה חדשה. משיכה מסתירה את המשחק גם בחיבור קיים. אישור חדש לא מחזיר את העבר.
- [ ] iPhone Safari ומסך הבית, אנדרואיד, עברית/אנגלית/רוסית, חזרה מרקע, מקלדת וניתוק בזמן שמירה. אין הצלחה מדומה או כפילות. האפליקציה דורשת רשת לנתונים.
- [ ] רק אחרי מעבר כל הסעיפים ואישור פרסום מפורש, לפתוח למשפחה אחת בהזמנה ולעקוב לפני הרחבה. עד אז הדגמה סינתטית בלבד.
