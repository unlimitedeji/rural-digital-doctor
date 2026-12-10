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
};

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
