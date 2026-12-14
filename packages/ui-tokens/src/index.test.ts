import { describe, expect, it } from 'vitest';
import { ACCENT_TOKENS, COURSE_PALETTE, getContrastRatio, hashCourseColor } from './index.js';

describe('@ctu-planner/ui-tokens', () => {
  it('meets WCAG AA (>= 4.5:1) for light and dark accent pairs', () => {
    expect(getContrastRatio(ACCENT_TOKENS.light.bg, ACCENT_TOKENS.light.ink)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio(ACCENT_TOKENS.dark.bg, ACCENT_TOKENS.dark.ink)).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio('#171717', '#FAFAFA')).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio('#525252', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio('#737373', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio('#EDEDED', '#141415')).toBeGreaterThanOrEqual(4.5);
    expect(getContrastRatio('#85858B', '#19191B')).toBeGreaterThanOrEqual(4.5);
  });

  it('meets WCAG AA (>= 4.5:1) for all 8 light course palette fill/text pairs', () => {
    for (const token of COURSE_PALETTE) {
      const ratio = getContrastRatio(token.lightFill, token.lightText);
      expect(ratio, `Course color ${token.id} light ratio ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('hashes course codes deterministically', () => {
    const a = hashCourseColor('CT101H');
    const b = hashCourseColor('ct101h ');
    expect(a.id).toBe(b.id);
    expect(COURSE_PALETTE.length).toBe(8);
  });
});
