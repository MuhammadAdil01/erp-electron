import type { BudgetProposal, MeAccess } from '@erp/contracts';
import { describe, expect, it } from 'vitest';
import {
  emptyProposal,
  fiscalYearOf,
  fiscalYearOptions,
  formatAmount,
  isAmount,
  maySubmit,
  newLine,
  proposalInputOf,
  sentIndexOf,
  sumAmounts,
  validateProposal,
} from './form';

describe('fiscal years', () => {
  it('run from July to June', () => {
    expect(fiscalYearOf(new Date(2026, 5, 30))).toBe(2025);
    expect(fiscalYearOf(new Date(2026, 6, 1))).toBe(2026);
    expect(fiscalYearOf(new Date(2026, 10, 30))).toBe(2026);
  });

  it('offer last year, this year and the next two', () => {
    expect(fiscalYearOptions(new Date(2026, 10, 30))).toEqual([
      { value: '2025', label: '2025-26' },
      { value: '2026', label: '2026-27' },
      { value: '2027', label: '2027-28' },
      { value: '2028', label: '2028-29' },
    ]);
  });
});

describe('amounts', () => {
  it('accept positive amounts with at most four decimals', () => {
    expect(isAmount('150000')).toBe(true);
    expect(isAmount('1,200,000.50')).toBe(true);
    expect(isAmount('0.0001')).toBe(true);
    expect(isAmount('0')).toBe(false);
    expect(isAmount('-5')).toBe(false);
    expect(isAmount('1.23456')).toBe(false);
    expect(isAmount('abc')).toBe(false);
  });

  it('add up exactly, without floating-point drift', () => {
    expect(sumAmounts(['0.1', '0.2'])).toBe('0.30');
    expect(sumAmounts(['150000.50', '1200000'])).toBe('1350000.50');
    expect(sumAmounts(['1.0005', '2'])).toBe('3.0005');
    expect(sumAmounts(['', 'x', '10'])).toBe('10.00');
    expect(sumAmounts([])).toBe('0.00');
  });

  it('read with thousands separators', () => {
    expect(formatAmount('1350000.5')).toBe('1,350,000.50');
    expect(formatAmount('999.00')).toBe('999.00');
    expect(formatAmount('1234567.1234')).toBe('1,234,567.1234');
  });
});

describe('the proposal form', () => {
  const today = new Date(2026, 10, 30);

  it('leaves out lines nobody started and sends amounts without separators', () => {
    const form = emptyProposal(today);
    form.department_id = 'd1';
    form.title = '  Sales budget ';
    form.lines = [
      { ...newLine(), budget_head_id: 'h1', amount: '1,500.25', justification: ' visits ' },
      newLine(),
    ];
    expect(proposalInputOf(form)).toEqual({
      fiscal_year: 2026,
      department_id: 'd1',
      title: 'Sales budget',
      notes: null,
      lines: [
        { budget_head_id: 'h1', cost_centre_id: null, amount: '1500.25', justification: 'visits' },
      ],
    });
  });

  it('names what is missing, by the index the API will see', () => {
    const form = emptyProposal(today);
    const started = { ...newLine(), amount: '0' };
    form.lines = [newLine(), started];
    expect(validateProposal(form)).toEqual({
      department_id: 'budgets.error.department',
      title: 'budgets.error.title',
      'lines.0.budget_head_id': 'budgets.error.head',
      'lines.0.amount': 'budgets.error.amount',
    });
    expect(sentIndexOf(form, started.key)).toBe(0);
    expect(sentIndexOf(form, form.lines[0]!.key)).toBeNull();
  });
});

describe('who sends a proposal', () => {
  const access = (membership: string, scope?: string) =>
    ({
      membership_id: membership,
      permissions: scope
        ? { 'finance.budget_proposals.submit': [{ scope, values: {} }] }
        : { 'finance.budget_proposals.submit': [{ scope: 'own', values: {} }] },
    }) as unknown as MeAccess;
  const proposal = { department_head: { id: 'head', name: 'Head' } } as BudgetProposal;

  it('is the head of the department, or someone who sends for every department', () => {
    expect(maySubmit(access('head'), proposal)).toBe(true);
    expect(maySubmit(access('clerk'), proposal)).toBe(false);
    expect(maySubmit(access('finance', 'company'), proposal)).toBe(true);
    expect(maySubmit(access('clerk'), { ...proposal, department_head: null })).toBe(false);
    expect(maySubmit(null, proposal)).toBe(false);
  });
});
