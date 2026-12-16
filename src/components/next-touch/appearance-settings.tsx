import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PALETTES, paletteVars, type Mode, type Palette } from '@/lib/next-touch/appearance';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';

const modes: { id: Mode; icon: typeof Sun; label: 'light' | 'dark' | 'apSystem' }[] = [{ id: 'light', icon: Sun, label: 'light' }, { id: 'dark', icon: Moon, label: 'dark' }, { id: 'system', icon: Monitor, label: 'apSystem' }];
/** Light / Dark / Match device, and a palette picker whose previews are drawn from each palette's own tokens in the current mode. */
export function AppearanceSettings() {
  const { t, mode, setMode, palette, setPalette, dark } = useLocale(); const { user } = useAuth();
  const option = (pal: Palette) => { const v = paletteVars(pal, dark); const on = palette === pal.id;
    return <button key={pal.id} type="button" role="radio" aria-checked={on} className="palette-option" onClick={() => setPalette(pal.id)}>
      <span className="palette-preview" aria-hidden><span style={{ background: v['--court'] }} /><span style={{ background: v['--highlight'] }} /><span style={{ background: v['--background'] }} /></span>
      <span className="palette-name"><span>{t(`pal_${pal.id}`)}</span>{on && <><Check className="size-4 shrink-0" aria-hidden /><span className="sr-only">{t('apSelected')}</span></>}</span></button>; };
  return <section className="appearance-block" aria-labelledby="appearance-title">
    <div><h2 id="appearance-title">{t('appearance')}</h2><p>{t('appearanceHint')}</p></div>
    <h3 id="appearance-mode">{t('apMode')}</h3>
    <div className="mode-row" role="group" aria-labelledby="appearance-mode">{modes.map(m => <Button key={m.id} variant={mode === m.id ? 'default' : 'outline'} aria-pressed={mode === m.id} onClick={() => setMode(m.id)}><m.icon aria-hidden />{t(m.label)}</Button>)}</div>
    <h3 id="appearance-palette">{t('apPalette')}</h3>
    {(['volleyball', 'general'] as const).map(group => <div key={group} className="grid gap-2" role="radiogroup" aria-label={`${t('apPalette')}: ${t(group === 'volleyball' ? 'apVolleyball' : 'apGeneral')}`}>
      <p>{t(group === 'volleyball' ? 'apVolleyball' : 'apGeneral')}</p><div className="palette-grid">{PALETTES.filter(x => x.group === group).map(option)}</div></div>)}
    <p>{t(user ? 'apDeviceScope' : 'apDeviceScopeGuest')}</p>
  </section>;
}
