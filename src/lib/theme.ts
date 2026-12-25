export const colors = {
  ground: '#F3F6F5',
  card: '#FFFFFF',
  ink: '#0F2A2E',
  muted: '#55676A',
  line: '#DCE4E2',
  brand: '#0B6B5C',
  brandTint: '#DDEFEA',
  brandDark: '#084F44',
  amber: '#F2A63B',
  amberTint: '#FCE9C8',
  amberText: '#7A4A00',
  danger: '#B3261E',
  dangerTint: '#FBECEB',
  dangerLine: '#F2C4C0',
  /** Text and icons placed on the brand green or on dark call screens. */
  onBrand: '#FFFFFF',
  onBrandSoft: '#CFE9E3',
  /** Borders of text boxes and other controls: at least 3:1 against white, so the box edge is visible. */
  field: '#768A8C',
  /** The off side of a switch: 3:1 against the page. */
  track: '#6E8284',
  /** Call and photo-viewer screens. */
  night: '#0B1F22',
  nightRaised: '#143A3F',
  onNight: '#FFFFFF',
  onNightSoft: '#C9D6D4',
  success: '#1E7A46',
  /** The 'Online' dot on the dark hub header. */
  online: '#3DDC97',
  /** Grouped sections and placeholders sit slightly below the page. */
  sunken: '#E6ECEB',
};

/** One spacing rhythm on a 4-point grid: tight pairs, groups, sections and screens. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

/** Icon sizes, so icons at the same level always match. */
export const icon = { sm: 18, md: 22, lg: 26 };

/** Figures that line up and don't jump as they change: money, codes and timers. */
export const tabular = { fontVariant: ['tabular-nums' as const] };

export const radius = { sm: 10, md: 16, lg: 24, pill: 999 };

/**
 * LanDu's type pairing: Fraunces (a warm serif) for screen titles and big numbers, so the app reads
 * like a trusted clinic rather than a template; Manrope (a clear, open sans) for everything else,
 * which stays legible at small sizes on budget phones.
 */
export const fonts = {
  display: 'Fraunces_600SemiBold',
  displayBold: 'Fraunces_700Bold',
  body: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  semibold: 'Manrope_600SemiBold',
  bold: 'Manrope_700Bold',
  extrabold: 'Manrope_800ExtraBold',
};

/** Motion: springs, never linear. Taps 150-250 ms, sheets and pages 300-450 ms; closing is quicker than opening. */
export const motion = {
  tap: 180,
  open: 360,
  close: 240,
  stagger: 30,
  spring: { damping: 18, stiffness: 220, mass: 0.9 },
  softSpring: { damping: 22, stiffness: 160 },
  /** Press feedback: dims and shrinks slightly within 100 ms, lets go a little slower. */
  pressIn: 90,
  pressOut: 160,
  pressedScale: 0.97,
  pressedOpacity: 0.82,
};

export type VisitMode = 'video' | 'audio' | 'clinic';

export const modeLabels: Record<VisitMode, { label: string; note: string }> = {
  video: { label: 'Video', note: 'Face to face' },
  audio: { label: 'Audio', note: 'Low data' },
  clinic: { label: 'Clinic', note: 'In person' },
};

/** Money is stored in kobo. 500000 kobo is shown as ₦5,000. */
export function naira(kobo: number): string {
  return '₦' + Math.round(kobo / 100).toLocaleString('en-NG');
}

export function initials(name: string): string {
  return name
    .replace(/^Dr\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}

export function formatWhen(iso: string): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' });
  const time = d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' });
  return `${day} · ${time}`;
}
