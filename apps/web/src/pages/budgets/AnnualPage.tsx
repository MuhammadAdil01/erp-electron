import type { AnnualBudget, AnnualBudgetSummary } from '@erp/contracts';
import { ApiError } from '@erp/sdk';
import {
  Banner,
  Button,
  Card,
  DataGrid,
  Dialog,
  EmptyState,
  Input,
  KpiTile,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
  type ColumnDef,
} from '@erp/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { CalendarCheck, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCan } from '../../access';
import { errorMessage, sdk } from '../../auth';
import { useTranslatedToast } from '../../toasts';
import { useGridLabels } from '../parties/PartiesPage';
import { fiscalYearOf, fiscalYearOptions, type Errors } from './form';
import { Fact } from './ProposalPage';
import { Amount, BudgetCrumbs, BudgetNav, BudgetStatus, codeName, useProblem } from './shared';

// Annual budget approval: one per fiscal year. It totals the departments' approved proposals by
// department and budget head; once submitted the year's proposals are locked, and approval
// freezes the figures.

export function AnnualBudgetsPage() {
  const { t } = useTranslation();
  const can = useCan();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useTranslatedToast();
  const problem = useProblem();
  const labels = useGridLabels();
  const years = useMemo(() => fiscalYearOptions(new Date()), []);
  const [creating, setCreating] = useState(false);
  const [year, setYear] = useState(String(fiscalYearOf(new Date())));
  const [title, setTitle] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const annual = useQuery({
    queryKey: ['annual-budgets'],
    queryFn: () => sdk.budgets.annual.list(),
  });
  const rows = annual.data?.data ?? [];

  const columns = useMemo<ColumnDef<AnnualBudgetSummary, unknown>[]>(
    () => [
      { id: 'year', header: t('budgets.col.year'), accessorFn: (a) => a.fiscal_year_label },
      { id: 'title', header: t('budgets.col.title'), accessorFn: (a) => a.title },
      {
        id: 'status',
        header: t('budgets.col.status'),
        accessorFn: (a) => a.status,
        cell: ({ row }) => <BudgetStatus status={row.original.status} />,
      },
      {
        id: 'total',
        header: t('budgets.col.total'),
        accessorFn: (a) => Number(a.total),
        cell: ({ row }) => <Amount value={row.original.total} />,
      },
      {
        id: 'approved',
        header: t('budgets.col.approved_at'),
        accessorFn: (a) => (a.approved_at ? new Date(a.approved_at).toLocaleDateString() : ''),
      },
    ],
    [t],
  );

  const create = async () => {
    if (!title.trim()) {
      setErrors({ title: t('budgets.error.title') });
      return;
    }
    setBusy(true);
    try {
      const result = await sdk.budgets.annual.create({
        fiscal_year: Number(year),
        title: title.trim(),
      });
      void queryClient.invalidateQueries({ queryKey: ['annual-budgets'] });
      toast('budgets.created', 'success');
      setCreating(false);
      void navigate({ to: '/budgets/annual/$id', params: { id: result.body.id } });
    } catch (error) {
      problem(error, setErrors);
    } finally {
      setBusy(false);
    }
  };

  const start = () => {
    setErrors({});
    setTitle('');
    setCreating(true);
  };

  return (
    <>
      <PageHeader
        breadcrumbs={<BudgetCrumbs page={t('budgets.nav.annual')} />}
        title={t('nav.budgets')}
        description={t('budgets.description')}
        actions={
          can('finance.annual_budgets.create') && (
            <Button onClick={start}>
              <Plus aria-hidden className="size-4" />
              {t('budgets.annual.new')}
            </Button>
          )
        }
      />
      <BudgetNav />
      <p className="m-0 mb-3 text-sm text-muted">{t('budgets.annual.intro')}</p>
      {annual.error ? (
        <Banner tone="error">{errorMessage(annual.error, t)}</Banner>
      ) : !annual.data ? (
        <Skeleton label={t('common.loading')} lines={4} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck aria-hidden className="size-5" />}
          title={t('budgets.annual.empty')}
          action={
            can('finance.annual_budgets.create') && (
              <Button onClick={start}>{t('budgets.annual.new')}</Button>
            )
          }
        />
      ) : (
        <DataGrid
          data={rows}
          columns={columns}
          getRowId={(a) => a.id}
          onRowClick={(a) => void navigate({ to: '/budgets/annual/$id', params: { id: a.id } })}
          labels={labels}
          viewsKey="web.budgets.annual"
        />
      )}

      <Dialog
        open={creating}
        onOpenChange={setCreating}
        title={t('budgets.annual.new')}
        description={t('budgets.annual.new_intro')}
        closeLabel={t('common.cancel')}
        footer={
          <Button disabled={busy} onClick={() => void create()}>
            {t('budgets.create')}
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          <Select
            label={t('budgets.col.year')}
            value={year}
            onValueChange={setYear}
            options={years}
          />
          {errors.fiscal_year && <p className="m-0 text-sm text-danger">{errors.fiscal_year}</p>}
          <Input
            label={t('budgets.col.title')}
            value={title}
            maxLength={200}
            placeholder={t('budgets.annual.title_example')}
            onChange={(e) => setTitle(e.target.value)}
            error={errors.title}
          />
        </div>
      </Dialog>
    </>
  );
}

type Step = 'submit' | 'approve' | 'return';

export function AnnualBudgetPage() {
  const { t } = useTranslation();
  const { id } = useParams({ from: '/budgets/annual/$id' });
  const can = useCan();
  const queryClient = useQueryClient();
  const toast = useTranslatedToast();
  const problem = useProblem();
  const [step, setStep] = useState<Step | null>(null);
  const [remark, setRemark] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const annual = useQuery({
    queryKey: ['annual-budget', id],
    queryFn: () => sdk.budgets.annual.get(id),
  });

  if (annual.error) {
    const missing = annual.error instanceof ApiError && annual.error.code === 'not_found';
    return (
      <Banner tone="error" action={<Link to="/budgets/annual">{t('budgets.back')}</Link>}>
        {missing ? t('budgets.not_found') : errorMessage(annual.error, t)}
      </Banner>
    );
  }
  if (!annual.data) return <Skeleton label={t('common.loading')} lines={8} />;
  const a: AnnualBudget = annual.data.body;
  const etag = annual.data.etag;

  const run = async () => {
    if (!step) return;
    setBusy(true);
    try {
      const result =
        step === 'submit'
          ? await sdk.budgets.annual.submit(a.id, etag)
          : step === 'approve'
            ? await sdk.budgets.annual.approve(a.id, etag, remark)
            : await sdk.budgets.annual.return(a.id, etag, remark);
      queryClient.setQueryData(['annual-budget', a.id], result);
      void queryClient.invalidateQueries({ queryKey: ['annual-budgets'] });
      void queryClient.invalidateQueries({ queryKey: ['budget-proposals'] });
      void queryClient.invalidateQueries({ queryKey: ['budget-proposal'] });
      toast(`budgets.annual.done_${step}`, 'success');
      setStep(null);
    } catch (error) {
      problem(error, setErrors, () => {
        toast('budgets.stale', 'error');
        setStep(null);
        void annual.refetch();
      });
    } finally {
      setBusy(false);
    }
  };

  const ask = (s: Step) => {
    setRemark('');
    setErrors({});
    setStep(s);
  };

  return (
    <>
      <PageHeader
        breadcrumbs={
          <BudgetCrumbs
            page={a.fiscal_year_label}
            parent={{ to: '/budgets/annual', label: t('budgets.nav.annual') }}
          />
        }
        title={a.title}
        status={
          <span className="flex items-center gap-2 text-sm text-muted">
            <BudgetStatus status={a.status} />
            {a.fiscal_year_label}
          </span>
        }
        actions={
          <>
            {a.status === 'draft' && can('finance.annual_budgets.submit') && (
              <Button disabled={busy} onClick={() => ask('submit')}>
                {t('budgets.annual.submit')}
              </Button>
            )}
            {a.status === 'submitted' && can('finance.annual_budgets.approve') && (
              <Button disabled={busy} onClick={() => ask('approve')}>
                {t('budgets.approve')}
              </Button>
            )}
            {a.status === 'submitted' && can('finance.annual_budgets.reject') && (
              <Button variant="secondary" disabled={busy} onClick={() => ask('return')}>
                {t('budgets.return')}
              </Button>
            )}
          </>
        }
      />
      <BudgetNav />

      <div className="mb-4 flex flex-col gap-3">
        {a.status === 'approved' && <Banner tone="success">{t('budgets.annual.frozen')}</Banner>}
        {a.status === 'submitted' && <Banner tone="info">{t('budgets.annual.waiting')}</Banner>}
        {a.status === 'draft' && a.remark && (
          <Banner tone="warning" title={t('budgets.annual.returned_title')}>
            {a.remark}
          </Banner>
        )}
        {a.status === 'draft' && a.not_included.some((p) => p.status === 'submitted') && (
          <Banner tone="warning">{t('budgets.annual.pending_proposals')}</Banner>
        )}
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <KpiTile label={t('budgets.col.total')} value={<Amount value={a.total} />} />
        <KpiTile label={t('budgets.annual.departments_in')} value={a.departments.length} />
        <KpiTile label={t('budgets.annual.not_included')} value={a.not_included.length} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t('budgets.annual.by_department')}>
          {a.departments.length === 0 ? (
            <p className="m-0 text-sm text-muted">{t('budgets.annual.none_approved')}</p>
          ) : (
            <Table
              rows={a.departments.map((d) => ({
                key: d.proposal_id,
                label: (
                  <Link
                    to="/budgets/proposals/$id"
                    params={{ id: d.proposal_id }}
                    className="text-link no-underline hover:underline"
                  >
                    {codeName(d.department)}
                  </Link>
                ),
                amount: d.total,
              }))}
              total={a.total}
            />
          )}
        </Card>
        <Card title={t('budgets.annual.by_head')}>
          {a.heads.length === 0 ? (
            <p className="m-0 text-sm text-muted">{t('budgets.annual.none_approved')}</p>
          ) : (
            <Table
              rows={a.heads.map((h) => ({
                key: h.budget_head.id,
                label: `${codeName(h.budget_head)} · ${t(`budgets.kind.${h.budget_head.kind}`)}`,
                amount: h.total,
              }))}
              total={a.total}
            />
          )}
        </Card>
      </div>

      {a.not_included.length > 0 && (
        <div className="mt-4">
          <Card
            title={t('budgets.annual.not_included')}
            description={t('budgets.annual.not_included_hint')}
          >
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {a.not_included.map((p) => (
                <li key={p.proposal_id} className="flex items-center justify-between gap-3 text-sm">
                  <Link
                    to="/budgets/proposals/$id"
                    params={{ id: p.proposal_id }}
                    className="text-link no-underline hover:underline"
                  >
                    {codeName(p.department)}
                  </Link>
                  <span className="flex items-center gap-3">
                    <BudgetStatus status={p.status} />
                    <Amount value={p.total} />
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      <div className="mt-4">
        <Card>
          <dl className="m-0 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
            <Fact label={t('budgets.annual.submitted_by')}>
              {a.submitted_by
                ? `${a.submitted_by.name} · ${new Date(a.submitted_at!).toLocaleString()}`
                : '—'}
            </Fact>
            <Fact label={t('budgets.annual.approved_by')}>
              {a.approved_by
                ? `${a.approved_by.name} · ${new Date(a.approved_at!).toLocaleString()}`
                : '—'}
            </Fact>
            <Fact label={t('budgets.proposals.notes')}>{a.notes ?? '—'}</Fact>
          </dl>
        </Card>
      </div>

      <Dialog
        open={step !== null}
        onOpenChange={(o) => !o && setStep(null)}
        title={step ? t(`budgets.annual.${step}_title`) : ''}
        description={step ? t(`budgets.annual.${step}_intro`) : undefined}
        closeLabel={t('common.cancel')}
        footer={
          <Button
            variant={step === 'return' ? 'danger' : 'primary'}
            disabled={busy || (step === 'return' && !remark.trim())}
            onClick={() => void run()}
          >
            {step === 'submit'
              ? t('budgets.annual.submit')
              : step === 'approve'
                ? t('budgets.approve')
                : t('budgets.return')}
          </Button>
        }
      >
        {step !== 'submit' && (
          <Textarea
            label={step === 'approve' ? t('budgets.remark_optional') : t('budgets.remark_required')}
            value={remark}
            rows={3}
            maxLength={1000}
            onChange={(e) => setRemark(e.target.value)}
            error={errors.remark}
          />
        )}
      </Dialog>
    </>
  );
}

function Table({
  rows,
  total,
}: {
  rows: { key: string; label: React.ReactNode; amount: string }[];
  total: string;
}) {
  const { t } = useTranslation();
  return (
    <table className="w-full border-collapse text-sm">
      <tbody>
        {rows.map((r) => (
          <tr key={r.key} className="border-b border-line">
            <td className="py-2 pe-3">{r.label}</td>
            <td className="py-2 text-end">
              <Amount value={r.amount} />
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td className="pt-2 pe-3 font-medium">{t('budgets.col.total')}</td>
          <td className="pt-2 text-end font-semibold">
            <Amount value={total} />
          </td>
        </tr>
      </tfoot>
    </table>
  );
}
