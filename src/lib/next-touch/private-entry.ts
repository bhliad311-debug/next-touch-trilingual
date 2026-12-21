import { z } from 'zod';
import { issueFields,issuedSchema,validateInviteBinding } from './invite-model';

export const recipientEmail=z.string().trim().max(254).email().toLowerCase();
export const personalIssue=issueFields.extend({
  email:recipientEmail, delivery:z.enum(['new','pending']), confirmed:z.literal(true)
}).strict().superRefine(validateInviteBinding);
type Request=z.infer<typeof personalIssue>;
type Issued=z.infer<typeof issuedSchema>;
export type Delivery={
  issue:()=>Promise<unknown>;
  send:(email:string)=>Promise<string|null>;
  bind:(invite:string,email:string,expected:string|null)=>Promise<boolean>;
  revoke:(id:string)=>Promise<boolean>;
};
export type Outcome={ok:true;id:string;ref:string;code:string;expiresAt:string}|
  {ok:false;reason:'notReady'|'failed'|'checkDelivery'|'checkRevoke'};
// A provider request can have succeeded even if the reply was lost. Never retry automatically.
// A missing binding makes a code unusable even if compensating revocation also fails.
export async function deliver(input:Request,ready:boolean,io:Delivery):Promise<Outcome>{
  if(!ready)return {ok:false,reason:'notReady'};
  const req=personalIssue.safeParse(input);
  if(!req.success)return {ok:false,reason:'failed'};
  let issued:Issued|undefined;
  try{
    issued=issuedSchema.parse(await io.issue());
    const {email,delivery}=req.data;
    const expected=delivery==='new'?z.string().uuid().parse(await io.send(email)):null;
    if(await io.bind(issued.id,email,expected)===true)
      return {ok:true,id:issued.id,code:issued.code,ref:issued.ref,expiresAt:issued.expires_at};
  }catch{ /* No transport payloads or identities in responses. */ }
  if(!issued)return {ok:false,reason:'failed'};
  try{if(await io.revoke(issued.id))return {ok:false,reason:'checkDelivery'};}catch{ /* ambiguous */ }
  return {ok:false,reason:'checkRevoke'};
}
export const entryText={
 he:['כתובת המייל של מקבל ההזמנה','חשבון חדש · שליחת הזמנה במייל','חשבון ממתין קיים · קוד בלבד','בדקתי את הכתובת, התפקיד והשיוך בסגל','שליחת הזמנה ויצירת קוד','יצירת קוד אישי','יש למסור את הקוד בנפרד. רק החשבון שהוזמן יוכל לממש אותו לאחר אימות המייל.','הקוד בוטל. ייתכן שמייל כבר נשלח. יש לבדוק אם נוצר חשבון ממתין לפני ניסיון נוסף.','הביטול לא אומת. יש לבדוק את רשימת ההזמנות לפני פעולה נוספת.','שליחת קישור כניסה לחשבון קיים','אם החשבון קיים, יש לבדוק את תיבת המייל.','קודם פותחים את ההזמנה במייל, אחר כך מזינים את הקוד מליעד.'],
 en:['Recipient email','New account · email invitation','Existing pending account · code only','I checked the address, role and roster entry','Send invitation and create code','Create personal code','Share the code separately. Only the invited account with verified email can use it.','Code cancelled. An email may have gone out. Check for a pending account before retrying.','Cancellation unconfirmed. Check the invitation list before proceeding.','Email a sign-in link for an existing account','If the account exists, check your inbox.','Open the email invitation first, then enter the code from Liad.'],
 ru:['Почта получателя','Новый аккаунт · приглашение по почте','Аккаунт ожидает решения · только код','Адрес, роль и профиль в команде проверены','Отправить приглашение и создать код','Создать личный код','Передайте код отдельно. Он доступен только приглашённому аккаунту после подтверждения почты.','Код отменён. Письмо могло уйти. Перед повтором проверьте, создан ли аккаунт.','Отмена не подтверждена. Проверьте список приглашений.','Получить ссылку для входа в существующий аккаунт','Если аккаунт есть, проверьте почту.','Откройте приглашение в письме, затем введите код от Лиада.']
} as const;
