export interface CourseColorToken {
  id: string;
  name: string;
  lightFill: string;
  lightBorder: string;
  lightText: string;
  darkFill: string;
  darkBorder: string;
  darkText: string;
}

/**
 * 8 muted course colors for timetable blocks and 13-period strips.
 * Deliberately excludes purple/violet.
 */
export const COURSE_PALETTE: readonly CourseColorToken[] = [
  {
    id: 'blue',
    name: 'Lam',
    lightFill: '#DCE8FB',
    lightBorder: '#1D5FC2',
    lightText: '#144691',
    darkFill: 'rgba(29, 95, 194, 0.22)',
    darkBorder: '#60A5FA',
    darkText: '#93C0FF',
  },
  {
    id: 'teal',
    name: 'Ngọc',
    lightFill: '#D5F0EC',
    lightBorder: '#0F766E',
    lightText: '#0D5E58',
    darkFill: 'rgba(15, 118, 110, 0.22)',
    darkBorder: '#2DD4BF',
    darkText: '#5EEAD4',
  },
  {
    id: 'green',
    name: 'Lục',
    lightFill: '#DDF2DC',
    lightBorder: '#2F7D32',
    lightText: '#235E25',
    darkFill: 'rgba(47, 125, 50, 0.22)',
    darkBorder: '#4ADE80',
    darkText: '#86EFAC',
  },
  {
    id: 'olive',
    name: 'Ô liu',
    lightFill: '#ECEFD6',
    lightBorder: '#6B7A1F',
    lightText: '#4F5B16',
    darkFill: 'rgba(107, 122, 31, 0.22)',
    darkBorder: '#BEF264',
    darkText: '#D9E27A',
  },
  {
    id: 'amber',
    name: 'Hổ phách',
    lightFill: '#FBEBD0',
    lightBorder: '#A15C07',
    lightText: '#7C4505',
    darkFill: 'rgba(161, 92, 7, 0.22)',
    darkBorder: '#FBBF24',
    darkText: '#FCD34D',
  },
  {
    id: 'coral',
    name: 'San hô',
    lightFill: '#FBE0D8',
    lightBorder: '#B4432A',
    lightText: '#8C321E',
    darkFill: 'rgba(180, 67, 42, 0.22)',
    darkBorder: '#F87171',
    darkText: '#FCA5A5',
  },
  {
    id: 'rose',
    name: 'Hồng',
    lightFill: '#F8DDE4',
    lightBorder: '#A8325A',
    lightText: '#832344',
    darkFill: 'rgba(168, 50, 90, 0.22)',
    darkBorder: '#F472B6',
    darkText: '#F9A8D4',
  },
  {
    id: 'slate',
    name: 'Đá',
    lightFill: '#E4E7EC',
    lightBorder: '#475467',
    lightText: '#344054',
    darkFill: 'rgba(71, 84, 103, 0.28)',
    darkBorder: '#94A3B8',
    darkText: '#CBD5E1',
  },
] as const;

/**
 * Deterministic FNV-1a hash so the same courseCode always maps to the same color index.
 */
export function hashCourseColorIndex(courseCode: string): number {
  const normalized = courseCode.trim().toUpperCase();
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % COURSE_PALETTE.length;
}

export function hashCourseColor(courseCode: string): CourseColorToken {
  return COURSE_PALETTE[hashCourseColorIndex(courseCode)]!;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const toLin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexToRgb(hexA));
  const l2 = relativeLuminance(hexToRgb(hexB));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export const ACCENT_TOKENS = {
  light: { bg: '#1D5FC2', hover: '#174EA0', ink: '#FFFFFF' },
  dark: { bg: '#7AB0FF', hover: '#99C2FF', ink: '#0B1730' },
} as const;
