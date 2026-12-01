import { FISCAL_MONTHS, type BudgetScenario } from '@erp/contracts';
import { ApiError } from '@erp/sdk';
import {
  Badge,
  Banner,
  Button,
  Card,
  Dialog,
  EmptyState,
  IconButton,
  Input,
  KpiTile,
  PageHeader,
  Select,
  Skeleton,
} from '@erp/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { Plus, Table2, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCan } from '../../access';
import { errorMessage, sdk } from '../../auth';
import { useTranslatedToast } from '../../toasts';
import { fiscalYearOf, formatAmount, type Errors } from './form';
import {
  firstScenario,
  monthsOf,
  newScenarioLine,
  scenarioLinesInputOf,
  scenarioLinesOf,
  sentIndex,
  totalsOf,
  validateScenarioLines,
  type ScenarioLineForm,
} from './scenario-form';
import { Amount, BudgetCrumbs, BudgetNav, codeName, Picker, useProblem } from './shared';

// Budget: a scenario's yearly amounts per budget head, department and cost centre, each spread
// over the twelve fiscal months by a distribution method (equally when none). The month table
// shows what will be saved as it is typed. A scenario can be filled from the year's approved
// annual budget.

export function BudgetPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const search = useSearch({ from: '/budgets/budget' });
  const scenarios = useQuery({
    queryKey: ['budget-scenarios', 'all', false],
    queryFn: () => sdk.budgets.scenarios.list(),
  });
  const list = useMemo(() => scenarios.data?.data ?? [], [scenarios.data]);
  const chosen = firstScenario(list, search.scenario, fiscalYearOf(new Date()));
  const scenario = useQuery({
    queryKey: ['budget-scenario', chosen?.id],
    queryFn: () => sdk.budgets.scenarios.get(chosen!.id),
    enabled: Boolean(chosen),
  });

  const header = (
    <>
      <PageHeader
        breadcrumbs={<BudgetCrumbs page={t('budgets.nav.budget')} />}
        title={t('nav.budgets')}
        description={t('budgets.description')}
      />
      <BudgetNav />
    </>
  );

  if (scenarios.error) {
    return (
      <>
        {header}
        <Banner tone="error">{errorMessage(scenarios.error, t)}</Banner>
      </>
    );
  }
  if (!scenarios.data) {
    return (
      <>
        {header}
        <Skeleton label={t('common.loading')} lines={6} />
      </>
    );
  }
  if (!chosen) {
    return (
      <>
        {header}
        <EmptyState
          icon={<Table2 aria-hidden className="size-5" />}
          title={t('budgets.budget.no_scenarios')}
          description={t('budgets.budget.no_scenarios_hint')}
          action={
            <Link to="/budgets/scenarios" className="text-link">
              {t('budgets.nav.scenarios')}
            </Link>
          }
        />
      </>
    );
  }

  const picker = (
    <div className="mb-4 w-full max-w-md">
      <Select
        label={t('budgets.budget.scenario')}
        value={chosen.id}
        onValueChange={(id) => void navigate({ to: '/budgets/budget', search: { scenario: id } })}
        options={list.map((s) => ({
          value: s.id,
          label: `${s.fiscal_year_label} · ${s.code} · ${s.name}${s.is_main ? ` (${t('budgets.scenarios.main')})` : ''}`,
        }))}
      />
    </div>
  );

  if (scenario.error) {
    const missing = scenario.error instanceof ApiError && scenario.error.code === 'not_found';
    return (
      <>
        {header}
        {picker}
        <Banner tone="error">
          {missing ? t('budgets.not_found') : errorMessage(scenario.error, t)}
        </Banner>
      </>
    );
  }
  if (!scenario.data) {
    return (
      <>
        {header}
        {picker}
        <Skeleton label={t('common.loading')} lines={6} />
      </>
    );
  }
  return (
    <>
      {header}
      {picker}
      <BudgetEditor
        key={`${scenario.data.body.id}:${scenario.data.etag}`}
        scenario={scenario.data.body}
        etag={scenario.data.etag}
      />
    </>
  );
}

function BudgetEditor({ scenario, etag }: { scenario: BudgetScenario; etag: string }) {
  const { t } = useTranslation();
  const can = useCan();
  const queryClient = useQueryClient();
  const toast = useTranslatedToast();
  const problem = useProblem();
  const initial = useMemo(() => scenarioLinesOf(scenario), [scenario]);
  const [lines, setLines] = useState<ScenarioLineForm[]>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [stale, setStale] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadMethod, setLoadMethod] = useState('');

  const editable = can('finance.budget_scenarios.update') && !scenario.archived_at && !stale;
  const dirty = JSON.stringify(lines) !== JSON.stringify(initial);
  const setLine = (key: string, patch: Partial<ScenarioLineForm>) =>
    setLines((all) => all.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const heads = useQuery({
    queryKey: ['budget-setup', 'heads', '', false],
    queryFn: () => sdk.budgets.heads.list(),
    enabled: editable,
  });
  const departments = useQuery({
    queryKey: ['budget-setup', 'departments', '', false],
    queryFn: () => sdk.org.departments.list(),
    enabled: editable,
  });
  const centres = useQuery({
    queryKey: ['budget-setup', 'cost_centres', '', false],
    queryFn: () => sdk.org.costCentres.list(),
    enabled: editable && can('core.cost_centres.view'),
  });
  const methods = useQuery({
    queryKey: ['budget-setup', 'methods', '', false],
    queryFn: () => sdk.budgets.methods.list(),
  });

  // Options: records in use, plus what the saved lines already point at.
  const options = useMemo(() => {
    const merge = (
      active: { id: string; code: string; name: string }[] | undefined,
      saved: ({ id: string; code: string; name: string } | null)[],
    ) => {
      const out = (active ?? []).map((r) => ({ value: r.id, label: codeName(r) }));
      for (const r of saved) {
        if (r && !out.some((o) => o.value === r.id)) out.push({ value: r.id, label: codeName(r) });
      }
      return out;
    };
    const saved = scenario.budget_lines;
    return {
      heads: merge(
        heads.data?.data,
        saved.map((l) => l.budget_head),
      ),
      departments: merge(
        departments.data?.data,
        saved.map((l) => l.department),
      ),
      centres: merge(
        centres.data?.data,
        saved.map((l) => l.cost_centre),
      ),
      methods: merge(
        methods.data?.data,
        saved.map((l) => l.distribution_method),
      ),
    };
  }, [scenario, heads.data, departments.data, centres.data, methods.data]);
  const ratiosOf = useMemo(
    () => new Map((methods.data?.data ?? []).map((m) => [m.id, m.ratios])),
    [methods.data],
  );

  const months = lines.map((l) => monthsOf(l, ratiosOf));
  const totals = totalsOf(months);
  const lineError = (key: string, field: string) => {
    const index = sentIndex(lines, key);
    return index === null ? undefined : errors[`lines.${index}.${field}`];
  };
  const after = (result: { body: BudgetScenario; etag: string }) => {
    queryClient.setQueryData(['budget-scenario', result.body.id], result);
    void queryClient.invalidateQueries({ queryKey: ['budget-scenarios'] });
  };

  const save = async () => {
    const found = Object.fromEntries(
      Object.entries(validateScenarioLines(lines)).map(([f, key]) => [f, t(key)]),
    );
    setErrors(found);
    if (Object.keys(found).length) {
      toast('budgets.fix_errors', 'error');
      return;
    }
    setBusy(true);
    try {
      after(await sdk.budgets.scenarios.saveLines(scenario.id, scenarioLinesInputOf(lines), etag));
      toast('budgets.saved', 'success');
    } catch (error) {
      problem(error, setErrors, () => setStale(true));
    } finally {
      setBusy(false);
    }
  };

  const load = async () => {
    setBusy(true);
    try {
      after(await sdk.budgets.scenarios.loadAnnualBudget(scenario.id, etag, loadMethod || null));
      toast('budgets.budget.loaded', 'success');
      setLoading(false);
    } catch (error) {
      setLoading(false);
      problem(error, setErrors, () => setStale(true));
    } finally {
      setBusy(false);
    }
  };

  const annual = scenario.annual_budget;
  const difference = annual ? Number(totals.total) - Number(annual.total) : null;
  const methodLabel = (id: string) =>
    id ? (options.methods.find((m) => m.value === id)?.label ?? '') : t('budgets.budget.equal');

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <span className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <span className="text-base font-semibold text-fg">{scenario.name}</span>
          {scenario.is_main && <Badge tone="primary">{t('budgets.scenarios.main')}</Badge>}
          {scenario.fiscal_year_label}
          {scenario.based_on &&
            ` · ${t('budgets.budget.copied_from', { code: scenario.based_on.code, ratio: scenario.ratio.replace(/\.00$/, '') })}`}
        </span>
        <span className="flex flex-wrap gap-2">
          {editable && dirty && (
            <Button variant="ghost" onClick={() => (setLines(initial), setErrors({}))}>
              {t('budgets.discard')}
            </Button>
          )}
          {editable && annual?.status === 'approved' && (
            <Button variant="secondary" disabled={busy} onClick={() => setLoading(true)}>
              {t('budgets.budget.load')}
            </Button>
          )}
          {editable && (
            <Button disabled={busy || !dirty} onClick={() => void save()}>
              {t('budgets.save')}
            </Button>
          )}
        </span>
      </div>

      <div className="mb-4 flex flex-col gap-3">
        {stale && (
          <Banner
            tone="warning"
            action={
              <Button
                variant="secondary"
                onClick={() =>
                  void queryClient.invalidateQueries({ queryKey: ['budget-scenario', scenario.id] })
                }
              >
                {t('budgets.reload')}
              </Button>
            }
          >
            {t('budgets.stale')}
          </Banner>
        )}
        {scenario.archived_at && <Banner tone="info">{t('budgets.budget.archived')}</Banner>}
        {!can('finance.budget_scenarios.update') && (
          <Banner tone="info">{t('budgets.read_only')}</Banner>
        )}
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <KpiTile label={t('budgets.budget.total')} value={<Amount value={totals.total} />} />
        <KpiTile
          label={t('budgets.budget.annual_budget')}
          value={annual ? <Amount value={annual.total} /> : '—'}
          hint={annual ? t(`budgets.status.${annual.status}`) : t('budgets.budget.no_annual')}
        />
        <KpiTile
          label={t('budgets.budget.difference')}
          value={
            difference === null ? (
              '—'
            ) : (
              <span className={difference === 0 ? 'text-success' : 'text-warning'}>
                {difference > 0 ? '+' : difference < 0 ? '−' : ''}
                {formatAmount(Math.abs(difference).toFixed(2))}
              </span>
            )
          }
          hint={t('budgets.budget.difference_hint')}
        />
      </div>

      <Card
        title={t('budgets.budget.lines')}
        description={t('budgets.budget.lines_hint')}
        actions={
          editable && (
            <Button variant="secondary" onClick={() => setLines([...lines, newScenarioLine()])}>
              <Plus aria-hidden className="size-4" />
              {t('budgets.proposals.add_line')}
            </Button>
          )
        }
      >
        {errors.lines && <Banner tone="error">{errors.lines}</Banner>}
        {lines.length === 0 ? (
          <p className="m-0 text-sm text-muted">{t('budgets.budget.no_lines')}</p>
        ) : (
          <div className="flex flex-col gap-3">
            {lines.map((l, i) => (
              <div
                key={l.key}
                className="relative grid items-start gap-3 rounded-md border border-line p-3 pe-12 md:grid-cols-3"
              >
                <Picker
                  label={`${t('budgets.col.head')} ${i + 1}`}
                  value={l.budget_head_id}
                  onChange={(budget_head_id) => setLine(l.key, { budget_head_id })}
                  options={options.heads}
                  error={lineError(l.key, 'budget_head_id')}
                  disabled={!editable}
                />
                <Picker
                  label={t('budgets.col.department')}
                  value={l.department_id}
                  onChange={(department_id) => setLine(l.key, { department_id })}
                  options={options.departments}
                  none={t('budgets.budget.any_department')}
                  error={lineError(l.key, 'department_id')}
                  disabled={!editable}
                />
                <Picker
                  label={t('budgets.col.cost_centre')}
                  value={l.cost_centre_id}
                  onChange={(cost_centre_id) => setLine(l.key, { cost_centre_id })}
                  options={options.centres}
                  none={t('budgets.proposals.no_cost_centre')}
                  error={lineError(l.key, 'cost_centre_id')}
                  disabled={!editable}
                />
                <Picker
                  label={t('budgets.budget.method')}
                  value={l.distribution_method_id}
                  onChange={(distribution_method_id) => setLine(l.key, { distribution_method_id })}
                  options={options.methods}
                  none={t('budgets.budget.equal')}
                  error={lineError(l.key, 'distribution_method_id')}
                  disabled={!editable}
                />
                <Input
                  label={t('budgets.budget.yearly_amount')}
                  inputMode="decimal"
                  value={l.amount}
                  onChange={(e) => setLine(l.key, { amount: e.target.value })}
                  error={lineError(l.key, 'amount')}
                  disabled={!editable}
                />
                {editable && (
                  <div className="absolute end-2 top-2">
                    <IconButton
                      label={t('budgets.proposals.remove_line')}
                      onClick={() => setLines(lines.filter((x) => x.key !== l.key))}
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </IconButton>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="mt-4">
        <Card title={t('budgets.budget.by_month')} description={t('budgets.budget.by_month_hint')}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-350 border-collapse text-sm tabular-nums">
              <thead>
                <tr className="border-b border-line text-start text-muted">
                  <th className="min-w-48 py-2 pe-3 text-start font-medium">
                    {t('budgets.col.head')}
                  </th>
                  <th className="min-w-36 py-2 pe-3 text-start font-medium">
                    {t('budgets.budget.method')}
                  </th>
                  {FISCAL_MONTHS.map((m) => (
                    <th key={m} className="py-2 ps-2 text-end font-medium">
                      {t(`budgets.month.${m}`)}
                    </th>
                  ))}
                  <th className="py-2 ps-3 text-end font-medium">{t('budgets.col.total')}</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={l.key} className="border-b border-line">
                    <td className="py-2 pe-3">
                      {options.heads.find((h) => h.value === l.budget_head_id)?.label ?? '—'}
                      {l.department_id && (
                        <span className="block text-xs text-muted">
                          {options.departments.find((d) => d.value === l.department_id)?.label}
                        </span>
                      )}
                    </td>
                    <td className="py-2 pe-3 text-muted">
                      {methodLabel(l.distribution_method_id)}
                    </td>
                    {months[i]!.map((v, m) => (
                      <td key={m} className="py-2 ps-2 text-end whitespace-nowrap">
                        {formatAmount(v)}
                      </td>
                    ))}
                    <td className="py-2 ps-3 text-end font-medium whitespace-nowrap">
                      {formatAmount(totalsOf([months[i]!]).total)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td className="pt-2 pe-3 font-medium" colSpan={2}>
                    {t('budgets.col.total')}
                  </td>
                  {totals.months.map((v, m) => (
                    <td key={m} className="pt-2 ps-2 text-end font-medium whitespace-nowrap">
                      {formatAmount(v)}
                    </td>
                  ))}
                  <td className="pt-2 ps-3 text-end font-semibold whitespace-nowrap">
                    {formatAmount(totals.total)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      </div>

      <Dialog
        open={loading}
        onOpenChange={setLoading}
        title={t('budgets.budget.load_title', { year: scenario.fiscal_year_label })}
        description={t('budgets.budget.load_intro')}
        closeLabel={t('common.cancel')}
        footer={
          <Button disabled={busy} onClick={() => void load()}>
            {t('budgets.budget.load')}
          </Button>
        }
      >
        <Picker
          label={t('budgets.budget.method')}
          value={loadMethod}
          onChange={setLoadMethod}
          options={(methods.data?.data ?? []).map((m) => ({ value: m.id, label: codeName(m) }))}
          none={t('budgets.budget.equal')}
        />
      </Dialog>
    </>
  );
}
