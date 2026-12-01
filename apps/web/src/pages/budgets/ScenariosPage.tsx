import type { BudgetScenarioSummary } from '@erp/contracts';
import {
  Badge,
  Banner,
  Button,
  DataGrid,
  Dialog,
  EmptyState,
  FilterChip,
  IconButton,
  Input,
  Menu,
  PageHeader,
  Select,
  Skeleton,
  StatusChip,
  Textarea,
  type ColumnDef,
} from '@erp/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Ellipsis, Layers, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCan } from '../../access';
import { errorMessage, sdk } from '../../auth';
import { useTranslatedToast } from '../../toasts';
import { useGridLabels } from '../parties/PartiesPage';
import { fiscalYearOf, fiscalYearOptions, type Errors } from './form';
import { Amount, BudgetCrumbs, BudgetNav, useProblem } from './shared';

// Budget scenarios: versions of a fiscal year's budget (main, lean, optimistic …). The first of a
// year is its main one; another can be made main. A scenario can be copied into another year with
// a percentage ("next year = this year + 10%"). Opening one shows its budget.

const ALL = 'all';
const etagOf = (s: { version: number }) => `W/"${s.version}"`;

type Editing = {
  /** null: a new scenario. */
  scenario: BudgetScenarioSummary | null;
  /** Set when copying from this scenario. */
  copyOf: BudgetScenarioSummary | null;
  code: string;
  name: string;
  fiscal_year: string;
  ratio: string;
  notes: string;
};

export function ScenariosPage() {
  const { t } = useTranslation();
  const can = useCan();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useTranslatedToast();
  const problem = useProblem();
  const labels = useGridLabels();
  const years = useMemo(() => fiscalYearOptions(new Date()), []);
  const [year, setYear] = useState(ALL);
  const [archived, setArchived] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const scenarios = useQuery({
    queryKey: ['budget-scenarios', year, archived],
    queryFn: () =>
      sdk.budgets.scenarios.list({
        fiscal_year: year === ALL ? undefined : Number(year),
        archived: archived ? 'true' : undefined,
      }),
  });
  const rows = scenarios.data?.data ?? [];
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['budget-scenarios'] });
  const open = (s: BudgetScenarioSummary) =>
    void navigate({ to: '/budgets/budget', search: { scenario: s.id } });

  const start = (scenario: BudgetScenarioSummary | null, copyOf: BudgetScenarioSummary | null) => {
    setErrors({});
    setEditing({
      scenario,
      copyOf,
      code: scenario?.code ?? '',
      name:
        scenario?.name ?? (copyOf ? `${copyOf.name} (${t('budgets.scenarios.copy_suffix')})` : ''),
      fiscal_year: String(
        scenario?.fiscal_year ?? (copyOf ? copyOf.fiscal_year + 1 : fiscalYearOf(new Date())),
      ),
      ratio: '100',
      notes: '',
    });
  };

  const act = async (run: () => Promise<unknown>, done: string) => {
    try {
      await run();
      toast(done, 'success');
      await refresh();
    } catch (error) {
      problem(error, undefined, () => {
        toast('budgets.stale', 'error');
        void refresh();
      });
    }
  };

  const save = async () => {
    if (!editing) return;
    const found: Errors = {};
    if (!editing.code.trim()) found.code = t('budgets.error.code');
    if (!editing.name.trim()) found.name = t('budgets.error.name');
    if (editing.copyOf && !(Number(editing.ratio) > 0))
      found.ratio = t('budgets.scenarios.bad_ratio');
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const body = {
        code: editing.code,
        name: editing.name,
        fiscal_year: Number(editing.fiscal_year),
        notes: editing.notes || null,
      };
      if (editing.copyOf) {
        const copy = await sdk.budgets.scenarios.copy(editing.copyOf.id, {
          code: editing.code,
          name: editing.name,
          fiscal_year: Number(editing.fiscal_year),
          ratio: editing.ratio.trim(),
        });
        toast('budgets.scenarios.copied', 'success');
        setEditing(null);
        await refresh();
        open(copy.body);
        return;
      }
      if (editing.scenario) {
        await sdk.budgets.scenarios.update(editing.scenario.id, body, etagOf(editing.scenario));
        toast('budgets.saved', 'success');
      } else {
        const created = await sdk.budgets.scenarios.create(body);
        toast('budgets.created', 'success');
        setEditing(null);
        await refresh();
        open(created.body);
        return;
      }
      setEditing(null);
      await refresh();
    } catch (error) {
      problem(error, setErrors, () => {
        toast('budgets.stale', 'error');
        setEditing(null);
        void refresh();
      });
    } finally {
      setBusy(false);
    }
  };

  const mayCreate = can('finance.budget_scenarios.create');
  const mayUpdate = can('finance.budget_scenarios.update');
  const mayArchive = can('finance.budget_scenarios.delete');

  const columns = useMemo<ColumnDef<BudgetScenarioSummary, unknown>[]>(
    () => [
      { id: 'code', header: t('budgets.col.code'), accessorFn: (s) => s.code },
      {
        id: 'name',
        header: t('budgets.col.name'),
        accessorFn: (s) => s.name,
        cell: ({ row }) => (
          <span className="flex items-center gap-2">
            {row.original.name}
            {row.original.is_main && <Badge tone="primary">{t('budgets.scenarios.main')}</Badge>}
          </span>
        ),
      },
      { id: 'year', header: t('budgets.col.year'), accessorFn: (s) => s.fiscal_year_label },
      {
        id: 'based_on',
        header: t('budgets.scenarios.based_on'),
        accessorFn: (s) =>
          s.based_on ? `${s.based_on.code} × ${s.ratio.replace(/\.00$/, '')}%` : '',
      },
      { id: 'lines', header: t('budgets.col.lines'), accessorFn: (s) => s.lines },
      {
        id: 'total',
        header: t('budgets.col.total'),
        accessorFn: (s) => Number(s.total),
        cell: ({ row }) => <Amount value={row.original.total} />,
      },
      {
        id: 'status',
        header: t('budgets.col.status'),
        accessorFn: (s) => (s.archived_at ? 'archived' : 'active'),
        cell: ({ row }) => {
          const s = row.original.archived_at ? 'archived' : 'active';
          return <StatusChip status={s} label={t(`budgets.status.${s}`)} />;
        },
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        cell: ({ row }) => {
          const s = row.original;
          const items = [
            { key: 'open', label: t('budgets.scenarios.open_budget'), onSelect: () => open(s) },
            ...(mayUpdate && !s.archived_at
              ? [
                  {
                    key: 'edit',
                    label: t('budgets.scenarios.edit'),
                    onSelect: () => start(s, null),
                  },
                ]
              : []),
            ...(mayCreate
              ? [
                  {
                    key: 'copy',
                    label: t('budgets.scenarios.copy'),
                    onSelect: () => start(null, s),
                  },
                ]
              : []),
            ...(mayUpdate && !s.archived_at && !s.is_main
              ? [
                  {
                    key: 'main',
                    label: t('budgets.scenarios.make_main'),
                    onSelect: () =>
                      void act(
                        () => sdk.budgets.scenarios.makeMain(s.id, etagOf(s)),
                        'budgets.scenarios.made_main',
                      ),
                  },
                ]
              : []),
            ...(mayArchive && !s.is_main
              ? [
                  s.archived_at
                    ? {
                        key: 'restore',
                        label: t('budgets.restore'),
                        onSelect: () =>
                          void act(
                            () => sdk.budgets.scenarios.restore(s.id, etagOf(s)),
                            'budgets.restored',
                          ),
                      }
                    : {
                        key: 'archive',
                        label: t('budgets.archive'),
                        danger: true,
                        onSelect: () =>
                          void act(
                            () => sdk.budgets.scenarios.archive(s.id, etagOf(s)),
                            'budgets.archived',
                          ),
                      },
                ]
              : []),
          ];
          return (
            <span onClick={(e) => e.stopPropagation()}>
              <Menu
                align="end"
                trigger={
                  <IconButton label={t('budgets.scenarios.actions', { code: s.code })}>
                    <Ellipsis aria-hidden className="size-4" />
                  </IconButton>
                }
                items={items}
              />
            </span>
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, mayCreate, mayUpdate, mayArchive],
  );

  const yearOptions =
    editing && !years.some((y) => y.value === editing.fiscal_year)
      ? [...years, { value: editing.fiscal_year, label: editing.fiscal_year }]
      : years;

  return (
    <>
      <PageHeader
        breadcrumbs={<BudgetCrumbs page={t('budgets.nav.scenarios')} />}
        title={t('nav.budgets')}
        description={t('budgets.description')}
        actions={
          mayCreate && (
            <Button onClick={() => start(null, null)}>
              <Plus aria-hidden className="size-4" />
              {t('budgets.scenarios.new')}
            </Button>
          )
        }
      />
      <BudgetNav />
      <p className="m-0 mb-3 text-sm text-muted">{t('budgets.scenarios.intro')}</p>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="w-48">
          <Select
            label={t('budgets.col.year')}
            value={year}
            onValueChange={setYear}
            options={[{ value: ALL, label: t('budgets.all_years') }, ...years]}
          />
        </div>
        <div className="pb-0.5">
          <FilterChip
            label={t('budgets.filter_archived')}
            active={archived}
            onClick={() => setArchived(!archived)}
          />
        </div>
      </div>

      {scenarios.error ? (
        <Banner tone="error">{errorMessage(scenarios.error, t)}</Banner>
      ) : !scenarios.data ? (
        <Skeleton label={t('common.loading')} lines={4} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<Layers aria-hidden className="size-5" />}
          title={
            year !== ALL || archived ? t('budgets.empty_filtered') : t('budgets.scenarios.empty')
          }
          description={t('budgets.scenarios.empty_hint')}
          action={
            mayCreate && (
              <Button onClick={() => start(null, null)}>{t('budgets.scenarios.new')}</Button>
            )
          }
        />
      ) : (
        <DataGrid
          data={rows}
          columns={columns}
          getRowId={(s) => s.id}
          onRowClick={open}
          labels={labels}
          viewsKey="web.budgets.scenarios"
        />
      )}

      <Dialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        title={
          editing?.copyOf
            ? t('budgets.scenarios.copy_title', { code: editing.copyOf.code })
            : editing?.scenario
              ? editing.scenario.code
              : t('budgets.scenarios.new')
        }
        description={
          editing?.copyOf ? t('budgets.scenarios.copy_intro') : t('budgets.scenarios.form_intro')
        }
        closeLabel={t('common.cancel')}
        footer={
          <Button disabled={busy} onClick={() => void save()}>
            {editing?.scenario
              ? t('budgets.save')
              : editing?.copyOf
                ? t('budgets.scenarios.copy')
                : t('budgets.create')}
          </Button>
        }
      >
        {editing && (
          <div className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
              <Input
                label={t('budgets.col.code')}
                value={editing.code}
                maxLength={20}
                onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })}
                error={errors.code}
              />
              <Input
                label={t('budgets.col.name')}
                value={editing.name}
                maxLength={120}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                error={errors.name}
              />
            </div>
            <Select
              label={t('budgets.col.year')}
              value={editing.fiscal_year}
              onValueChange={(fiscal_year) => setEditing({ ...editing, fiscal_year })}
              options={yearOptions}
            />
            {errors.fiscal_year && (
              <p className="m-0 -mt-2 text-sm text-danger">{errors.fiscal_year}</p>
            )}
            {editing.copyOf ? (
              <Input
                label={t('budgets.scenarios.ratio')}
                hint={t('budgets.scenarios.ratio_hint')}
                inputMode="decimal"
                adornment="%"
                value={editing.ratio}
                onChange={(e) => setEditing({ ...editing, ratio: e.target.value })}
                error={errors.ratio}
              />
            ) : (
              <Textarea
                label={t('budgets.proposals.notes')}
                value={editing.notes}
                rows={2}
                maxLength={2000}
                onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
              />
            )}
          </div>
        )}
      </Dialog>
    </>
  );
}
