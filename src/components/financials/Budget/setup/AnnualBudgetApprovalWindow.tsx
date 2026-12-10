import React, { useMemo, useState } from 'react';
import { ClipboardCheck, AlertTriangle, CheckCircle2, Lock, RefreshCw, Undo2, Power } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../../../context/AuthContext';
import { departmentsApi } from '../../../../api/departments.api';
import { budgetScenariosApi } from '../../../../api/financials.api';
import {
  annualBudgetsApi,
  budgetHeadsApi,
  proposalsApi,
  PROPOSAL_STATUS_LABEL,
  type AnnualBudget,
  type AnnualBudgetStatus,
} from '../../../../api/budgetSetupLocal.api';
import { ClassicWindow, StatusNote, ToolBtn, type WindowState } from '../../../ui/ClassicWindow';
import { ClassicSel, GreyBtn, cn } from '../../../ui/ClassicERPUI';
import type { WindowType } from '../../../../types/window';
import { Th, Td, StatusTag, LocalDataBanner, money } from './BudgetSetupUI';

interface Props {
  windowState: WindowState;
  onClose: () => void;
  onUpdateState: (s: Partial<WindowState>) => void;
  onFocus: () => void;
  onOpenWindow?: (type: WindowType, title?: string) => void;
}

export const AnnualBudgetApprovalWindow: React.FC<Props> = ({
  windowState, onClose, onUpdateState, onFocus, onOpenWindow,
}) => {
  const { activeCompanyId } = useAuth();
  const qc = useQueryClient();
  const [scenarioId, setScenarioId] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const enabled = !!activeCompanyId;
  const { data: scenarios = [] } = useQuery({
    queryKey: ['budget-scenarios', activeCompanyId, 'lookup'],
    queryFn: () => budgetScenariosApi.getAll(),
    enabled,
  });
  const { data: departments = [] } = useQuery({
    queryKey: ['departments', activeCompanyId, 'lookup'],
    queryFn: () => departmentsApi.getAll(),
    enabled,
  });
  const { data: heads = [] } = useQuery({
    queryKey: ['budget-heads', activeCompanyId, 'lookup'],
    queryFn: () => budgetHeadsApi.getAll(),
    enabled,
  });
  const proposalsQ = useQuery({
    queryKey: ['department-budget-proposals', activeCompanyId, 'lookup'],
    queryFn: () => proposalsApi.getAll(),
    enabled,
  });
  const annualsQ = useQuery({
    queryKey: ['annual-budgets', activeCompanyId, 'lookup'],
    queryFn: () => annualBudgetsApi.getAll(),
    enabled,
  });
  const proposals = proposalsQ.data ?? [];
  const annuals = annualsQ.data ?? [];

  const sortedScenarios = useMemo(
    () => [...scenarios].sort((a, b) => b.fiscalYear - a.fiscalYear || a.code.localeCompare(b.code)),
    [scenarios],
  );
  const scenario = scenarios.find((s) => s.id === scenarioId);
  const annual = annuals.find((a) => a.id === scenarioId);
  const cycle: AnnualBudgetStatus = annual?.status ?? 'DRAFT';

  // One row per department, with its live (non-rejected) proposal for this scenario.
  const deptRows = useMemo(() => {
    const forScenario = proposals.filter((p) => p.scenarioId === scenarioId);
    return [...departments]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((d) => {
        const mine = forScenario.filter((p) => p.departmentId === d.id);
        const proposal = mine.find((p) => p.status !== 'REJECTED') ?? mine[0] ?? null;
        return { dept: d, proposal };
      });
  }, [departments, proposals, scenarioId]);

  const approved = deptRows.filter((r) => r.proposal?.status === 'APPROVED');
  const pending = deptRows.filter((r) => r.proposal?.status === 'PENDING_APPROVAL');
  const notIncluded = deptRows.filter((r) => r.proposal?.status !== 'APPROVED');
  const approvedTotal = approved.reduce((s, r) => s + (r.proposal?.totalAmount ?? 0), 0);
  const proposedTotal = deptRows.reduce(
    (s, r) => s + (r.proposal && r.proposal.status !== 'REJECTED' ? r.proposal.totalAmount : 0),
    0,
  );

  // Approved amounts summed per budget head across all departments.
  const byHead = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of approved) {
      for (const l of r.proposal!.lines) m.set(l.budgetHeadId, (m.get(l.budgetHeadId) ?? 0) + Number(l.proposedAmount));
    }
    return [...m.entries()]
      .map(([id, amount]) => ({ head: heads.find((h) => h.id === id), id, amount }))
      .sort((a, b) => (a.head?.code ?? '').localeCompare(b.head?.code ?? ''));
  }, [approved, heads]);

  const save = useMutation({
    mutationFn: async ({ patch }: { patch: Partial<AnnualBudget>; msg: string }) =>
      annual
        ? annualBudgetsApi.update(scenarioId, patch)
        : annualBudgetsApi.create({ id: scenarioId, status: 'DRAFT', approvedTotal: 0, ...patch }),
    onSuccess: (_row, vars) => {
      void qc.invalidateQueries({ queryKey: ['annual-budgets'] });
      setError('');
      setStatus(vars.msg);
    },
    onError: (e) => {
      setStatus('');
      setError(e instanceof Error ? e.message : 'The change was rejected.');
    },
  });

  const approve = () => {
    setStatus('');
    if (approved.length === 0) return setError('No department has an approved proposal for this scenario yet.');
    if (pending.length > 0) {
      return setError(
        `${pending.length} proposal(s) are still pending approval (${pending.map((r) => r.dept.name).join(', ')}). Approve, return or reject them first.`,
      );
    }
    const missing = notIncluded.map((r) => r.dept.name);
    const msg = missing.length
      ? `${missing.length} department(s) will get no allocation:\n${missing.join(', ')}\n\nApprove the annual budget anyway?`
      : `Approve the annual budget of ${money(approvedTotal)} for ${scenario?.fiscalYear}?`;
    if (!window.confirm(msg)) return;
    save.mutate({
      patch: { status: 'APPROVED', approvedTotal, approvedAt: new Date().toISOString() },
      msg: 'Annual budget approved.',
    });
  };

  const activate = () => {
    setStatus('');
    const clash = annuals.find(
      (a) =>
        a.status === 'ACTIVE' &&
        a.id !== scenarioId &&
        scenarios.find((s) => s.id === a.id)?.fiscalYear === scenario?.fiscalYear,
    );
    if (clash) {
      const s = scenarios.find((x) => x.id === clash.id);
      return setError(`Fiscal year ${scenario?.fiscalYear} already has an active budget (${s?.code}). Only one can be active per year.`);
    }
    if (!window.confirm(`Activate this budget for ${scenario?.fiscalYear}? It becomes read-only.`)) return;
    save.mutate({ patch: { status: 'ACTIVE', activatedAt: new Date().toISOString() }, msg: 'Budget activated.' });
  };

  const reopen = () => {
    if (!window.confirm('Reopen the annual budget to Draft? Department proposals become editable again.')) return;
    save.mutate({ patch: { status: 'DRAFT', approvedAt: null, approvedTotal: 0 }, msg: 'Reopened to draft.' });
  };

  const refresh = () => {
    void proposalsQ.refetch();
    void annualsQ.refetch();
  };

  return (
    <ClassicWindow
      title="Annual Budget Approval"
      icon={<ClipboardCheck className="w-3.5 h-3.5 text-gray-600" />}
      accent="#f39c12"
      windowState={windowState}
      onClose={onClose}
      onFocus={onFocus}
      onUpdateState={onUpdateState}
      minWidth={820}
      minHeight={460}
      toolbar={
        <>
          <span className="text-[10.5px] text-gray-600 mr-1">Budget Scenario</span>
          <ClassicSel
            value={scenarioId}
            onChange={(e) => {
              setScenarioId(e.target.value);
              setError('');
              setStatus('');
            }}
            className="w-64"
          >
            <option value="">— Select fiscal year / scenario —</option>
            {sortedScenarios.map((s) => (
              <option key={s.id} value={s.id}>{s.fiscalYear} · {s.code} - {s.name}</option>
            ))}
          </ClassicSel>
          <ToolBtn onClick={refresh} title="Refresh" className="ml-1">
            <RefreshCw className={cn('w-3 h-3', (proposalsQ.isFetching || annualsQ.isFetching) && 'animate-spin')} />
          </ToolBtn>
          {scenario && <span className="ml-2"><StatusTag status={cycle} /></span>}
          <StatusNote error={error} status={status} />
        </>
      }
      footer={
        <>
          <span>{scenario ? `${approved.length} of ${deptRows.length} departments approved` : 'No scenario selected'}</span>
          <button
            className="underline text-blue-700 hover:text-blue-900"
            onClick={() => onOpenWindow?.('departmentBudgetProposals')}
          >
            ← Department Budget Proposals
          </button>
        </>
      }
    >
      <LocalDataBanner />
      {!scenario ? (
        <div className="flex-1 bg-white text-[10.5px] text-gray-400 text-center pt-12">
          Choose a budget scenario above to review its department proposals.
        </div>
      ) : (
        <div className="flex flex-col flex-1 min-h-0 bg-white">
          {/* Summary strip */}
          <div className="grid grid-cols-4 border-b border-[#d4d0c8] bg-[#f7f7f7] shrink-0">
            <Kpi label="Fiscal Year" value={String(scenario.fiscalYear)} />
            <Kpi label="Proposed (all departments)" value={money(proposedTotal)} />
            <Kpi label="Approved for Budget" value={money(cycle === 'DRAFT' ? approvedTotal : annual?.approvedTotal)} strong />
            <Kpi label="Departments Approved" value={`${approved.length} / ${deptRows.length}`} />
          </div>

          {cycle === 'DRAFT' && notIncluded.length > 0 && approved.length > 0 && (
            <div className="flex items-start gap-1.5 mx-3 mt-2 px-2 py-1 bg-amber-50 border border-amber-300 text-amber-800 text-[10.5px] shrink-0">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-[1px]" />
              <span>
                {notIncluded.length} of {deptRows.length} department(s) have no approved proposal and will get no
                allocation if you approve now: <b>{notIncluded.map((r) => r.dept.name).join(', ')}</b>
              </span>
            </div>
          )}
          {cycle !== 'DRAFT' && (
            <div className="flex items-center gap-1.5 mx-3 mt-2 px-2 py-1 bg-blue-50 border border-blue-300 text-blue-800 text-[10.5px] shrink-0">
              <Lock className="w-3 h-3" />
              {cycle === 'ACTIVE'
                ? `This budget is ACTIVE since ${annual?.activatedAt?.slice(0, 10)}. It is read-only.`
                : `Approved on ${annual?.approvedAt?.slice(0, 10)}. Department proposals are frozen. Activate it to make it the year's working budget.`}
            </div>
          )}

          <div className="flex flex-1 min-h-0 gap-3 p-3">
            {/* Departments */}
            <div className="flex-[3] min-w-0 border border-[#d4d0c8] overflow-auto custom-scrollbar">
              <table className="w-full border-collapse text-[10.5px]">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-[#f0f0f0] border-b border-[#d4d0c8]">
                    <Th className="w-8">#</Th>
                    <Th>Department</Th>
                    <Th>Proposal No.</Th>
                    <Th>Status</Th>
                    <Th right>Proposed</Th>
                    <Th right>In Budget</Th>
                  </tr>
                </thead>
                <tbody>
                  {deptRows.map((r, i) => {
                    const p = r.proposal;
                    const inBudget = p?.status === 'APPROVED';
                    return (
                      <tr key={r.dept.id} className={cn('border-b border-[#f0f0f0]', i % 2 ? 'bg-[#fafafa]' : 'bg-white')}>
                        <Td className="bg-[#f7f7f7] text-gray-500">{i + 1}</Td>
                        <Td className="font-medium">{r.dept.name}</Td>
                        <Td mono>{p ? p.docNo : '—'}</Td>
                        <Td>
                          {p ? <StatusTag status={p.status} label={PROPOSAL_STATUS_LABEL[p.status]} /> : <StatusTag status="NOT_STARTED" label="No proposal" />}
                        </Td>
                        <Td right mono>{p ? money(p.totalAmount) : '—'}</Td>
                        <Td right mono className={inBudget ? 'text-green-800 font-bold' : 'text-gray-400'}>
                          {inBudget ? money(p!.totalAmount) : '0.00'}
                        </Td>
                      </tr>
                    );
                  })}
                  {deptRows.length === 0 && (
                    <tr><td colSpan={6} className="p-3 text-gray-400">No departments set up yet.</td></tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-[#f0f0f0] border-t border-[#d4d0c8] font-bold">
                    <Td /><Td>Total</Td><Td /><Td />
                    <Td right mono>{money(proposedTotal)}</Td>
                    <Td right mono>{money(approvedTotal)}</Td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* By budget head */}
            <div className="flex-[2] min-w-0 border border-[#d4d0c8] overflow-auto custom-scrollbar">
              <div className="bg-[#e5e5e5] px-2 py-1 font-bold text-gray-700 border-b border-[#d4d0c8] text-[10.5px]">
                Approved Amount by Budget Head
              </div>
              <table className="w-full border-collapse text-[10.5px]">
                <tbody>
                  {byHead.map((r, i) => (
                    <tr key={r.id} className={cn('border-b border-[#f0f0f0]', i % 2 ? 'bg-[#fafafa]' : 'bg-white')}>
                      <Td mono className="font-bold text-[#0b4f9c] w-20">{r.head?.code ?? '?'}</Td>
                      <Td>{r.head?.name ?? 'Deleted head'}</Td>
                      <Td right mono>{money(r.amount)}</Td>
                    </tr>
                  ))}
                  {byHead.length === 0 && (
                    <tr><td className="p-3 text-gray-400">Nothing approved yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between px-3 py-2 border-t border-[#d4d0c8] bg-[#f7f7f7] shrink-0">
            <GreyBtn onClick={onClose}>Close</GreyBtn>
            <div className="flex gap-1.5">
              {cycle === 'DRAFT' && (
                <button
                  onClick={approve}
                  disabled={save.isPending}
                  className="flex items-center gap-1 px-3 py-1 text-[10.5px] font-bold bg-[#ffed99] hover:bg-[#ffe44d] border border-[#f39c12] rounded-[1px] shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-700" /> Approve Annual Budget
                </button>
              )}
              {cycle === 'APPROVED' && (
                <>
                  <button
                    onClick={reopen}
                    disabled={save.isPending}
                    className="flex items-center gap-1 px-2.5 py-1 text-[10.5px] bg-white border border-[#d4d0c8] hover:bg-[#ffed99] rounded-[1px] shadow-sm disabled:opacity-40"
                  >
                    <Undo2 className="w-3 h-3" /> Reopen to Draft
                  </button>
                  <button
                    onClick={activate}
                    disabled={save.isPending}
                    className="flex items-center gap-1 px-3 py-1 text-[10.5px] font-bold bg-[#ffed99] hover:bg-[#ffe44d] border border-[#f39c12] rounded-[1px] shadow-sm disabled:opacity-40"
                  >
                    <Power className="w-3.5 h-3.5 text-blue-700" /> Activate Budget
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </ClassicWindow>
  );
};

const Kpi: React.FC<{ label: string; value: string; strong?: boolean }> = ({ label, value, strong }) => (
  <div className="px-3 py-1.5 border-r border-[#d4d0c8] last:border-r-0">
    <div className="text-[9.5px] text-gray-500 uppercase tracking-wide">{label}</div>
    <div className={cn('font-mono text-[12px]', strong ? 'font-bold text-green-800' : 'text-gray-800')}>{value}</div>
  </div>
);
