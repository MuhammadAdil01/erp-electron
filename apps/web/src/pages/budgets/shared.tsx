import { ApiError } from '@erp/sdk';
import { Breadcrumbs, Combobox, Input, StatusChip, useToast } from '@erp/ui';
import { Link, useRouterState } from '@tanstack/react-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useCan } from '../../access';
import { errorMessage } from '../../auth';
import { formatAmount, type Errors } from './form';

// Budget setup: the pieces every screen shares. The sections follow the Budget Setup menu, in its
// order: departments (with their head), cost centres, budget heads, the departments' proposals,
// the annual budget approval, budget scenarios, distribution methods and the budget itself. A
// section is listed only when the member may open it.

const SECTIONS = [
  {
    to: '/budgets/departments',
    label: 'budgets.nav.departments',
    permission: 'core.departments.view',
  },
  {
    to: '/budgets/cost-centres',
    label: 'budgets.nav.cost_centres',
    permission: 'core.cost_centres.view',
  },
  { to: '/budgets/heads', label: 'budgets.nav.heads', permission: 'finance.budget_heads.view' },
  { to: '/budgets', label: 'budgets.nav.proposals', permission: 'finance.budget_proposals.view' },
  { to: '/budgets/annual', label: 'budgets.nav.annual', permission: 'finance.annual_budgets.view' },
  {
    to: '/budgets/scenarios',
    label: 'budgets.nav.scenarios',
    permission: 'finance.budget_scenarios.view',
  },
  {
    to: '/budgets/distribution-methods',
    label: 'budgets.nav.methods',
    permission: 'finance.distribution_methods.view',
  },
  {
    to: '/budgets/budget',
    label: 'budgets.nav.budget',
    permission: 'finance.budget_scenarios.view',
  },
] as const;

/** The Budget setup sections as tabs under the page header. */
export function BudgetNav() {
  const { t } = useTranslation();
  const can = useCan();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const current = (to: string) =>
    to === '/budgets'
      ? path === '/budgets' || path.startsWith('/budgets/proposals')
      : path === to || path.startsWith(`${to}/`);
  return (
    <nav aria-label={t('budgets.nav.label')} className="mb-4 border-b border-line">
      <ul className="m-0 flex list-none flex-wrap gap-1 p-0">
        {SECTIONS.filter((s) => can(s.permission)).map((s) => (
          <li key={s.to}>
            <Link
              to={s.to}
              aria-current={current(s.to) ? 'page' : undefined}
              className={
                current(s.to)
                  ? '-mb-px inline-flex h-9 items-center border-b-2 border-link px-3 text-sm font-medium text-fg no-underline'
                  : '-mb-px inline-flex h-9 items-center border-b-2 border-transparent px-3 text-sm text-muted no-underline hover:text-fg'
              }
            >
              {t(s.label)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** "Budget setup › <page>" breadcrumbs; `parent` adds a list page in between. */
export function BudgetCrumbs({
  page,
  parent,
}: {
  page: string;
  parent?: { to: '/budgets' | '/budgets/annual' | '/budgets/scenarios'; label: string };
}) {
  const { t } = useTranslation();
  const link = 'text-muted no-underline hover:text-fg hover:underline';
  return (
    <Breadcrumbs
      label={t('shell.breadcrumbs')}
      items={[
        {
          label: (
            <Link to="/budgets" className={link}>
              {t('nav.budgets')}
            </Link>
          ),
        },
        ...(parent
          ? [
              {
                label: (
                  <Link to={parent.to} className={link}>
                    {parent.label}
                  </Link>
                ),
              },
            ]
          : []),
        { label: page },
      ]}
    />
  );
}

/** Proposal and annual budget statuses; "returned" reads as needing attention. */
export function BudgetStatus({ status }: { status: string }) {
  const { t } = useTranslation();
  return (
    <StatusChip
      status={status === 'returned' ? 'due_soon' : status}
      label={t(`budgets.status.${status}`)}
    />
  );
}

export function Amount({ value }: { value: string }) {
  return <span className="tabular-nums">{formatAmount(value)}</span>;
}

/** Pick one record by searching (department, member, budget head…); '' means none. */
export function Picker({
  label,
  value,
  onChange,
  options,
  none,
  error,
  disabled,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly { value: string; label: string; hint?: string }[];
  /** The label of "none", when choosing nothing is allowed. */
  none?: string;
  error?: string;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const all = none ? [{ value: '', label: none }, ...options] : options;
  if (disabled) {
    const shown = all.find((o) => o.value === value)?.label ?? none ?? '';
    return <Input label={label} value={shown} readOnly disabled error={error} />;
  }
  return (
    <div className="flex flex-col gap-1.5">
      {/* The combobox names itself for screen readers; this is the visible label. */}
      <span aria-hidden className="text-sm font-medium text-fg">
        {label}
      </span>
      <Combobox
        label={label}
        options={all}
        value={value}
        onChange={onChange}
        placeholder={t('budgets.choose')}
        emptyLabel={t('budgets.nothing_found')}
      />
      {error && <p className="m-0 text-sm text-danger">{error}</p>}
    </div>
  );
}

/** "CODE · Name" for pickers and grids. */
export const codeName = (r: { code: string; name: string }) => `${r.code} · ${r.name}`;

/**
 * Shows an API problem: field errors go to `setErrors`, a version conflict calls `onStale`,
 * and a toast says what happened (the server's own words for refusals it explains).
 */
export function useProblem() {
  const { t } = useTranslation();
  const show = useToast();
  return useCallback(
    (error: unknown, setErrors?: (errors: Errors) => void, onStale?: () => void) => {
      if (error instanceof ApiError) {
        if (error.code === 'precondition_failed' && onStale) {
          onStale();
          return;
        }
        const fields = (error.problem?.errors ?? []).filter((e) => e.field);
        if (fields.length && setErrors) {
          setErrors(Object.fromEntries(fields.map((e) => [e.field!, e.message])));
        }
        if (error.code === 'permission_denied' && error.problem?.detail) {
          show(error.problem.detail, 'error');
          return;
        }
      }
      show(errorMessage(error, t), 'error');
    },
    [show, t],
  );
}
