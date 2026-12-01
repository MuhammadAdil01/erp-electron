import {
  BUDGET_HEAD_KINDS,
  FISCAL_MONTHS,
  sumDecimals,
  type BudgetHead,
  type BudgetHeadKind,
  type CostCentre,
  type Department,
  type DistributionMethod,
} from '@erp/contracts';
import {
  Banner,
  Button,
  DataGrid,
  Dialog,
  EmptyState,
  FilterBar,
  FilterChip,
  Input,
  PageHeader,
  Select,
  Skeleton,
  StatusChip,
  Textarea,
  type ColumnDef,
} from '@erp/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, CalendarRange, FolderTree, Plus, Wallet } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useCan } from '../../access';
import { sdk } from '../../auth';
import { useTranslatedToast } from '../../toasts';
import { useDebounced, useGridLabels } from '../parties/PartiesPage';
import type { Errors } from './form';
import { PERCENT, ratiosError } from './scenario-form';
import { BudgetCrumbs, BudgetNav, codeName, Picker, useProblem } from './shared';

// Budget setup masters: departments with their head, cost centres and budget heads. One list
// page each (search, archived filter, grid) and a dialog to add or edit, saved with If-Match.

type Row = { id: string; code: string; name: string; archived_at: string | null; version: number };
type Saved<R> = Promise<{ body: R; etag: string }>;

type MasterConfig<R extends Row, F> = {
  /** Query key and translation prefix: budgets.<key>.* */
  key: 'departments' | 'cost_centres' | 'heads' | 'methods';
  icon: ReactNode;
  permissions: { create: string; update: string; archive: string };
  list: (params: { q: string; archived: boolean }) => Promise<{ data: R[] }>;
  columns: ColumnDef<R, unknown>[];
  empty: () => F;
  formOf: (record: R) => F;
  validate: (form: F) => Errors;
  save: (id: string | null, form: F, etag: string) => Saved<R>;
  archive: (id: string, etag: string, archived: boolean) => Saved<R>;
  Fields: (props: { form: F; set: (patch: Partial<F>) => void; errors: Errors }) => ReactNode;
};

/** Rows carry their version; the ETag of a row read from a list is built from it. */
const etagOf = (r: Row) => `W/"${r.version}"`;
const upper = (v: string) => v.toUpperCase();

function MasterPage<R extends Row, F extends { code: string; name: string }>({
  config,
}: {
  config: MasterConfig<R, F>;
}) {
  const { t } = useTranslation();
  const can = useCan();
  const queryClient = useQueryClient();
  const toast = useTranslatedToast();
  const problem = useProblem();
  const labels = useGridLabels();
  const [search, setSearch] = useState('');
  const q = useDebounced(search, 300);
  const [archived, setArchived] = useState(false);
  const [editing, setEditing] = useState<{ record: R | null; form: F } | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const k = (key: string) => t(`budgets.${config.key}.${key}`);

  const rows = useQuery({
    queryKey: ['budget-setup', config.key, q, archived],
    queryFn: () => config.list({ q, archived }),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['budget-setup'] });

  const columns = useMemo<ColumnDef<R, unknown>[]>(
    () => [
      { id: 'code', header: t('budgets.col.code'), accessorFn: (r) => r.code },
      { id: 'name', header: t('budgets.col.name'), accessorFn: (r) => r.name },
      ...config.columns,
      {
        id: 'status',
        header: t('budgets.col.status'),
        accessorFn: (r) => (r.archived_at ? 'archived' : 'active'),
        cell: ({ row }) => {
          const s = row.original.archived_at ? 'archived' : 'active';
          return <StatusChip status={s} label={t(`budgets.status.${s}`)} />;
        },
      },
    ],
    [config.columns, t],
  );

  const open = (record: R | null) => {
    setErrors({});
    setEditing({ record, form: record ? config.formOf(record) : config.empty() });
  };

  const save = async () => {
    if (!editing) return;
    const found = Object.fromEntries(
      Object.entries(config.validate(editing.form)).map(([f, key]) => [f, t(key)]),
    );
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const r = editing.record;
      await config.save(r?.id ?? null, editing.form, r ? etagOf(r) : '');
      toast(r ? 'budgets.saved' : 'budgets.created', 'success');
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

  const archive = async (record: R, on: boolean) => {
    try {
      await config.archive(record.id, etagOf(record), on);
      toast(on ? 'budgets.archived' : 'budgets.restored', 'success');
      setEditing(null);
      await refresh();
    } catch (error) {
      problem(error);
    }
  };

  const list = rows.data?.data ?? [];
  const mayCreate = can(config.permissions.create);
  const mayUpdate = can(config.permissions.update);
  const mayArchive = can(config.permissions.archive);
  const record = editing?.record ?? null;
  const set = (patch: Partial<F>) =>
    setEditing((e) => (e ? { ...e, form: { ...e.form, ...patch } } : e));

  return (
    <>
      <PageHeader
        breadcrumbs={<BudgetCrumbs page={k('title')} />}
        title={t('nav.budgets')}
        description={t('budgets.description')}
        actions={
          mayCreate && (
            <Button onClick={() => open(null)}>
              <Plus aria-hidden className="size-4" />
              {k('new')}
            </Button>
          )
        }
      />
      <BudgetNav />
      <p className="m-0 mb-3 text-sm text-muted">{k('intro')}</p>
      <FilterBar search={search} onSearch={setSearch} searchLabel={t('budgets.search')}>
        <FilterChip
          label={t('budgets.filter_archived')}
          active={archived}
          onClick={() => setArchived(!archived)}
        />
      </FilterBar>

      {rows.error ? (
        <Banner tone="error">{t('common.error')}</Banner>
      ) : !rows.data ? (
        <Skeleton label={t('common.loading')} lines={5} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={config.icon}
          title={q || archived ? t('budgets.empty_filtered') : k('empty')}
          action={
            !q && !archived && mayCreate && <Button onClick={() => open(null)}>{k('new')}</Button>
          }
        />
      ) : (
        <DataGrid
          data={list}
          columns={columns}
          getRowId={(r) => r.id}
          onRowClick={(r) => open(r)}
          labels={labels}
          viewsKey={`web.budgets.${config.key}`}
        />
      )}

      <Dialog
        open={editing !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        title={record ? codeName(record) : k('new')}
        closeLabel={t('common.cancel')}
        footer={
          <>
            {record && mayArchive && (
              <Button
                variant={record.archived_at ? 'secondary' : 'danger'}
                disabled={busy}
                onClick={() => void archive(record, !record.archived_at)}
              >
                {record.archived_at ? t('budgets.restore') : t('budgets.archive')}
              </Button>
            )}
            {(record ? mayUpdate && !record.archived_at : mayCreate) && (
              <Button disabled={busy} onClick={() => void save()}>
                {record ? t('budgets.save') : t('budgets.create')}
              </Button>
            )}
          </>
        }
      >
        {editing && (
          <div className="flex flex-col gap-4">
            {record?.archived_at && <Banner tone="info">{t('budgets.archived_banner')}</Banner>}
            <config.Fields form={editing.form} set={set} errors={errors} />
          </div>
        )}
      </Dialog>
    </>
  );
}

function CodeAndName<F extends { code: string; name: string }>({
  form,
  set,
  errors,
}: {
  form: F;
  set: (patch: Partial<F>) => void;
  errors: Errors;
}) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
      <Input
        label={t('budgets.col.code')}
        value={form.code}
        maxLength={30}
        onChange={(e) => set({ code: upper(e.target.value) } as Partial<F>)}
        error={errors.code}
      />
      <Input
        label={t('budgets.col.name')}
        value={form.name}
        maxLength={120}
        onChange={(e) => set({ name: e.target.value } as Partial<F>)}
        error={errors.name}
      />
    </div>
  );
}

function required<F extends { code: string; name: string }>(form: F): Errors {
  return {
    ...(form.code.trim() ? {} : { code: 'budgets.error.code' }),
    ...(form.name.trim() ? {} : { name: 'budgets.error.name' }),
  };
}

const nullable = (v: string) => v || null;

// ───────────────────────────── departments ─────────────────────────────

type DepartmentForm = { code: string; name: string; parent_id: string; head_membership_id: string };

function DepartmentFields(props: {
  form: DepartmentForm;
  set: (patch: Partial<DepartmentForm>) => void;
  errors: Errors;
}) {
  const { t } = useTranslation();
  const departments = useQuery({
    queryKey: ['budget-setup', 'departments', '', false],
    queryFn: () => sdk.org.departments.list(),
  });
  const members = useQuery({
    queryKey: ['budget-setup', 'members'],
    queryFn: () => sdk.org.members(),
    staleTime: 60_000,
  });
  const { form, set, errors } = props;
  return (
    <>
      <CodeAndName {...props} />
      <Picker
        label={t('budgets.departments.head')}
        value={form.head_membership_id}
        onChange={(head_membership_id) => set({ head_membership_id })}
        options={(members.data?.data ?? []).map((m) => ({ value: m.id, label: m.name }))}
        none={t('budgets.departments.no_head')}
        error={errors.head_membership_id}
      />
      <p className="m-0 -mt-2 text-sm text-muted">{t('budgets.departments.head_hint')}</p>
      <Picker
        label={t('budgets.departments.parent')}
        value={form.parent_id}
        onChange={(parent_id) => set({ parent_id })}
        options={(departments.data?.data ?? [])
          .filter((d) => d.code !== form.code)
          .map((d) => ({ value: d.id, label: codeName(d) }))}
        none={t('budgets.departments.no_parent')}
        error={errors.parent_id}
      />
    </>
  );
}

const DEPARTMENTS: MasterConfig<Department, DepartmentForm> = {
  key: 'departments',
  icon: <Building2 aria-hidden className="size-5" />,
  permissions: {
    create: 'core.departments.create',
    update: 'core.departments.update',
    archive: 'core.departments.delete',
  },
  list: (p) => sdk.org.departments.list(p),
  columns: [
    {
      id: 'head',
      header: 'budgets.departments.head',
      accessorFn: (d) => d.head?.name ?? '',
    },
    {
      id: 'parent',
      header: 'budgets.departments.parent',
      accessorFn: (d) => (d.parent ? codeName(d.parent) : ''),
    },
  ],
  empty: () => ({ code: '', name: '', parent_id: '', head_membership_id: '' }),
  formOf: (d) => ({
    code: d.code,
    name: d.name,
    parent_id: d.parent?.id ?? '',
    head_membership_id: d.head?.id ?? '',
  }),
  validate: required,
  save: (id, f, etag) => {
    const body = {
      code: f.code,
      name: f.name,
      parent_id: nullable(f.parent_id),
      head_membership_id: nullable(f.head_membership_id),
    };
    return id ? sdk.org.departments.update(id, body, etag) : sdk.org.departments.create(body);
  },
  archive: (id, etag, on) =>
    on ? sdk.org.departments.archive(id, etag) : sdk.org.departments.restore(id, etag),
  Fields: DepartmentFields,
};

// ───────────────────────────── cost centres ─────────────────────────────

type CostCentreForm = { code: string; name: string; department_id: string };

function CostCentreFields(props: {
  form: CostCentreForm;
  set: (patch: Partial<CostCentreForm>) => void;
  errors: Errors;
}) {
  const { t } = useTranslation();
  const departments = useQuery({
    queryKey: ['budget-setup', 'departments', '', false],
    queryFn: () => sdk.org.departments.list(),
  });
  const { form, set, errors } = props;
  return (
    <>
      <CodeAndName {...props} />
      <Picker
        label={t('budgets.cost_centres.department')}
        value={form.department_id}
        onChange={(department_id) => set({ department_id })}
        options={(departments.data?.data ?? []).map((d) => ({ value: d.id, label: codeName(d) }))}
        none={t('budgets.cost_centres.no_department')}
        error={errors.department_id}
      />
    </>
  );
}

const COST_CENTRES: MasterConfig<CostCentre, CostCentreForm> = {
  key: 'cost_centres',
  icon: <FolderTree aria-hidden className="size-5" />,
  permissions: {
    create: 'core.cost_centres.create',
    update: 'core.cost_centres.update',
    archive: 'core.cost_centres.delete',
  },
  list: (p) => sdk.org.costCentres.list(p),
  columns: [
    {
      id: 'department',
      header: 'budgets.cost_centres.department',
      accessorFn: (c) => (c.department ? codeName(c.department) : ''),
    },
  ],
  empty: () => ({ code: '', name: '', department_id: '' }),
  formOf: (c) => ({ code: c.code, name: c.name, department_id: c.department?.id ?? '' }),
  validate: required,
  save: (id, f, etag) => {
    const body = { code: f.code, name: f.name, department_id: nullable(f.department_id) };
    return id ? sdk.org.costCentres.update(id, body, etag) : sdk.org.costCentres.create(body);
  },
  archive: (id, etag, on) =>
    on ? sdk.org.costCentres.archive(id, etag) : sdk.org.costCentres.restore(id, etag),
  Fields: CostCentreFields,
};

// ───────────────────────────── budget heads ─────────────────────────────

type HeadForm = { code: string; name: string; kind: BudgetHeadKind; description: string };

function HeadFields(props: {
  form: HeadForm;
  set: (patch: Partial<HeadForm>) => void;
  errors: Errors;
}) {
  const { t } = useTranslation();
  const { form, set, errors } = props;
  return (
    <>
      <CodeAndName {...props} />
      <Select
        label={t('budgets.heads.kind')}
        value={form.kind}
        onValueChange={(kind) => set({ kind: kind as BudgetHeadKind })}
        options={BUDGET_HEAD_KINDS.map((k) => ({ value: k, label: t(`budgets.kind.${k}`) }))}
      />
      <Textarea
        label={t('budgets.heads.description')}
        value={form.description}
        maxLength={500}
        rows={3}
        onChange={(e) => set({ description: e.target.value })}
        error={errors.description}
      />
    </>
  );
}

const HEADS: MasterConfig<BudgetHead, HeadForm> = {
  key: 'heads',
  icon: <Wallet aria-hidden className="size-5" />,
  permissions: {
    create: 'finance.budget_heads.create',
    update: 'finance.budget_heads.update',
    archive: 'finance.budget_heads.delete',
  },
  list: (p) => sdk.budgets.heads.list(p),
  columns: [{ id: 'kind', header: 'budgets.heads.kind', accessorFn: (h) => h.kind }],
  empty: () => ({ code: '', name: '', kind: 'expense', description: '' }),
  formOf: (h) => ({ code: h.code, name: h.name, kind: h.kind, description: h.description ?? '' }),
  validate: required,
  save: (id, f, etag) => {
    const body = { code: f.code, name: f.name, kind: f.kind, description: f.description || null };
    return id ? sdk.budgets.heads.update(id, body, etag) : sdk.budgets.heads.create(body);
  },
  archive: (id, etag, on) =>
    on ? sdk.budgets.heads.archive(id, etag) : sdk.budgets.heads.restore(id, etag),
  Fields: HeadFields,
};

// ───────────────────────────── distribution methods ─────────────────────────────

type MethodForm = { code: string; name: string; description: string; ratios: string[] };

const EQUAL = [...Array<string>(11).fill('8.3333'), '8.3337'];

function MethodFields(props: {
  form: MethodForm;
  set: (patch: Partial<MethodForm>) => void;
  errors: Errors;
}) {
  const { t } = useTranslation();
  const { form, set, errors } = props;
  const valid = form.ratios.every((r) => PERCENT.test(r.trim()));
  const total = valid ? sumDecimals(form.ratios.map((r) => r.trim())) : null;
  return (
    <>
      <CodeAndName {...props} />
      <Input
        label={t('budgets.heads.description')}
        value={form.description}
        maxLength={500}
        onChange={(e) => set({ description: e.target.value })}
      />
      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-2 text-sm font-medium text-fg">{t('budgets.methods.ratios')}</legend>
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {FISCAL_MONTHS.map((m, i) => (
            <Input
              key={m}
              label={t(`budgets.month.${m}`)}
              inputMode="decimal"
              value={form.ratios[i] ?? ''}
              adornment="%"
              onChange={(e) =>
                set({ ratios: form.ratios.map((r, j) => (j === i ? e.target.value : r)) })
              }
            />
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 text-sm">
          <Button variant="secondary" size="sm" onClick={() => set({ ratios: [...EQUAL] })}>
            {t('budgets.methods.fill_equal')}
          </Button>
          <span className={total === '100.00' ? 'text-success' : 'text-danger'}>
            {t('budgets.methods.total', { total: total ?? '—' })}
          </span>
        </div>
        {errors.ratios && <p className="m-0 mt-2 text-sm text-danger">{errors.ratios}</p>}
      </fieldset>
    </>
  );
}

const METHODS: MasterConfig<DistributionMethod, MethodForm> = {
  key: 'methods',
  icon: <CalendarRange aria-hidden className="size-5" />,
  permissions: {
    create: 'finance.distribution_methods.create',
    update: 'finance.distribution_methods.update',
    archive: 'finance.distribution_methods.delete',
  },
  list: (p) => sdk.budgets.methods.list(p),
  columns: [
    {
      id: 'spread',
      header: 'budgets.methods.ratios',
      accessorFn: (m) => m.ratios.map((r) => r.replace(/\.?0+$/, '')).join(' · '),
    },
    { id: 'used_by', header: 'budgets.methods.used_by', accessorFn: (m) => m.used_by },
  ],
  empty: () => ({ code: '', name: '', description: '', ratios: [...EQUAL] }),
  formOf: (m) => ({
    code: m.code,
    name: m.name,
    description: m.description ?? '',
    ratios: m.ratios.map((r) => r.replace(/\.?0+$/, '') || '0'),
  }),
  validate: (f) => {
    const ratios = ratiosError(f.ratios);
    return { ...required(f), ...(ratios ? { ratios } : {}) };
  },
  save: (id, f, etag) => {
    const body = {
      code: f.code,
      name: f.name,
      description: f.description || null,
      ratios: f.ratios.map((r) => r.trim()),
    };
    return id ? sdk.budgets.methods.update(id, body, etag) : sdk.budgets.methods.create(body);
  },
  archive: (id, etag, on) =>
    on ? sdk.budgets.methods.archive(id, etag) : sdk.budgets.methods.restore(id, etag),
  Fields: MethodFields,
};

/** Column headers are translation keys in the configs above; translate them here. */
function useTranslated<R extends Row, F>(config: MasterConfig<R, F>): MasterConfig<R, F> {
  const { t } = useTranslation();
  return useMemo(
    () => ({
      ...config,
      columns: config.columns.map((c) => ({
        ...c,
        header: t(String(c.header)),
        ...(config.key === 'heads' && c.id === 'kind'
          ? {
              cell: ({ getValue }: { getValue: () => unknown }) =>
                t(`budgets.kind.${String(getValue())}`),
            }
          : {}),
      })),
    }),
    [config, t],
  );
}

export function DepartmentsPage() {
  return <MasterPage config={useTranslated(DEPARTMENTS)} />;
}

export function CostCentresPage() {
  return <MasterPage config={useTranslated(COST_CENTRES)} />;
}

export function BudgetHeadsPage() {
  return <MasterPage config={useTranslated(HEADS)} />;
}

export function DistributionMethodsPage() {
  return <MasterPage config={useTranslated(METHODS)} />;
}
