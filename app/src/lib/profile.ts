// Vision profile (G25). Ids match backend/schemas.py. No React Native imports: tested with Node.

export const PROFILE_OPTIONS = [
  { id: 'total', label: 'Tam görme kaybı (%100)' },
  { id: 'severe', label: 'Ağır az görme (%80 ve üzeri)' },
  { id: 'moderate', label: 'Orta az görme (%50–79)' },
  { id: 'mild', label: 'Hafif az görme (%50 altı)' },
  { id: 'central', label: 'Merkezi görme kaybı (makula, yaşa bağlı)' },
  { id: 'tunnel', label: 'Dar görme alanı / tünel görme (glokom)' },
  { id: 'blurry', label: 'Bulanık görme (katarakt)' },
  { id: 'colour', label: 'Renk körlüğü' },
  { id: 'light', label: 'Işığa hassasiyet / gece körlüğü' },
  { id: 'age', label: 'Yaşa bağlı görme azalması' },
  { id: 'skip', label: 'Söylemek istemiyorum' },
] as const;

export type ProfileId = (typeof PROFILE_OPTIONS)[number]['id'];

/** "skip" clears the others; choosing anything else clears "skip". */
export function toggleProfile(selected: readonly ProfileId[], id: ProfileId): ProfileId[] {
  if (selected.includes(id)) return selected.filter((other) => other !== id);
  if (id === 'skip') return ['skip'];
  return [...selected.filter((other) => other !== 'skip'), id];
}

/** Reads the stored comma-separated value; unknown ids are dropped. */
export function parseProfile(stored: string | null): ProfileId[] {
  const ids = (stored ?? '').split(',');
  return PROFILE_OPTIONS.map((option) => option.id).filter((id) => ids.includes(id));
}
