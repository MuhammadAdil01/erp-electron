import {
  fiscalYearLabel,
  type BudgetProposal,
  type BudgetProposalInput,
  type MeAccess,
} from '@erp/contracts';

// Budget setup screens: the pure parts (fiscal years, amounts, the proposal form, who may act),
// kept apart from React so they are tested on their own.

/** Field errors by API field name ("title", "lines.0.amount"). */
export type Errors = Record<string, string>;

/** The fiscal year (July to June) a day falls in, by its starting calendar year. */
export function fiscalYearOf(day: Date): number {
  return day.getMonth() >= 6 ? day.getFullYear() : day.getFullYear() - 1;
}

/** Years to plan for: last year, this year and the next two. */
export function fiscalYearOptions(today: Date): { value: string; label: string }[] {
  const current = fiscalYearOf(today);
  return [current - 1, current, current + 1, current + 2].map((y) => ({
    value: String(y),
    label: fiscalYearLabel(y),
  }));
}

const SCALE = 10_000n;
const AMOUNT = /^\d{1,15}(\.\d{1,4})?$/;

/** A positive amount with at most four decimals, as the API takes it. */
export function isAmount(text: string): boolean {
  const t = text.trim().replace(/,/g, '');
  return AMOUNT.test(t) && /[1-9]/.test(t);
}

function units(text: string): bigint {
  const [whole = '0', fraction = ''] = text.trim().replace(/,/g, '').split('.');
  return BigInt(whole || '0') * SCALE + BigInt(fraction.padEnd(4, '0').slice(0, 4) || '0');
}

/** The exact sum of decimal strings, as text with two decimals (more only when needed). */
export function sumAmounts(values: readonly string[]): string {
  const total = values.filter(isAmount).reduce((a, v) => a + units(v), 0n);
  const whole = total / SCALE;
  const fraction = (total % SCALE)
    .toString()
    .padStart(4, '0')
    .replace(/0{1,2}$/, '');
  return `${whole}.${fraction.length >= 2 ? fraction : fraction.padEnd(2, '0')}`;
}

/** 1350000.5 → "1,350,000.50" for reading; the value itself is never rounded. */
export function formatAmount(text: string): string {
  const [whole = '0', fraction = ''] = text.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${grouped}.${fraction.padEnd(2, '0')}`;
}

export type LineForm = {
  key: string;
  budget_head_id: string;
  cost_centre_id: string;
  amount: string;
  justification: string;
};

export type ProposalForm = {
  fiscal_year: string;
  department_id: string;
  title: string;
  notes: string;
  lines: LineForm[];
};

let nextKey = 0;
export const newLine = (): LineForm => ({
  key: `line-${++nextKey}`,
  budget_head_id: '',
  cost_centre_id: '',
  amount: '',
  justification: '',
});

export function emptyProposal(today: Date): ProposalForm {
  return {
    fiscal_year: String(fiscalYearOf(today)),
    department_id: '',
    title: '',
    notes: '',
    lines: [newLine()],
  };
}

export function proposalFormOf(p: BudgetProposal): ProposalForm {
  return {
    fiscal_year: String(p.fiscal_year),
    department_id: p.department.id,
    title: p.title ?? '',
    notes: p.notes ?? '',
    lines: p.lines_detail.map((l) => ({
      key: l.id,
      budget_head_id: l.budget_head.id,
      cost_centre_id: l.cost_centre?.id ?? '',
      amount: l.amount,
      justification: l.justification ?? '',
    })),
  };
}

/** A line nobody has started is left out rather than refused. */
const blank = (l: LineForm) =>
  !l.budget_head_id && !l.cost_centre_id && !l.amount.trim() && !l.justification.trim();

export function proposalInputOf(form: ProposalForm): BudgetProposalInput {
  return {
    fiscal_year: Number(form.fiscal_year),
    department_id: form.department_id,
    title: form.title.trim(),
    notes: form.notes.trim() || null,
    lines: form.lines
      .filter((l) => !blank(l))
      .map((l) => ({
        budget_head_id: l.budget_head_id,
        cost_centre_id: l.cost_centre_id || null,
        amount: l.amount.trim().replace(/,/g, ''),
        justification: l.justification.trim() || null,
      })),
  };
}

/** The checks the API makes too, so mistakes show before saving. Keys are translation keys. */
export function validateProposal(form: ProposalForm): Errors {
  const errors: Errors = {};
  if (!form.department_id) errors.department_id = 'budgets.error.department';
  if (!form.title.trim()) errors.title = 'budgets.error.title';
  let index = 0;
  for (const l of form.lines) {
    if (blank(l)) continue;
    if (!l.budget_head_id) errors[`lines.${index}.budget_head_id`] = 'budgets.error.head';
    if (!isAmount(l.amount)) errors[`lines.${index}.amount`] = 'budgets.error.amount';
    index++;
  }
  return errors;
}

/** API field errors (problem `errors`) keyed by field, mapped back to the form's line order. */
export function apiErrorsOf(
  errors: readonly { field?: string | null; message: string }[] | undefined,
): Errors {
  const out: Errors = {};
  for (const e of errors ?? []) if (e.field) out[e.field] = e.message;
  return out;
}

/** The index a form line has in what is sent (blank lines are skipped). */
export function sentIndexOf(form: ProposalForm, key: string): number | null {
  let index = 0;
  for (const l of form.lines) {
    if (blank(l)) continue;
    if (l.key === key) return index;
    index++;
  }
  return null;
}

/** Whether the member holds the permission for the whole company. */
export function companyWide(access: MeAccess | null | undefined, permission: string): boolean {
  return (access?.permissions[permission] ?? []).some((g) => g.scope === 'company');
}

/** Whether this member may send the proposal: its department's head, or for every department. */
export function maySubmit(access: MeAccess | null | undefined, p: BudgetProposal): boolean {
  if (!access) return false;
  if (p.department_head?.id === access.membership_id) return true;
  return companyWide(access, 'finance.budget_proposals.submit');
}
