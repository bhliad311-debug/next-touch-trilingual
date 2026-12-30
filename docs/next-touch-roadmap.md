# NEXT TOUCH · מפת פיתוח אחת

בסיס הבדיקה הוא קוד 3.1 והשינויים בענף 3.1.2. המספר בהיסטוריה מציין מה נכנס לקוד. את הגרסה שזמינה לקהל יש לאמת בנפרד בדפדפן ציבורי חדש, גם אחרי דיווח על פרסום מוצלח.

## איפה השתנה הסדר

| גרסה | התכנון המקורי | מה קיים בקוד | מה לבדוק או להשלים |
| --- | --- | --- | --- |
| 2.3 | סימולטור קבלה | אתגר קבלת הגשה | בדיקת רצף בחירת מקבל, יעד ומשוב |
| 2.4 | תרגול טקטי מתקדם | תכנון מהלך על לוח 5–1 | חסימה, כיסוי, הגנה ומעבר משולבים |
| 2.5 | אחידות עיצובית | שלוש נגיעות מקבלה להתקפה | מסכי מובייל, תפריטים, טפסים ומצבים ריקים |
| 2.6 | סגירת פערים | עשרה מצבים בחמישה תפקידים | בדיקות משפחה, הזמנה, שמירה והרשאות |
| 2.7 | בית אישי | גרף Player DNA | לבדוק את כל מסלול הבית ב־3.1.5 |
| 2.8 | מפת יכולות | תוכנית שבועית מתוך משחקים | פערים בין מדידות, שיאים והערכת מאמן |
| 2.9 | מסלול אישי | שמונה שבועות של היסטוריית תרגול | מעקב אחרי מעבר מיעד לביצוע |
| 3.0 | אקדמיה | Player Hub שמחבר משחק ותרגול | ארגון השיעורים ותרגול לפי רמה |
| 3.1 | התמחות לפי תפקיד | סיכום שבועי ומגמות | מסלול מובנה לכל תפקיד |

## סדר הביצוע

1. **3.1.1** מיפוי הרשומות, גישה לגרסה ולעדכונים, תיקון הקבוצה בקישור למשחקים ובדיקת אתר ציבורי.
2. **3.1.2** ניווט מותאם לפי תפקיד שאומת, שפת עיצוב משותפת, המחשת סרגל ותמונות זמינות בהיסטוריה.
3. **3.1.3** מדריך חזותי מלא לפי משימות ותפקידים, תמונה או הדגמה לכל פריט בשלוש השפות, בדיקה של כל יעד משותף. דוגמאות סינתטיות מסומנות בלבד.
4. **3.1.4** הדרכה ראשונה קצרה שמאפשרת דילוג וחזרה, היסטוריית עדכונים עם המחשות לכל גרסה והפרדה בין תיאור היסטורי למדריך החי.
5. **3.1.5** בית שחקן. הפעולה הבאה, היעד וההתקדמות האישית במסך אחד. גם ללא נתונים חייבת להיות דרך להתחיל.
6. **3.1.6** אקדמיה לפי רמה ותפקיד, רצף טקטי והשלמת פערי 2.3–3.1. לוודא שמירת מידע, הסכמות והרשאות בסביבת בדיקה מורשית לפני סגירת סעיף.
7. **3.2** בונה אימון לפי זמן, ציוד, כמות, רמה ומטרה. **3.3** ספריית תרגילים מאוירת והוספה ישירה לאימון.
8. **3.4** אימון חי ועונה למאמן יחיד. נוכחות קבוצתית עם חריגים, מדד נצפה אחד בכל תחנה, רוטציה של 3–5 בכל פעם ותיעוד בנגיעה עם ביטול. מבחן שטח עם 10–15 משתתפים. כל תצפית כוללת זמן, מקור ומספר ניסיונות. ללא תצפית אין ציון. בסיום מציגים את מי שעדיין צריך לראות.
9. **3.5** ניתוח משחקים והשוואות לפי המידע שנאסף. **3.6** דוחות אישיים וקבוצתיים תוך הצגת גודל המדגם.
10. **3.7** מרכז הורים והצטרפות. **3.8** התקנה, ביצועים וניתוקי רשת. **3.9** בדיקות מערכת מלאות.
11. **4.0** וידאו מורשה והערות על ציר הזמן. **4.1** סימולציית משחק. **4.2** עוזר אישי כיעד רשות.

## בדיקת שחרור

- לבדוק שגרסת היעד תואמת לקוד שנבדק, שכל בדיקות הענן הנדרשות עברו ושהמזהה שפורסם זהה למיזוג.
- להריץ את scripts/verify-public-release.py עם Playwright בסביבה בעלת גישה ציבורית. בדיקה שנכשלה משאירה את האימות הציבורי פתוח.
- לבדוק בנפרד בחשבונות בדיקה מאושרים את החלפת התפקיד, הקבוצה והילד. לא להשתמש בנתונים אישיים בהמחשות.

## מלאי המדריך

הסימון מתייחס לתמונה ייעודית בספריית הדוגמאות. רכיב חי או המחשה בהיסטוריה אינם נספרים כתמונה. רישום במדריך אינו מבטיח הפעלה לכל חשבון. הרשאות ומתגי זמינות נבדקים בנפרד.

52 פריטים · 44 יעדים שונים · 8 עם תמונה · 44 ללא תמונה.

יעדים משותפים שדורשים בדיקת מיקום מדויק

- auth ← signIn, account
- more ← appearance, install, notifications
- decisions ← skillMap, decisions
- analytics ← analytics, practiceFocus
- teamCalendar ← calendar, attendance, addSession
- rallyLab ← attackSide, rallyLab

| פריט | יעד | תמונה | קהל |
| --- | --- | --- | --- |
| `gallery` | gallery | — | approved |
| `signIn` | auth | — | guest |
| `account` | auth | — | signed |
| `tour` | tour | — | staff, trainee, guardian, adult |
| `appearance` | more | — | everyone |
| `install` | more | — | everyone |
| `dailyRound` | dailyRound | — | trainee, adult |
| `courtIQ` | courtIQ | — | trainee, adult |
| `playerHub` | playerHub | — | trainee |
| `playerHome` | playerHome | ✓ | trainee |
| `playerXp` | playerXp | ✓ | trainee |
| `skillMap` | decisions | ✓ | approved |
| `missionAwards` | missionAwards | ✓ | trainee |
| `decisions` | decisions | ✓ | approved |
| `week` | week | — | trainee, staff |
| `development` | development | — | trainee |
| `roleTrack` | roleTrack | — | approved |
| `playerWeek` | playerWeek | ✓ | trainee |
| `analytics` | analytics | ✓ | guardian, trainee, staff |
| `practiceFocus` | analytics | — | guardian, trainee, staff |
| `news` | news | — | approved |
| `feedback` | feedback | — | approved |
| `today` | today | — | approved |
| `calendar` | teamCalendar | — | staff, trainee, guardian |
| `attendance` | teamCalendar | — | staff |
| `addSession` | teamCalendar | — | staff |
| `quickPlan` | quickPlan | — | staff |
| `attackSide` | rallyLab | — | approved |
| `courtPlan` | courtCreate | — | staff |
| `runSession` | court | — | staff |
| `assignments` | assignments | — | staff, trainee, guardian |
| `library` | library | — | approved |
| `strength` | strength | — | adult |
| `progress` | progress | — | staff, trainee, guardian, adult |
| `goal` | goal | — | adult |
| `habits` | habits | — | adult, trainee |
| `receiveCourt` | receiveCourt | — | approved |
| `openCourt` | openCourt | — | approved |
| `rallyLab` | rallyLab | — | approved |
| `academyPractice` | academyPractice | — | approved |
| `academyImport` | academyImport | — | staff, owner |
| `tactics` | tactics | ✓ | everyone |
| `lessons` | learn | — | approved |
| `announcements` | teamAnnouncements | — | staff, trainee, guardian |
| `guardians` | teamGuardians | — | staff, guardian |
| `clips` | clips | — | staff, adult, trainee |
| `games` | games | — | staff |
| `roster` | teamRoster | — | staff |
| `coachAi` | ai | — | staff |
| `ownerCenter` | owner | — | owner |
| `notifications` | more | — | signed |
| `legal` | legal | — | everyone |
