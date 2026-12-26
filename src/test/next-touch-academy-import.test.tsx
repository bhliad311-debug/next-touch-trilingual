import {it,expect,vi} from 'vitest';
import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
const h=vi.hoisted(()=>({save:vi.fn()}));
vi.mock('@tanstack/react-start',()=>({useServerFn:(f:unknown)=>f}));
vi.mock('@/components/next-touch/locale-provider',()=>({useLocale:()=>({locale:'he'})}));
vi.mock('@/components/next-touch/auth-provider',()=>({useAuth:()=>({user:{id:'author'}})}));
vi.mock('@/lib/next-touch/academy-drafts.functions',()=>({saveAcademyDraft:h.save}));
import {AcademyDraftImport} from '@/components/next-touch/academy-draft-import';
it('only offers absent drafts, sends the slug, and blocks duplicate clicks',async()=>{
 let finish:()=>void=()=>{};h.save.mockReturnValue(new Promise(resolve=>{finish=()=>resolve({id:'synthetic'})}));
 render(<QueryClientProvider client={new QueryClient()}><AcademyDraftImport existing={['first_rally']}/></QueryClientProvider>);
 fireEvent.click(screen.getByText('הוספת טיוטות יסוד'));
 expect((screen.getByRole('button',{name:'כבר קיים'}) as HTMLButtonElement).disabled).toBe(true);
 const buttons=screen.getAllByRole('button',{name:'שמירת טיוטה'});fireEvent.click(buttons[0]!);fireEvent.click(buttons[0]!);
 expect(h.save).toHaveBeenCalledTimes(1);expect(h.save).toHaveBeenCalledWith({data:{slug:'rotation_basics'}});
 finish();await waitFor(()=>expect(screen.getByRole('status').textContent).toContain('נשמרה'));
});
