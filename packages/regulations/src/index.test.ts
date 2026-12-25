import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REGULATIONS,
  classifyGpa4,
  isConditionByName,
  isPhysicalEducation,
  letterToGpa4,
  roundHalfUp2,
  score10ToLetter,
} from './index.js';

describe('@ctu-planner/regulations', () => {
  it('maps real CTU scores from D5050A0 samples accurately', () => {
    expect(score10ToLetter(10.0)).toBe('A');
    expect(score10ToLetter(9.0)).toBe('A');
    expect(score10ToLetter(8.5)).toBe('B+');
    expect(score10ToLetter(7.6)).toBe('B');
    expect(score10ToLetter(7.4)).toBe('B');
    expect(score10ToLetter(6.7)).toBe('C+');
    expect(score10ToLetter(5.5)).toBe('C');
    expect(score10ToLetter(5.0)).toBe('D+');
    expect(score10ToLetter(4.0)).toBe('D');
    expect(score10ToLetter(3.9)).toBe('F');
  });

  it('rounds half-up without IEEE 754 binary precision errors', () => {
    expect(roundHalfUp2(3.375)).toBe(3.38);
    expect(roundHalfUp2(1.005)).toBe(1.01);
    expect(roundHalfUp2(3.8125)).toBe(3.81);
    expect(roundHalfUp2(2.9583333)).toBe(2.96);
  });

  it('classifies GPA per D5050A0 footnote thresholds', () => {
    expect(classifyGpa4(3.6).name).toBe('Xuất sắc');
    expect(classifyGpa4(3.59).name).toBe('Giỏi');
    expect(classifyGpa4(3.38).name).toBe('Giỏi');
    expect(classifyGpa4(3.19).name).toBe('Khá');
    expect(classifyGpa4(2.49).name).toBe('Trung bình');
    expect(classifyGpa4(1.99).name).toBe('Yếu / Kém');
  });

  it('detects condition courses and physical education prefixes', () => {
    expect(isConditionByName('Giáo dục quốc phòng và An ninh 1 (*)')).toBe(true);
    expect(isConditionByName('Lập trình căn bản A')).toBe(false);
    expect(isPhysicalEducation('TC025')).toBe(true);
    expect(isPhysicalEducation('CT101H')).toBe(false);
    expect(letterToGpa4('B+')).toBe(3.5);
    expect(DEFAULT_REGULATIONS.verified).toBe(false);
  });
});
