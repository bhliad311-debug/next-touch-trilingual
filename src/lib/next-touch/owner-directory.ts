import { technicalName } from './team-label';
import type { Locale } from './locales';
import { DRAFT_CONTACT } from './legal-drafts';

export type Person = {id:string;name:string;team_id:string;user_id:string|null;active:boolean};
export function fullName(first:string,last:string){
  const fields=[first,last].map(x=>x.normalize('NFC').trim().replace(/ +/gu,' '));
  if(fields.some(x=>!/^\p{L}[\p{L}\p{M} .’'״׳־-]*$/u.test(x)||technicalName(x)))return null;
  const name=fields.join(' ');
  return name.length<=80?name:null;
}
export function displayName(rows:Person[]|undefined,user:string){
  const linked=rows?.filter(x=>x.active&&x.user_id===user)??[];
  const names=new Set(linked.map(x=>x.name.trim()));
  const name=linked[0]?.name.trim();
  return names.size===1 && name && !technicalName(name)&&/\s/.test(name)?name:null;
}
export const contact={
 he:['פנייה למאמן במייל','הצטרפות בהזמנה אישית בלבד. פנייה במייל לא יוצרת חשבון.','פנייה להצטרפות','שלום ליעד, אשמח לפרטים על הצטרפות.','שם הפונה','קשר למתאמן','קבוצה','כתובת לחזרה','נא לא לצרף מסמכים, מידע רפואי או פרטים מזהים של ילדים.'],
 en:['Email the coach','Invitation only. An email does not create an account.','Joining the team','Hi Liad, I would like to learn about joining.','Your name','Relationship to player','Group','Reply address','Please omit documents, medical data and identifying details of children.'],
 ru:['Написать тренеру','Вход по приглашению. Письмо не создаёт аккаунт.','Вопрос о присоединении','Здравствуйте, Лиад! Хочу узнать о присоединении.','Ваше имя','Кем приходитесь игроку','Группа','Адрес для ответа','Не прикрепляйте документы, медицинские сведения или личные данные детей.']
} as const;
export function coachMail(locale:Locale){
  const l=contact[locale];
  const body=[l[3],'',...l.slice(4,8).map(x=>x+' — '),'',l[8]].join('\r\n');
  return 'mailto:'+DRAFT_CONTACT.email+'?subject='+encodeURIComponent('NEXT TOUCH · '+l[2])+'&body='+encodeURIComponent(body);
}
export const directory={
 he:['סגל','נדרש זיהוי','שם פרטי','שם משפחה','קבוצה','הוספה לסגל','הפרופיל נשמר. טרם נוצר חשבון.','שם מלא, קבוצה או מזהה','ללא חשבון מקושר','מקושר','פרופיל בסגל אינו מעניק גישה. רק הזמנה אישית מאפשרת להתחיל בהצטרפות.','לא התקבל אישור שמירה. יש לרענן ולבדוק לפני ניסיון נוסף.','כבר קיים שם זה בקבוצה. יש לוודא שזה אדם אחר.','הוספת שחקן נוער','חשבונות קודמים','הצטרפות חדשה דרך הזמנות בלבד. חשבונות קודמים דורשים בדיקת זהות.'],
 en:['Roster','Identity needed','First name','Last name','Team','Add to roster','Profile saved. No account was created.','Full name, team or ID','Not linked','Linked','A roster profile grants no access. Joining starts with an invitation.','Save not confirmed. Refresh and check before retrying.','This name exists. Confirm this is a different player.','Add youth player','Legacy accounts','New members require an invitation. Verify legacy identities separately.'],
 ru:['Состав','Нужна проверка','Имя','Фамилия','Команда','Добавить в состав','Профиль сохранён. Аккаунт не создан.','Имя, команда или ID','Нет привязки','Привязан','Профиль не даёт доступа. Для входа нужно приглашение.','Сохранение не подтверждено. Обновите и проверьте список.','Такое имя уже есть. Подтвердите, что это другой игрок.','Добавить юного игрока','Прежние аккаунты','Вход по приглашению. Прежние аккаунты требуют проверки.']
} as const;
