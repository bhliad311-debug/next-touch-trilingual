/**
 * What a person reads for a team. Selection always stays on the team id; this only decides the visible words.
 * A stored name that is really a machine string (an id, a run marker, a long token) is replaced by a numbered,
 * localized label, numbered by the team's place in the caller's own authorized list so two teams never read the same.
 */
import type { Locale } from './locales';

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const WORD: Record<Locale, string> = { he: 'קבוצה', en: 'Team', ru: 'Команда' };
export function technicalName(name: string | null | undefined): boolean {
  const n = (name ?? '').trim();
  return !n || UUID.test(n) || /\d{6,}/.test(n) || /[0-9a-f]{12,}/i.test(n) || (n.length > 32 && !/\s/.test(n)) || /^[a-z0-9]+(?:[-_][a-z0-9]+){2,}$/i.test(n);
}
export function teamLabel(name: string | null | undefined, index: number, locale: Locale): string {
  return technicalName(name) ? `${WORD[locale]} ${Math.max(0, index) + 1}` : (name as string).trim();
}
/** Labels for a list of teams, keyed by id. Human names stay; technical ones become "Team 1", "Team 2"… in list order. */
export function teamLabels(teams: { id: string; name: string | null | undefined }[], locale: Locale): Map<string, string> {
  const out = new Map<string, string>(); const seen = new Set<string>(); let n = 0;
  for (const team of teams) { if (out.has(team.id)) continue; let label = technicalName(team.name) ? `${WORD[locale]} ${++n}` : (team.name as string).trim(); while (seen.has(label)) label = `${WORD[locale]} ${++n}`; seen.add(label); out.set(team.id, label); }
  return out;
}
/** A person shown without their account id: "Coach 1", "Coach 2"… in list order. The id itself belongs under technical details. */
export function numbered(word: string, index: number): string { return `${word} ${index + 1}`; }
