import {render, screen, fireEvent, waitFor} from '@testing-library/react';
import {beforeEach, it, expect, vi} from 'vitest';
import type {ComponentType} from 'react';
import {entryText} from '@/lib/next-touch/private-entry';

const h=vi.hoisted(()=>({otp:vi.fn(),google:vi.fn(),closed:false}));
vi.mock('@/lib/next-touch/legal-status',()=>({LEGAL_STATUS:{get signupEnforcedByProvider(){return h.closed},wordingApproved:false,receiptStorageProven:false,ownerVerified:false,operatorDetailsSet:false}}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{signInWithOtp:h.otp}}}));
vi.mock('@/integrations/lovable',()=>({lovable:{auth:{signInWithOAuth:h.google}}}));
vi.mock('@/components/next-touch/auth-provider',()=>({useAuth:()=>({ready:true,user:null})}));
vi.mock('@/components/next-touch/locale-provider',()=>({useLocale:()=>({locale:'he',t:(key:string)=>key})}));
vi.mock('@/components/next-touch/account-summary',()=>({AccountSummary:()=>null}));
vi.mock('@tanstack/react-router',()=>({createFileRoute:()=>({component}:{component:ComponentType})=>({component,useSearch:()=>({}),useNavigate:()=>vi.fn()})}));
import {Route} from '@/routes/auth';
const Login=(Route as unknown as {component:ComponentType}).component;
beforeEach(()=>{h.closed=false;h.otp.mockReset();h.google.mockReset()});
it('offers existing-only email login when invitations are offline and identity provider signup is unverified',async()=>{
 h.otp.mockResolvedValue({error:null});render(<Login/>);
 expect(screen.queryByText('google')).toBeNull();
 const send=screen.getByText(entryText.he[9]);
 fireEvent.click(send);expect(h.otp).not.toHaveBeenCalled();
 fireEvent.change(screen.getByLabelText('email'),{target:{value:'Owner@example.invalid'}});
 fireEvent.click(send);fireEvent.click(send);
 expect(h.otp).toHaveBeenCalledTimes(1);
 expect(h.otp).toHaveBeenCalledWith({email:'owner@example.invalid',options:{shouldCreateUser:false}});
 expect(await screen.findByText(entryText.he[10])).toBeTruthy();
});
it('offers Google only after provider self-registration controls have been verified',async()=>{
 h.closed=true;h.google.mockResolvedValue({redirected:true});render(<Login/>);
 fireEvent.click(screen.getByText('google'));
 await waitFor(()=>expect(h.google).toHaveBeenCalledWith('google',{redirect_uri:window.location.origin}));
 expect(h.otp).not.toHaveBeenCalled();
});
