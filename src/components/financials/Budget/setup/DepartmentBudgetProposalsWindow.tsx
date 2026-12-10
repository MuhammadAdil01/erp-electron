import React, { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, Plus, Trash2, Send, Undo2, CheckCircle2, CornerUpLeft, XCircle, Lock } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCrudResource } from '../../../../hooks/useCrudResource';
import { useAuth } from '../../../../context/AuthContext';
import { departmentsApi } from '../../../../api/departments.api';
import { budgetScenariosApi } from '../../../../api/financials.api';
import {
  annualBudgetsApi,
  budgetHeadsApi,
  proposalsApi,
  PROPOSAL_STATUS_LABEL,
  type DepartmentBudgetProposal,
  type ProposalPayload,
  type ProposalStatus,
} from '../../../../api/budgetSetupLocal.api';
import { ClassicWindow, CrudToolbar, StatusNote, ListPlaceholder, ToolBtn, type WindowState } from '../../../ui/ClassicWindow';
import { ClassicInput, ClassicSel, FieldRow, YellowBtn, GreyBtn, cn } from '../../../ui/ClassicERPUI';
import type { WindowType } from '../../../../types/window';
import { Th, Td, rowClass, StatusTag, LocalDataBanner, money } from './BudgetSetupUI';

interface Props {
  windowState: WindowState;
  onClose: () => void;
  onUpdateState: (s: Partial<WindowState>) => void;
  onFocus: () => void;
  onOpenWindow?: (type: WindowType, title?: string) => void;
}

interface LineForm {
  budgetHeadId: string;
  proposedAmount: string;
  justification: string;
}

const blankLine = (): LineForm => ({ budgetHeadId: '', proposedAmount: '', justification: '' });
const emptyHeader = { departmentId: '', scenarioId: '', remarks: '' };
const EDITABLE: ProposalStatus[] = ['DRAFT', 'RETURNED'];

export const DepartmentBudgetProposalsWindow: React.FC<Props> = ({
  windowState, onClose, onUpdateState, onFocus, onOpenWindow,
}) => {
  const { activeCompanyId } = useAuth();
  const qc = useQueryClient();
  const [header, setHeader] = useState(emptyHeader);
  const [lines, setLines] = useState<LineForm[]>([blankLine()]);
  const [statusFilter, setStatusFilter] = useState<'' | ProposalStatus>('');
  const [noteState, setNoteState] = useState<{ id: string; msg: string } | null>(null);

  const crud = useCrudResource<DepartmentBudgetProposal, ProposalPayload>(
    'department-budget-proposals',
    proposalsApi,
    { label: (p) => `proposal #${p.docNo}` },
  );

  const { data: departments = [] } = useQuery({
    queryKey: ['departments', activeCompanyId, 'lookup'],
    queryFn: () => departmentsApi.getAll(),
    enabled: !!activeCompanyId,
  });
  const { data: scenarios = [] } = useQuery({
    queryKey: ['budget-scenarios', activeCompanyId, 'lookup'],
    queryFn: () => budgetScenariosApi.getAll(),
    enabled: !!activeCompanyId,
  });
  const { data: heads = [] } = useQuery({
    queryKey: ['budget-heads', activeCompanyId, 'lookup'],
    queryFn: () => budgetHeadsApi.getAll(),
    enabled: !!activeCompanyId,
  });
  const { data: annuals = [] } = useQuery({
    queryKey: ['annual-budgets', activeCompanyId, 'lookup'],
    queryFn: () => annualBudgetsApi.getAll(),
    enabled: !!activeCompanyId,
  });

  const sel = crud.selected;
  const isNew = crud.mode === 'new';
  const scenario = scenarios.find((s) => s.id === header.scenarioId);
  const annual = annuals.find((a) => a.id === header.scenarioId);
  // Once the annual budget is approved, department proposals for it are frozen.
  const annualLocked = !!annual && annual.status !== 'DRAFT';
  const editable = !annualLocked && (isNew || (!!sel && EDITABLE.includes(sel.status)));
  // A success note belongs to the proposal it was about.
  const note = noteState && !isNew && noteState.id === sel?.id ? noteState.msg : '';

  useEffect(() => {
    if (isNew) {
      setHeader({ ...emptyHeader, scenarioId: scenarios.find((s) => s.isActive)?.id ?? '' });
      setLines([blankLine()]);
    } else if (sel) {
      setHeader({ departmentId: sel.departmentId, scenarioId: sel.scenarioId, remarks: sel.remarks ?? '' });
      setLines(
        sel.lines.length
          ? sel.lines.map((l) => ({
              budgetHeadId: l.budgetHeadId,
              proposedAmount: String(l.proposedAmount),
              justification: l.justification ?? '',
            }))
          : [blankLine()],
      );
    }
    // scenarios only seed a new document's default.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crud.mode, sel]);

  const deptHeads = useMemo(
    () => heads.filter((h) => h.departmentId === header.departmentId && h.isActive),
    [heads, header.departmentId],
  );
  const headById = useMemo(() => new Map(heads.map((h) => [h.id, h])), [heads]);
  const deptName = (id: string) => departments.find((d) => d.id === id)?.name ?? '—';

  const total = lines.reduce((s, l) => s + (Number(l.proposedAmount) || 0), 0);

  const rows = useMemo(
    () =>
      [...crud.rows]
        .filter((p) => !statusFilter || p.status === statusFilter)
        .sort((a, b) => b.docNo - a.docNo),
    [crud.rows, statusFilter],
  );

  // ─── Validation & payload ─────────────────────────────────────────────────
  const buildPayload = (): ProposalPayload | null => {
    if (!header.departmentId) return fail('Choose a department.');
    if (!header.scenarioId || !scenario) return fail('Choose a budget scenario (fiscal year).');
    const filled = lines.filter((l) => l.budgetHeadId || l.proposedAmount);
    if (filled.length === 0) return fail('Add at least one budget head line.');
    const seen = new Set<string>();
    for (const [i, l] of filled.entries()) {
      if (!l.budgetHeadId) return fail(`Line ${i + 1}: choose a budget head.`);
      const amt = Number(l.proposedAmount);
      if (!Number.isFinite(amt) || amt <= 0) return fail(`Line ${i + 1}: proposed amount must be more than 0.`);
      if (seen.has(l.budgetHeadId)) {
        return fail(`Budget head ${headById.get(l.budgetHeadId)?.code ?? ''} appears twice.`);
      }
      seen.add(l.budgetHeadId);
    }
    return {
      departmentId: header.departmentId,
      scenarioId: header.scenarioId,
      fiscalYear: scenario.fiscalYear,
      remarks: header.remarks.trim() || null,
      lines: filled.map((l) => ({
        budgetHeadId: l.budgetHeadId,
        proposedAmount: Number(l.proposedAmount),
        justification: l.justification.trim() || undefined,
      })),
    };
  };
  function fail(msg: string): null {
    crud.setError(msg);
    setNoteState(null);
    return null;
  }

  const handleSave = () => {
    const payload = buildPayload();
    if (!payload) return;
    if (isNew) crud.save({ ...payload, status: 'DRAFT' });
    else move(payload, 'Saved.');
  };

  // ─── Status changes ───────────────────────────────────────────────────────
  const transition = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: ProposalPayload; msg: string }) => proposalsApi.update(id, patch),
    onSuccess: (row, vars) => {
      void qc.invalidateQueries({ queryKey: ['department-budget-proposals'] });
      crud.openEdit(row);
      setNoteState({ id: row.id, msg: vars.msg });
    },
    onError: (e) => fail(e instanceof Error ? e.message : 'The change was rejected.'),
  });

  const move = (patch: ProposalPayload, msg: string) => {
    if (!sel) return;
    crud.setError('');
    transition.mutate({ id: sel.id, patch, msg });
  };

  const submit = () => {
    const payload = buildPayload();
    if (!payload) return;
    move(
      { ...payload, status: 'PENDING_APPROVAL', submittedAt: new Date().toISOString(), decisionNote: null },
      'Submitted for approval.',
    );
  };

  const decide = (status: ProposalStatus, verb: string) => {
    let reason: string | null = null;
    if (status === 'RETURNED' || status === 'REJECTED') {
      reason = window.prompt(`Reason to ${verb.toLowerCase()} proposal #${sel?.docNo}:`);
      if (reason === null) return;
      if (!reason.trim()) return fail('A reason is required.');
    } else if (!window.confirm(`${verb} proposal #${sel?.docNo}?`)) {
      return;
    }
    move(
      { status, decisionNote: reason?.trim() || null, decidedAt: new Date().toISOString() },
      `Proposal ${PROPOSAL_STATUS_LABEL[status].toLowerCase()}.`,
    );
  };

  const busy = crud.isBusy || transition.isPending;
  const st = sel?.status;

  const setLine = (i: number, patch: Partial<LineForm>) =>
    setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  return (
    <ClassicWindow
      title="Department Budget Proposals"
      icon={<FileSpreadsheet className="w-3.5 h-3.5 text-gray-600" />}
      accent="#f39c12"
      windowState={windowState}
      onClose={onClose}
      onFocus={onFocus}
      onUpdateState={onUpdateState}
      minWidth={900}
      minHeight={480}
      toolbar={
        <>
          <CrudToolbar
            onNew={crud.openNew}
            onEdit={() => sel && crud.openEdit(sel)}
            onDelete={() => crud.remove()}
            onRefresh={crud.refetch}
            canEdit={!!sel}
            canDelete={!!sel && st === 'DRAFT' && !annualLocked}
            isFetching={crud.isFetching}
            isBusy={busy}
            extra={
              <div className="flex items-center gap-2 ml-2">
                <span className="text-[10.5px] text-gray-600">Status</span>
                <ClassicSel
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as '' | ProposalStatus)}
                  className="w-32"
                >
                  <option value="">All</option>
                  {(Object.keys(PROPOSAL_STATUS_LABEL) as ProposalStatus[]).map((s) => (
                    <option key={s} value={s}>{PROPOSAL_STATUS_LABEL[s]}</option>
                  ))}
                </ClassicSel>
              </div>
            }
          />
          <StatusNote error={crud.error} status={note || crud.status} />
        </>
      }
      footer={
        <>
          <span>{crud.rows.length} proposal{crud.rows.length === 1 ? '' : 's'}</span>
          <button
            className="underline text-blue-700 hover:text-blue-900"
            onClick={() => onOpenWindow?.('annualBudgetApproval')}
          >
            Annual Budget Approval →
          </button>
        </>
      }
    >
      <LocalDataBanner />
      <div className="flex flex-1 min-h-0">
        {/* ── Document list ── */}
        <div className="w-[270px] shrink-0 bg-white overflow-auto custom-scrollbar border-r border-[#d4d0c8]">
          <table className="w-full border-collapse text-[10.5px]">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#f0f0f0] border-b border-[#d4d0c8]">
                <Th>No.</Th>
                <Th>Department</Th>
                <Th>Year</Th>
                <Th right>Total</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p, i) => (
                <tr key={p.id} onClick={() => crud.openEdit(p)} className={rowClass(sel?.id === p.id && !isNew, i)}>
                  <Td mono>{p.docNo}</Td>
                  <Td className="truncate max-w-[90px]">{deptName(p.departmentId)}</Td>
                  <Td>{p.fiscalYear}</Td>
                  <Td right mono>{money(p.totalAmount)}</Td>
                  <Td><StatusTag status={p.status} label={PROPOSAL_STATUS_LABEL[p.status]} /></Td>
                </tr>
              ))}
            </tbody>
          </table>
          <ListPlaceholder
            noCompany={crud.noCompany}
            isLoading={crud.isLoading}
            isEmpty={!crud.isLoading && rows.length === 0}
            emptyText="No proposals yet. Click New to start one."
          />
        </div>

        {/* ── Document ── */}
        <div className="flex-1 min-w-0 flex flex-col bg-white">
          {!isNew && !sel ? (
            <div className="text-[10.5px] text-gray-400 mt-10 text-center">
              Select a proposal on the left, or click New.
            </div>
          ) : (
            <>
              {annualLocked && (
                <div className="flex items-center gap-1.5 mx-3 mt-2 px-2 py-1 bg-blue-50 border border-blue-300 text-blue-800 text-[10.5px]">
                  <Lock className="w-3 h-3" />
                  The annual budget for this scenario is {annual?.status}. Proposals for it are read-only.
                </div>
              )}
              {sel && !isNew && sel.decisionNote && (st === 'RETURNED' || st === 'REJECTED') && (
                <div className="mx-3 mt-2 px-2 py-1 bg-orange-50 border border-orange-300 text-orange-800 text-[10.5px]">
                  <b>{PROPOSAL_STATUS_LABEL[st]}:</b> {sel.decisionNote}
                </div>
              )}

              {/* Header */}
              <div className="grid grid-cols-[minmax(260px,3fr)_minmax(180px,2fr)] gap-x-6 px-3 pt-3 pb-2 border-b border-[#e0e0e0] overflow-x-auto">
                <div>
                  <FieldRow label="Department" required labelWidth="100px">
                    <ClassicSel
                      value={header.departmentId}
                      disabled={!editable || (!isNew && !!sel)}
                      onChange={(e) => {
                        setHeader((h) => ({ ...h, departmentId: e.target.value }));
                        setLines([blankLine()]);
                      }}
                      className="w-full"
                    >
                      <option value="">— Select —</option>
                      {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </ClassicSel>
                  </FieldRow>
                  <FieldRow label="Budget Scenario" required labelWidth="100px">
                    <ClassicSel
                      value={header.scenarioId}
                      disabled={!editable || (!isNew && !!sel)}
                      onChange={(e) => setHeader((h) => ({ ...h, scenarioId: e.target.value }))}
                      className="w-full"
                    >
                      <option value="">— Select —</option>
                      {scenarios.map((s) => (
                        <option key={s.id} value={s.id}>{s.fiscalYear} · {s.code} - {s.name}</option>
                      ))}
                    </ClassicSel>
                  </FieldRow>
                  <FieldRow label="Remarks" labelWidth="100px">
                    <ClassicInput
                      value={header.remarks}
                      disabled={!editable}
                      onChange={(e) => setHeader((h) => ({ ...h, remarks: e.target.value }))}
                      className="w-full"
                    />
                  </FieldRow>
                </div>
                <div>
                  <FieldRow label="No." labelWidth="100px">
                    <span className="font-mono">{isNew ? '(new)' : sel?.docNo}</span>
                  </FieldRow>
                  <FieldRow label="Fiscal Year" labelWidth="100px">{scenario?.fiscalYear ?? '—'}</FieldRow>
                  <FieldRow label="Status" labelWidth="100px">
                    {isNew ? <StatusTag status="DRAFT" label="Draft" /> : st && <StatusTag status={st} label={PROPOSAL_STATUS_LABEL[st]} />}
                  </FieldRow>
                  <FieldRow label="Submitted On" labelWidth="100px">{sel?.submittedAt && !isNew ? sel.submittedAt.slice(0, 10) : '—'}</FieldRow>
                </div>
              </div>

              {/* Lines */}
              <div className="flex-1 min-h-0 overflow-auto custom-scrollbar px-3 py-2">
                <table className="w-full border-collapse text-[10.5px] border border-[#d4d0c8]">
                  <thead className="sticky top-0 z-10">
                    <tr className="bg-[#f0f0f0] border-b border-[#d4d0c8]">
                      <Th className="w-8">#</Th>
                      <Th className="w-36">Budget Head</Th>
                      <Th>Head Name</Th>
                      <Th right className="w-32">Proposed Amount</Th>
                      <Th>Justification</Th>
                      <Th className="w-8" />
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((l, i) => {
                      const head = headById.get(l.budgetHeadId);
                      return (
                        <tr key={i} className="border-b border-[#f0f0f0] h-6">
                          <Td className="bg-[#f7f7f7] text-gray-500">{i + 1}</Td>
                          <Td>
                            <ClassicSel
                              value={l.budgetHeadId}
                              disabled={!editable || !header.departmentId}
                              onChange={(e) => setLine(i, { budgetHeadId: e.target.value })}
                              className="w-full bg-[#fffde6]"
                            >
                              <option value="">{header.departmentId ? '— Select —' : 'Pick department first'}</option>
                              {(editable ? deptHeads : heads).map((h) => (
                                <option key={h.id} value={h.id}>{h.code}</option>
                              ))}
                            </ClassicSel>
                          </Td>
                          <Td className="text-gray-700">{head?.name ?? ''}</Td>
                          <Td right>
                            <ClassicInput
                              type="number"
                              min="0"
                              step="0.01"
                              value={l.proposedAmount}
                              disabled={!editable}
                              onChange={(e) => setLine(i, { proposedAmount: e.target.value })}
                              className="w-full text-right font-mono bg-[#fffde6]"
                            />
                          </Td>
                          <Td>
                            <ClassicInput
                              value={l.justification}
                              disabled={!editable}
                              onChange={(e) => setLine(i, { justification: e.target.value })}
                              className="w-full"
                            />
                          </Td>
                          <Td>
                            {editable && lines.length > 1 && (
                              <button
                                title="Remove line"
                                onClick={() => setLines((ls) => ls.filter((_, idx) => idx !== i))}
                                className="text-gray-400 hover:text-red-600"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#f0f0f0] border-t border-[#d4d0c8] font-bold">
                      <Td />
                      <Td />
                      <Td className="text-right">Total</Td>
                      <Td right mono>{money(total)}</Td>
                      <Td />
                      <Td />
                    </tr>
                  </tfoot>
                </table>
                {editable && (
                  <div className="mt-1.5 flex items-center gap-2">
                    <ToolBtn onClick={() => setLines((ls) => [...ls, blankLine()])} disabled={!header.departmentId}>
                      <Plus className="w-3 h-3" /> Add Line
                    </ToolBtn>
                    {header.departmentId && deptHeads.length === 0 && (
                      <span className="text-[10px] text-amber-700">
                        This department has no active budget heads.{' '}
                        <button className="underline" onClick={() => onOpenWindow?.('budgetHeads')}>Open Budget Heads</button>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between px-3 py-2 border-t border-[#d4d0c8] bg-[#f7f7f7] shrink-0">
                <div className="flex gap-2">
                  {editable && (
                    <YellowBtn onClick={handleSave} disabled={busy} className="disabled:opacity-50">
                      {busy ? 'Saving…' : isNew ? 'Add' : 'Update'}
                    </YellowBtn>
                  )}
                  <GreyBtn onClick={isNew ? crud.cancel : onClose}>{isNew ? 'Cancel' : 'Close'}</GreyBtn>
                </div>
                {!isNew && sel && !annualLocked && (
                  <div className="flex gap-1.5">
                    {EDITABLE.includes(sel.status) && (
                      <ActionBtn onClick={submit} disabled={busy} icon={<Send className="w-3 h-3" />}>
                        Submit for Approval
                      </ActionBtn>
                    )}
                    {st === 'PENDING_APPROVAL' && (
                      <>
                        <ActionBtn
                          onClick={() => move({ status: 'DRAFT', submittedAt: null }, 'Withdrawn to draft.')}
                          disabled={busy}
                          icon={<Undo2 className="w-3 h-3" />}
                        >
                          Withdraw
                        </ActionBtn>
                        <ActionBtn onClick={() => decide('APPROVED', 'Approve')} disabled={busy} tone="green" icon={<CheckCircle2 className="w-3 h-3" />}>
                          Approve
                        </ActionBtn>
                      </>
                    )}
                    {(st === 'PENDING_APPROVAL' || st === 'APPROVED') && (
                      <ActionBtn onClick={() => decide('RETURNED', 'Return')} disabled={busy} tone="orange" icon={<CornerUpLeft className="w-3 h-3" />}>
                        Return
                      </ActionBtn>
                    )}
                    {st === 'PENDING_APPROVAL' && (
                      <ActionBtn onClick={() => decide('REJECTED', 'Reject')} disabled={busy} tone="red" icon={<XCircle className="w-3 h-3" />}>
                        Reject
                      </ActionBtn>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </ClassicWindow>
  );
};

const ActionBtn: React.FC<{
  onClick: () => void;
  disabled?: boolean;
  icon: React.ReactNode;
  tone?: 'green' | 'orange' | 'red';
  children: React.ReactNode;
}> = ({ onClick, disabled, icon, tone, children }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={cn(
      'flex items-center gap-1 px-2.5 py-1 text-[10.5px] border rounded-[1px] shadow-sm disabled:opacity-40 disabled:cursor-not-allowed',
      tone === 'green' && 'bg-green-50 border-green-400 text-green-800 hover:bg-green-100',
      tone === 'orange' && 'bg-orange-50 border-orange-400 text-orange-800 hover:bg-orange-100',
      tone === 'red' && 'bg-red-50 border-red-400 text-red-700 hover:bg-red-100',
      !tone && 'bg-white border-[#d4d0c8] text-gray-800 hover:bg-[#ffed99]',
    )}
  >
    {icon}
    {children}
  </button>
);
