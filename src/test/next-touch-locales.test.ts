import { describe, expect, it } from 'vitest';
import { defaultLocale, isLocale, localeDirection, messages } from '@/lib/next-touch/locales';
describe('NEXT TOUCH locale rules', () => {
  it('defaults to Hebrew', () => { expect(defaultLocale).toBe('he'); });
  it('uses RTL only for Hebrew', () => { expect(localeDirection('he')).toBe('rtl'); expect(localeDirection('ru')).toBe('ltr'); expect(localeDirection('en')).toBe('ltr'); });
  it('supports exactly Hebrew, Russian and English', () => { expect(Object.keys(messages).sort()).toEqual(['en', 'he', 'ru']); expect(isLocale('fr')).toBe(false); expect(isLocale('ru')).toBe(true); });
});