import { Link } from '@tanstack/react-router';
import { LockKeyhole } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import type { ReturnKey } from '@/lib/next-touch/return-path';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';

/** Private screens render nothing of their own until someone is signed in; sign-in returns to the same destination. */
export function SignInGate({ from, children }: { from: ReturnKey; children: ReactNode }) {
  const { user, ready } = useAuth(); const { t } = useLocale();
  if (!ready) return <p role="status">{t('loading')}</p>;
  if (user) return <>{children}</>;
  return <section className="quiet-panel" aria-labelledby="gate-title"><span className="tile-icon"><LockKeyhole /></span><h2 id="gate-title">{t('gateTitle')}</h2><p>{t('gateText')}</p><Button asChild><Link to="/auth" search={{ from }}>{t('gateSignIn')}</Link></Button></section>;
}
