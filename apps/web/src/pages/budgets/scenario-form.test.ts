import type { BudgetScenarioSummary } from '@erp/contracts';
import { describe, expect, it } from 'vitest';
import {
  firstScenario,
  monthsOf,
  newScenarioLine,
  ratiosError,
  scenarioLinesInputOf,
  sentIndex,
  totalsOf,
  validateScenarioLines,
} from './scenario-form';

const EID = ['8', '8', '8', '8', '8', '8', '8', '8', '8', '8', '10', '10'];

describe('the budget lines', () => {
  it('leave out lines nobody started and send amounts without separators', () => {
    const lines = [
      { ...newScenarioLine(), budget_head_id: 'h1', amount: '1,200,000', notes: ' salaries ' },
      newScenarioLine(),
    ];
    expect(scenarioLinesInputOf(lines)).toEqual({
      lines: [
        {
          budget_head_id: 'h1',
          department_id: null,
          cost_centre_id: null,
          distribution_method_id: null,
          amount: '1200000',
          notes: 'salaries',
        },
      ],
    });
  });

  it('name what is missing or twice, by the index the API will see', () => {
    const first = { ...newScenarioLine(), budget_head_id: 'h1', department_id: 'd1', amount: '10' };
    const twice = { ...newScenarioLine(), budget_head_id: 'h1', department_id: 'd1', amount: '5' };
    const empty = { ...newScenarioLine(), amount: '0' };
    const lines = [newScenarioLine(), first, twice, empty];
    expect(validateScenarioLines(lines)).toEqual({
      'lines.1.budget_head_id': 'budgets.error.line_twice',
      'lines.2.budget_head_id': 'budgets.error.head',
      'lines.2.amount': 'budgets.error.amount',
    });
    expect(sentIndex(lines, twice.key)).toBe(1);
    expect(sentIndex(lines, lines[0]!.key)).toBeNull();
  });

  it('preview the months exactly as the API saves them, and total them', () => {
    const ratios = new Map([['eid', EID]]);
    const equal = { ...newScenarioLine(), amount: '1200' };
    const eid = { ...newScenarioLine(), amount: '1000.50', distribution_method_id: 'eid' };
    expect(monthsOf(equal, ratios)).toEqual(Array(12).fill('100.00'));
    expect(monthsOf(eid, ratios)).toEqual([...Array(10).fill('80.04'), '100.05', '100.05']);
    expect(monthsOf({ ...equal, amount: 'abc' }, ratios)).toEqual(Array(12).fill('0.00'));
    const totals = totalsOf([monthsOf(equal, ratios), monthsOf(eid, ratios)]);
    expect(totals.months[0]).toBe('180.04');
    expect(totals.total).toBe('2200.50');
  });
});

describe('distribution method percentages', () => {
  it('must be numbers from 0 to 100 that add up to exactly 100', () => {
    expect(ratiosError(EID)).toBeNull();
    expect(ratiosError([...Array(11).fill('8.3333'), '8.3337'])).toBeNull();
    expect(ratiosError([...EID.slice(0, 11), '9'])).toBe('budgets.methods.must_total');
    expect(ratiosError([...EID.slice(0, 11), '-10'])).toBe('budgets.methods.bad_ratio');
    expect(ratiosError([...EID.slice(0, 11), '101'])).toBe('budgets.methods.bad_ratio');
  });
});

describe('the scenario to open', () => {
  const s = (id: string, year: number, main: boolean) =>
    ({ id, fiscal_year: year, is_main: main }) as BudgetScenarioSummary;
  const list = [s('next', 2027, true), s('alt', 2026, false), s('main', 2026, true)];

  it('is the one asked for, else this year’s main one, else any main one, else the first', () => {
    expect(firstScenario(list, 'alt', 2026)?.id).toBe('alt');
    expect(firstScenario(list, undefined, 2026)?.id).toBe('main');
    expect(firstScenario(list, 'gone', 2030)?.id).toBe('next');
    expect(firstScenario([s('only', 2025, false)], undefined, 2026)?.id).toBe('only');
    expect(firstScenario([], undefined, 2026)).toBeUndefined();
  });
});
