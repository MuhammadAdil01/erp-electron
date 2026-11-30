import { PROPOSAL_STATUSES, type BudgetProposalSummary, type ProposalStatus } from '@erp/contracts';
import {
  Banner,
  Button,
  DataGrid,
  EmptyState,
  FilterChip,
  PageHeader,
  Select,
  Skeleton,
  type ColumnDef,
} from '@erp/ui';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { FileSpreadsheet, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCan } from '../../access';
import { errorMessage, sdk } from '../../auth';
import { useGridLabels } from '../parties/PartiesPage';
import { fiscalYearOptions } from './form';
import { Amount, BudgetCrumbs, BudgetNav, BudgetStatus } from './shared';

// Department budget proposals (finance.budgets): each department's request for a fiscal year,
// prepared by the department, submitted by its head and approved or returned by finance.

const ALL = 'all';

export function ProposalsPage() {
  const { t } = useTranslation();
  const can = useCan();
  const navigate = useNavigate();
  const labels = useGridLabels();
  const years = useMemo(() => fiscalYearOptions(new Date()), []);
  const [year, setYear] = useState(ALL);
  const [status, setStatus] = useState<ProposalStatus | undefined>();

  const proposals = useQuery({
    queryKey: ['budget-proposals', year, status],
    queryFn: () =>
      sdk.budgets.proposals.list({
        fiscal_year: year === ALL ? undefined : Number(year),
        status,
      }),
  });
  const rows = proposals.data?.data ?? [];

  const columns = useMemo<ColumnDef<BudgetProposalSummary, unknown>[]>(
    () => [
      {
        id: 'department',
        header: t('budgets.col.department'),
        accessorFn: (p) => `${p.department.code} · ${p.department.name}`,
      },
      { id: 'title', header: t('budgets.col.title'), accessorFn: (p) => p.title },
      { id: 'year', header: t('budgets.col.year'), accessorFn: (p) => p.fiscal_year_label },
      {
        id: 'status',
        header: t('budgets.col.status'),
        accessorFn: (p) => p.status,
        cell: ({ row }) => <BudgetStatus status={row.original.status} />,
      },
      { id: 'lines', header: t('budgets.col.lines'), accessorFn: (p) => p.lines },
      {
        id: 'total',
        header: t('budgets.col.total'),
        accessorFn: (p) => Number(p.total),
        cell: ({ row }) => <Amount value={row.original.total} />,
      },
      {
        id: 'submitted',
        header: t('budgets.col.submitted'),
        accessorFn: (p) => (p.submitted_at ? new Date(p.submitted_at).toLocaleDateString() : ''),
      },
    ],
    [t],
  );

  const create = () => void navigate({ to: '/budgets/proposals/new' });

  return (
    <>
      <PageHeader
        breadcrumbs={<BudgetCrumbs page={t('budgets.nav.proposals')} />}
        title={t('nav.budgets')}
        description={t('budgets.description')}
        actions={
          can('finance.budget_proposals.create') && (
            <Button onClick={create}>
              <Plus aria-hidden className="size-4" />
              {t('budgets.proposals.new')}
            </Button>
          )
        }
      />
      <BudgetNav />
      <p className="m-0 mb-3 text-sm text-muted">{t('budgets.proposals.intro')}</p>
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="w-48">
          <Select
            label={t('budgets.col.year')}
            value={year}
            onValueChange={setYear}
            options={[{ value: ALL, label: t('budgets.all_years') }, ...years]}
          />
        </div>
        <div className="flex flex-wrap gap-2 pb-0.5">
          {PROPOSAL_STATUSES.map((s) => (
            <FilterChip
              key={s}
              label={t(`budgets.status.${s}`)}
              active={status === s}
              onClick={() => setStatus(status === s ? undefined : s)}
            />
          ))}
        </div>
      </div>

      {proposals.error ? (
        <Banner tone="error">{errorMessage(proposals.error, t)}</Banner>
      ) : !proposals.data ? (
        <Skeleton label={t('common.loading')} lines={5} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<FileSpreadsheet aria-hidden className="size-5" />}
          title={
            year !== ALL || status ? t('budgets.empty_filtered') : t('budgets.proposals.empty')
          }
          description={t('budgets.proposals.empty_hint')}
          action={
            can('finance.budget_proposals.create') && (
              <Button onClick={create}>{t('budgets.proposals.new')}</Button>
            )
          }
        />
      ) : (
        <DataGrid
          data={rows}
          columns={columns}
          getRowId={(p) => p.id}
          onRowClick={(p) => void navigate({ to: '/budgets/proposals/$id', params: { id: p.id } })}
          labels={labels}
          viewsKey="web.budgets.proposals"
        />
      )}
    </>
  );
}
