import type { BudgetProposal } from '@erp/contracts';
import { ApiError } from '@erp/sdk';
import {
  Banner,
  Button,
  Card,
  Dialog,
  IconButton,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
} from '@erp/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAccess, useCan } from '../../access';
import { errorMessage, sdk } from '../../auth';
import { useTranslatedToast } from '../../toasts';
import {
  emptyProposal,
  fiscalYearOptions,
  maySubmit,
  newLine,
  proposalFormOf,
  proposalInputOf,
  sentIndexOf,
  sumAmounts,
  validateProposal,
  type Errors,
  type LineForm,
  type ProposalForm,
} from './form';
import {
  Amount,
  BudgetCrumbs,
  BudgetNav,
  BudgetStatus,
  codeName,
  Picker,
  useProblem,
} from './shared';

// A department's budget proposal: its lines by budget head (and cost centre), the total, and
// the workflow — the department prepares it, its head submits it, finance approves it or
// returns it with the reason. Nothing changes while it waits, once it is approved, or while the
// year's annual budget is submitted or approved.

export function NewProposalPage() {
  return <ProposalEditor saved={null} etag="" />;
}

export function ProposalRecordPage() {
  const { t } = useTranslation();
  const { id } = useParams({ from: '/budgets/proposals/$id' });
  const proposal = useQuery({
    queryKey: ['budget-proposal', id],
    queryFn: () => sdk.budgets.proposals.get(id),
  });
  if (proposal.error) {
    const missing = proposal.error instanceof ApiError && proposal.error.code === 'not_found';
    return (
      <Banner tone="error" action={<Link to="/budgets">{t('budgets.back')}</Link>}>
        {missing ? t('budgets.not_found') : errorMessage(proposal.error, t)}
      </Banner>
    );
  }
  if (!proposal.data) return <Skeleton label={t('common.loading')} lines={8} />;
  return (
    <ProposalEditor
      key={`${id}:${proposal.data.etag}`}
      saved={proposal.data.body}
      etag={proposal.data.etag}
    />
  );
}

type Decision = 'approve' | 'return';

function ProposalEditor({ saved, etag }: { saved: BudgetProposal | null; etag: string }) {
  const { t } = useTranslation();
  const can = useCan();
  const access = useAccess();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useTranslatedToast();
  const problem = useProblem();
  const initial = useMemo(
    () => (saved ? proposalFormOf(saved) : emptyProposal(new Date())),
    [saved],
  );
  const [form, setForm] = useState<ProposalForm>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [stale, setStale] = useState(false);
  const [deciding, setDeciding] = useState<Decision | null>(null);
  const [remark, setRemark] = useState('');
  const [removing, setRemoving] = useState(false);

  const isNew = saved === null;
  const record = saved
    ? { created_by: saved.created_by?.id ?? null, department_id: saved.department.id }
    : undefined;
  const open = !saved || (['draft', 'returned'].includes(saved.status) && !saved.locked);
  const mayEdit = isNew
    ? can('finance.budget_proposals.create')
    : can('finance.budget_proposals.update', record);
  const editable = mayEdit && open && !stale;
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  const set = (patch: Partial<ProposalForm>) => setForm((f) => ({ ...f, ...patch }));
  const setLine = (key: string, patch: Partial<LineForm>) =>
    set({ lines: form.lines.map((l) => (l.key === key ? { ...l, ...patch } : l)) });

  const years = useMemo(() => fiscalYearOptions(new Date()), []);
  const departments = useQuery({
    queryKey: ['budget-setup', 'departments', '', false],
    queryFn: () => sdk.org.departments.list(),
    enabled: editable,
  });
  const heads = useQuery({
    queryKey: ['budget-setup', 'heads', '', false],
    queryFn: () => sdk.budgets.heads.list(),
    enabled: editable,
  });
  const centres = useQuery({
    queryKey: ['budget-setup', 'cost_centres', '', false],
    queryFn: () => sdk.org.costCentres.list(),
    enabled: editable && can('core.cost_centres.view'),
  });

  // Options: the active records, plus what the saved proposal already points at.
  const headOptions = useMemo(() => {
    const options = (heads.data?.data ?? []).map((h) => ({ value: h.id, label: codeName(h) }));
    for (const l of saved?.lines_detail ?? []) {
      if (!options.some((o) => o.value === l.budget_head.id)) {
        options.push({ value: l.budget_head.id, label: codeName(l.budget_head) });
      }
    }
    return options;
  }, [heads.data, saved]);
  const centreOptions = useMemo(() => {
    const options = (centres.data?.data ?? []).map((c) => ({ value: c.id, label: codeName(c) }));
    for (const l of saved?.lines_detail ?? []) {
      if (l.cost_centre && !options.some((o) => o.value === l.cost_centre!.id)) {
        options.push({ value: l.cost_centre.id, label: codeName(l.cost_centre) });
      }
    }
    return options;
  }, [centres.data, saved]);
  const departmentOptions = useMemo(() => {
    const options = (departments.data?.data ?? []).map((d) => ({
      value: d.id,
      label: codeName(d),
      hint: d.head?.name,
    }));
    if (saved && !options.some((o) => o.value === saved.department.id)) {
      options.push({
        value: saved.department.id,
        label: codeName(saved.department),
        hint: undefined,
      });
    }
    return options;
  }, [departments.data, saved]);

  const total = sumAmounts(form.lines.map((l) => l.amount));
  const lineError = (key: string, field: string) => {
    const index = sentIndexOf(form, key);
    return index === null ? undefined : errors[`lines.${index}.${field}`];
  };

  const after = (result: { body: BudgetProposal; etag: string }) => {
    queryClient.setQueryData(['budget-proposal', result.body.id], result);
    void queryClient.invalidateQueries({ queryKey: ['budget-proposals'] });
    void queryClient.invalidateQueries({ queryKey: ['annual-budget'] });
  };
  const fail = (error: unknown) => problem(error, setErrors, () => setStale(true));

  const save = async () => {
    const found = Object.fromEntries(
      Object.entries(validateProposal(form)).map(([f, key]) => [f, t(key)]),
    );
    setErrors(found);
    if (Object.keys(found).length) {
      toast('budgets.fix_errors', 'error');
      return;
    }
    setBusy(true);
    try {
      const input = proposalInputOf(form);
      const result = saved
        ? await sdk.budgets.proposals.update(saved.id, input, etag)
        : await sdk.budgets.proposals.create(input);
      after(result);
      toast(saved ? 'budgets.saved' : 'budgets.created', 'success');
      if (!saved) void navigate({ to: '/budgets/proposals/$id', params: { id: result.body.id } });
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const act = async (run: () => Promise<{ body: BudgetProposal; etag: string }>, done: string) => {
    setBusy(true);
    try {
      after(await run());
      toast(done, 'success');
      setDeciding(null);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!saved) return;
    setBusy(true);
    try {
      await sdk.budgets.proposals.remove(saved.id, etag);
      void queryClient.invalidateQueries({ queryKey: ['budget-proposals'] });
      toast('budgets.proposals.deleted', 'success');
      void navigate({ to: '/budgets' });
    } catch (error) {
      setRemoving(false);
      fail(error);
    } finally {
      setBusy(false);
    }
  };

  const status = saved?.status;
  const sendable =
    saved !== null &&
    open &&
    !dirty &&
    can('finance.budget_proposals.submit', record) &&
    maySubmit(access, saved);
  const decidable = status === 'submitted' && !saved?.locked;
  const returnable = (status === 'submitted' || status === 'approved') && !saved?.locked;
  const title = saved?.title ?? t('budgets.proposals.new');

  return (
    <>
      <PageHeader
        breadcrumbs={
          <BudgetCrumbs
            page={title}
            parent={{ to: '/budgets', label: t('budgets.nav.proposals') }}
          />
        }
        title={title}
        status={
          saved && (
            <span className="flex flex-wrap items-center gap-2 text-sm text-muted">
              <BudgetStatus status={saved.status} />
              {saved.fiscal_year_label} · {codeName(saved.department)}
            </span>
          )
        }
        actions={
          <>
            {editable && dirty && !isNew && (
              <Button variant="ghost" onClick={() => (setForm(initial), setErrors({}))}>
                {t('budgets.discard')}
              </Button>
            )}
            {editable && (
              <Button
                variant={sendable ? 'secondary' : 'primary'}
                disabled={busy || (!isNew && !dirty)}
                onClick={() => void save()}
              >
                {isNew ? t('budgets.create') : t('budgets.save')}
              </Button>
            )}
            {sendable && (
              <Button
                disabled={busy}
                onClick={() =>
                  void act(
                    () => sdk.budgets.proposals.submit(saved.id, etag),
                    'budgets.proposals.submitted',
                  )
                }
              >
                {t('budgets.proposals.submit')}
              </Button>
            )}
            {decidable && can('finance.budget_proposals.approve', record) && (
              <Button disabled={busy} onClick={() => (setRemark(''), setDeciding('approve'))}>
                {t('budgets.approve')}
              </Button>
            )}
            {returnable && can('finance.budget_proposals.reject', record) && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => (setRemark(''), setDeciding('return'))}
              >
                {t('budgets.return')}
              </Button>
            )}
            {saved && open && can('finance.budget_proposals.delete', record) && (
              <IconButton label={t('budgets.proposals.delete')} onClick={() => setRemoving(true)}>
                <Trash2 aria-hidden className="size-4" />
              </IconButton>
            )}
          </>
        }
      />
      <BudgetNav />

      <div className="mb-4 flex flex-col gap-3">
        {stale && (
          <Banner
            tone="warning"
            action={
              <Button
                variant="secondary"
                onClick={() =>
                  void queryClient.invalidateQueries({ queryKey: ['budget-proposal', saved?.id] })
                }
              >
                {t('budgets.reload')}
              </Button>
            }
          >
            {t('budgets.stale')}
          </Banner>
        )}
        {saved?.locked && <Banner tone="info">{t('budgets.proposals.locked')}</Banner>}
        {status === 'returned' && saved?.decision_remark && (
          <Banner tone="warning" title={t('budgets.proposals.returned_title')}>
            {saved.decision_remark}
          </Banner>
        )}
        {status === 'submitted' && !saved?.locked && (
          <Banner tone="info">{t('budgets.proposals.waiting')}</Banner>
        )}
        {saved &&
          open &&
          !dirty &&
          can('finance.budget_proposals.submit', record) &&
          !maySubmit(access, saved) && (
            <Banner tone="info">
              {saved.department_head
                ? t('budgets.proposals.head_submits', { name: saved.department_head.name })
                : t('budgets.proposals.no_head')}
            </Banner>
          )}
        {saved && !mayEdit && open && <Banner tone="info">{t('budgets.read_only')}</Banner>}
      </div>

      <div className="flex flex-col gap-4">
        <Card title={t('budgets.proposals.details')}>
          <div className="grid gap-4 md:grid-cols-2">
            <Select
              label={t('budgets.col.year')}
              value={form.fiscal_year}
              onValueChange={(fiscal_year) => set({ fiscal_year })}
              options={
                years.some((y) => y.value === form.fiscal_year)
                  ? years
                  : [
                      {
                        value: form.fiscal_year,
                        label: saved?.fiscal_year_label ?? form.fiscal_year,
                      },
                      ...years,
                    ]
              }
              disabled={!isNew || !editable}
            />
            <Picker
              label={t('budgets.col.department')}
              value={form.department_id}
              onChange={(department_id) => set({ department_id })}
              options={departmentOptions}
              error={errors.department_id}
              disabled={!isNew || !editable}
            />
            <Input
              label={t('budgets.col.title')}
              value={form.title}
              maxLength={200}
              onChange={(e) => set({ title: e.target.value })}
              error={errors.title}
              disabled={!editable}
            />
            <Textarea
              label={t('budgets.proposals.notes')}
              value={form.notes}
              rows={2}
              maxLength={2000}
              onChange={(e) => set({ notes: e.target.value })}
              disabled={!editable}
            />
          </div>
          {saved && (
            <dl className="m-0 mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <Fact label={t('budgets.proposals.head')}>
                {saved.department_head?.name ?? t('budgets.departments.no_head')}
              </Fact>
              <Fact label={t('budgets.proposals.submitted_by')}>
                {saved.submitted_by
                  ? `${saved.submitted_by.name} · ${new Date(saved.submitted_at!).toLocaleString()}`
                  : '—'}
              </Fact>
              <Fact label={t('budgets.proposals.decided_by')}>
                {saved.decided_by
                  ? `${saved.decided_by.name} · ${new Date(saved.decided_at!).toLocaleString()}`
                  : '—'}
              </Fact>
              <Fact label={t('budgets.proposals.created_by')}>{saved.created_by?.name ?? '—'}</Fact>
            </dl>
          )}
        </Card>

        <Card
          title={t('budgets.proposals.lines')}
          description={t('budgets.proposals.lines_hint')}
          actions={
            editable && (
              <Button
                variant="secondary"
                onClick={() => set({ lines: [...form.lines, newLine()] })}
              >
                <Plus aria-hidden className="size-4" />
                {t('budgets.proposals.add_line')}
              </Button>
            )
          }
        >
          {errors.lines && <Banner tone="error">{errors.lines}</Banner>}
          {form.lines.length === 0 ? (
            <p className="m-0 text-sm text-muted">{t('budgets.proposals.no_lines')}</p>
          ) : (
            <div className="flex flex-col gap-3">
              {form.lines.map((l, i) => (
                <div
                  key={l.key}
                  className="grid items-start gap-3 rounded-md border border-line p-3 md:grid-cols-[2fr_2fr_1fr_2fr_auto]"
                >
                  <Picker
                    label={`${t('budgets.col.head')} ${i + 1}`}
                    value={l.budget_head_id}
                    onChange={(budget_head_id) => setLine(l.key, { budget_head_id })}
                    options={headOptions}
                    error={lineError(l.key, 'budget_head_id')}
                    disabled={!editable}
                  />
                  <Picker
                    label={t('budgets.col.cost_centre')}
                    value={l.cost_centre_id}
                    onChange={(cost_centre_id) => setLine(l.key, { cost_centre_id })}
                    options={centreOptions}
                    none={t('budgets.proposals.no_cost_centre')}
                    error={lineError(l.key, 'cost_centre_id')}
                    disabled={!editable}
                  />
                  <Input
                    label={t('budgets.col.amount')}
                    inputMode="decimal"
                    value={l.amount}
                    onChange={(e) => setLine(l.key, { amount: e.target.value })}
                    error={lineError(l.key, 'amount')}
                    disabled={!editable}
                  />
                  <Input
                    label={t('budgets.col.justification')}
                    value={l.justification}
                    maxLength={500}
                    onChange={(e) => setLine(l.key, { justification: e.target.value })}
                    disabled={!editable}
                  />
                  {editable ? (
                    <div className="pt-6">
                      <IconButton
                        label={t('budgets.proposals.remove_line')}
                        onClick={() => set({ lines: form.lines.filter((x) => x.key !== l.key) })}
                      >
                        <Trash2 aria-hidden className="size-4" />
                      </IconButton>
                    </div>
                  ) : (
                    <span />
                  )}
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 flex justify-end gap-3 border-t border-line pt-3 text-base">
            <span className="text-muted">{t('budgets.col.total')}</span>
            <span className="font-semibold">
              <Amount value={total} />
            </span>
          </div>
        </Card>
      </div>

      <Dialog
        open={deciding !== null}
        onOpenChange={(o) => !o && setDeciding(null)}
        title={
          deciding === 'approve'
            ? t('budgets.proposals.approve_title')
            : t('budgets.proposals.return_title')
        }
        description={
          deciding === 'approve'
            ? t('budgets.proposals.approve_intro')
            : t('budgets.proposals.return_intro')
        }
        closeLabel={t('common.cancel')}
        footer={
          <Button
            variant={deciding === 'return' ? 'danger' : 'primary'}
            disabled={busy || (deciding === 'return' && !remark.trim())}
            onClick={() =>
              saved &&
              void act(
                () =>
                  deciding === 'approve'
                    ? sdk.budgets.proposals.approve(saved.id, etag, remark)
                    : sdk.budgets.proposals.return(saved.id, etag, remark),
                deciding === 'approve'
                  ? 'budgets.proposals.approved'
                  : 'budgets.proposals.returned',
              )
            }
          >
            {deciding === 'approve' ? t('budgets.approve') : t('budgets.return')}
          </Button>
        }
      >
        <Textarea
          label={
            deciding === 'approve' ? t('budgets.remark_optional') : t('budgets.remark_required')
          }
          value={remark}
          rows={3}
          maxLength={1000}
          onChange={(e) => setRemark(e.target.value)}
          error={errors.remark}
        />
      </Dialog>

      <Dialog
        open={removing}
        onOpenChange={setRemoving}
        title={t('budgets.proposals.delete_title')}
        description={t('budgets.proposals.delete_intro')}
        closeLabel={t('common.cancel')}
        footer={
          <Button variant="danger" disabled={busy} onClick={() => void remove()}>
            {t('budgets.proposals.delete')}
          </Button>
        }
      />
    </>
  );
}

export function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col">
      <dt className="text-muted">{label}</dt>
      <dd className="m-0 text-fg">{children}</dd>
    </div>
  );
}
