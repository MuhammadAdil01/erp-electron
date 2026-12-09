import { describe, expect, it } from 'vitest';
import {
  formatWithPattern, getActiveDateFormat, setCompanyDateFormat, setPersonalDateFormat,
} from './dateFormatter';
import { DATE_FORMAT_OPTIONS } from '../components/administration/SystemInitialization/generalSettings.schema';

describe('formatWithPattern', () => {
  const sample = { year: 2026, month: 10, day: 14 };

  it.each(DATE_FORMAT_OPTIONS.map((o) => [o.value, o.label] as const))(
    '%s prints the example its label promises',
    (pattern, label) => {
      const example = /\(e\.g\. (.+)\)$/.exec(label)?.[1];
      expect(example).toBeTruthy();
      expect(formatWithPattern(sample, pattern)).toBe(example);
    },
  );
});

describe('active date format', () => {
  it('lets a personal default win over the company setting, in either order', () => {
    setCompanyDateFormat('dd/MM/yyyy');
    setPersonalDateFormat('yyyy-MM-dd');
    expect(getActiveDateFormat()).toBe('yyyy-MM-dd');

    setCompanyDateFormat('MM/dd/yyyy');
    expect(getActiveDateFormat()).toBe('yyyy-MM-dd');

    setPersonalDateFormat(null);
    expect(getActiveDateFormat()).toBe('MM/dd/yyyy');
  });
});
