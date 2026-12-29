export type MascotId = 'tycoon' | 'exec' | 'trader' | 'landlady' | 'heir' | 'lucky_cat';

export interface MascotPreset {
  id: MascotId;
  label: string;
}

export interface MascotColorSwatch {
  id: string;
  label: string;
  hex: string;
}

export const MASCOT_PRESETS: readonly MascotPreset[] = [
  { id: 'tycoon', label: '經典大亨' },
  { id: 'exec', label: '中環女強人' },
  { id: 'trader', label: '金融炒家' },
  { id: 'landlady', label: '包租婆' },
  { id: 'heir', label: '豪宅少爺' },
  { id: 'lucky_cat', label: '招財金貓' },
] as const;

export const MASCOT_COLORS: readonly MascotColorSwatch[] = [
  { id: 'gold', label: '香檳金', hex: '#E5B84B' },
  { id: 'crimson', label: '緋紅', hex: '#E11D48' },
  { id: 'harbour', label: '維港藍', hex: '#0EA5E9' },
  { id: 'emerald', label: '翡翠綠', hex: '#10B981' },
  { id: 'amethyst', label: '紫晶', hex: '#A855F7' },
  { id: 'bronze', label: '古銅', hex: '#D97706' },
] as const;

const VALID_MASCOT_ID_SET = new Set<string>(MASCOT_PRESETS.map((p) => p.id));
const CANONICAL_COLOR_BY_UPPER = new Map<string, string>(
  MASCOT_COLORS.map((c) => [c.hex.toUpperCase(), c.hex])
);

export function isValidMascotId(value: unknown): value is MascotId {
  return typeof value === 'string' && VALID_MASCOT_ID_SET.has(value);
}

export function normalizeAccentColor(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return CANONICAL_COLOR_BY_UPPER.get(value.trim().toUpperCase()) ?? null;
}

export function isValidAccentColor(value: unknown): value is string {
  return normalizeAccentColor(value) !== null;
}

export function getMascotLabel(mascotId: MascotId): string {
  return MASCOT_PRESETS.find((p) => p.id === mascotId)?.label ?? '經典大亨';
}

export function getFallbackMascotId(seatIndex: number = 0): MascotId {
  const safeIndex = Number.isFinite(seatIndex) ? Math.abs(Math.trunc(seatIndex)) : 0;
  return MASCOT_PRESETS[safeIndex % MASCOT_PRESETS.length].id;
}

export function resolvePlayerMascotId(mascotId: unknown, seatIndex: number = 0): MascotId {
  return isValidMascotId(mascotId) ? mascotId : getFallbackMascotId(seatIndex);
}

export function pickAvailableMascotCombo(
  existingPlayers: ReadonlyArray<{ mascotId?: MascotId; color?: string }>,
  preferred?: { mascotId?: unknown; accentColor?: unknown }
): { mascotId: MascotId; accentColor: string } {
  const usedColors = new Set(
    existingPlayers
      .map((p) => normalizeAccentColor(p.color))
      .filter((c): c is string => Boolean(c))
  );
  const usedMascots = new Set(
    existingPlayers
      .map((p) => p.mascotId)
      .filter((m): m is MascotId => isValidMascotId(m))
  );

  // Accent color must be unique among players so board tokens never confuse two players
  const preferredColor = normalizeAccentColor(preferred?.accentColor);
  const accentColor =
    (preferredColor && !usedColors.has(preferredColor) ? preferredColor : null) ??
    MASCOT_COLORS.find((c) => !usedColors.has(c.hex))?.hex ??
    MASCOT_COLORS[existingPlayers.length % MASCOT_COLORS.length].hex;

  // Duplicate mascotId is allowed if explicitly preferred; auto-assignment prefers unused presets
  const preferredMascot = isValidMascotId(preferred?.mascotId) ? preferred.mascotId : null;
  const mascotId =
    preferredMascot ??
    MASCOT_PRESETS.find((m) => !usedMascots.has(m.id))?.id ??
    MASCOT_PRESETS[existingPlayers.length % MASCOT_PRESETS.length].id;

  return { mascotId, accentColor };
}
