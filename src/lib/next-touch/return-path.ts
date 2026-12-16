/** Sign-in can only return to a fixed list of in-app destinations; free-form addresses are never accepted. */
export const returnKeys = ['today', 'training', 'progress', 'team', 'more', 'habits', 'clips', 'ai'] as const;
export type ReturnKey = (typeof returnKeys)[number];
export function parseReturn(value: unknown): ReturnKey | undefined {
  return typeof value === 'string' && (returnKeys as readonly string[]).includes(value) ? (value as ReturnKey) : undefined;
}
