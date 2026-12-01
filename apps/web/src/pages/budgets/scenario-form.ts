import {
  spreadOverMonths,
  sumDecimals,
  type BudgetScenario,
  type BudgetScenarioLinesInput,
  type BudgetScenarioSummary,
} from '@erp/contracts';
import { isAmount, type Errors } from './form';

// The Budget screen's pure parts: a scenario's lines as a form, the months each line spreads
// into (the same function the API uses, so the preview is what will be saved), the totals, and
// which scenario to open first.

export type ScenarioLineForm = {
  key: string;
  budget_head_id: string;
  department_id: string;
  cost_centre_id: string;
  distribution_method_id: string;
  amount: string;
  notes: string;
};

let nextKey = 0;
export const newScenarioLine = (): ScenarioLineForm => ({
  key: `scenario-line-${++nextKey}`,
  budget_head_id: '',
  department_id: '',
  cost_centre_id: '',
  distribution_method_id: '',
  amount: '',
  notes: '',
});

export function scenarioLinesOf(s: BudgetScenario): ScenarioLineForm[] {
  return s.budget_lines.map((l) => ({
    key: l.id,
    budget_head_id: l.budget_head.id,
    department_id: l.department?.id ?? '',
    cost_centre_id: l.cost_centre?.id ?? '',
    distribution_method_id: l.distribution_method?.id ?? '',
    amount: l.amount,
    notes: l.notes ?? '',
  }));
}

const blank = (l: ScenarioLineForm) =>
  !l.budget_head_id && !l.department_id && !l.cost_centre_id && !l.amount.trim() && !l.notes.trim();

const clean = (amount: string) => amount.trim().replace(/,/g, '');

export function scenarioLinesInputOf(lines: readonly ScenarioLineForm[]): BudgetScenarioLinesInput {
  return {
    lines: lines
      .filter((l) => !blank(l))
      .map((l) => ({
        budget_head_id: l.budget_head_id,
        department_id: l.department_id || null,
        cost_centre_id: l.cost_centre_id || null,
        distribution_method_id: l.distribution_method_id || null,
        amount: clean(l.amount),
        notes: l.notes.trim() || null,
      })),
  };
}

/** Field errors by the index the API will see (blank lines are left out). Values are i18n keys. */
export function validateScenarioLines(lines: readonly ScenarioLineForm[]): Errors {
  const errors: Errors = {};
  const seen = new Set<string>();
  let index = 0;
  for (const l of lines) {
    if (blank(l)) continue;
    if (!l.budget_head_id) errors[`lines.${index}.budget_head_id`] = 'budgets.error.head';
    if (!isAmount(l.amount)) errors[`lines.${index}.amount`] = 'budgets.error.amount';
    const key = `${l.budget_head_id}|${l.department_id}|${l.cost_centre_id}`;
    if (l.budget_head_id && seen.has(key)) {
      errors[`lines.${index}.budget_head_id`] = 'budgets.error.line_twice';
    }
    seen.add(key);
    index++;
  }
  return errors;
}

/** The index a form line has in what is sent, or null for a blank line. */
export function sentIndex(lines: readonly ScenarioLineForm[], key: string): number | null {
  let index = 0;
  for (const l of lines) {
    if (blank(l)) continue;
    if (l.key === key) return index;
    index++;
  }
  return null;
}

/** A line's twelve months as they will be saved; zeros while its amount is not valid yet. */
export function monthsOf(
  line: ScenarioLineForm,
  ratiosOf: ReadonlyMap<string, readonly string[]>,
): string[] {
  if (!isAmount(line.amount)) return Array<string>(12).fill('0.00');
  const ratios = line.distribution_method_id
    ? (ratiosOf.get(line.distribution_method_id) ?? null)
    : null;
  return spreadOverMonths(clean(line.amount), ratios);
}

/** Month-by-month totals across lines, and the year's total. */
export function totalsOf(months: readonly string[][]): { months: string[]; total: string } {
  const byMonth = Array.from({ length: 12 }, (_, m) => sumDecimals(months.map((l) => l[m] ?? '0')));
  return { months: byMonth, total: sumDecimals(byMonth) };
}

/** The scenario to open: the one asked for, else this year's main one, else the newest. */
export function firstScenario(
  scenarios: readonly BudgetScenarioSummary[],
  wanted: string | undefined,
  currentYear: number,
): BudgetScenarioSummary | undefined {
  return (
    scenarios.find((s) => s.id === wanted) ??
    scenarios.find((s) => s.is_main && s.fiscal_year === currentYear) ??
    scenarios.find((s) => s.is_main) ??
    scenarios[0]
  );
}

/** A month's percentage: 0 to 100 with at most four decimals. */
export const PERCENT = /^\d{1,3}(\.\d{1,4})?$/;

/** The twelve months' percentages must be numbers that add up to exactly 100 (an i18n key if not). */
export function ratiosError(ratios: readonly string[]): string | null {
  if (ratios.some((r) => !PERCENT.test(r.trim()) || Number(r) > 100)) {
    return 'budgets.methods.bad_ratio';
  }
  return sumDecimals(ratios.map((r) => r.trim())) === '100.00'
    ? null
    : 'budgets.methods.must_total';
}
