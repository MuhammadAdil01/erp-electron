import React, { useEffect, useMemo, useState } from 'react';
import { ListTree, Search } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useCrudResource } from '../../../../hooks/useCrudResource';
import { useAuth } from '../../../../context/AuthContext';
import { departmentsApi } from '../../../../api/departments.api';
import { costCentersApi } from '../../../../api/financials.api';
import {
  budgetHeadsApi,
  HEAD_TYPE_LABEL,
  type BudgetHead,
  type BudgetHeadPayload,
  type BudgetHeadType,
} from '../../../../api/budgetSetupLocal.api';
import { ClassicWindow, CrudToolbar, StatusNote, ListPlaceholder, type WindowState } from '../../../ui/ClassicWindow';
import { ClassicInput, ClassicSel, FieldRow, YellowBtn, GreyBtn } from '../../../ui/ClassicERPUI';
import type { WindowType } from '../../../../types/window';
import { Th, Td, rowClass, PaneTitle, LocalDataBanner } from './BudgetSetupUI';

interface Props {
  windowState: WindowState;
  onClose: () => void;
  onUpdateState: (s: Partial<WindowState>) => void;
  onFocus: () => void;
  onOpenWindow?: (type: WindowType, title?: string) => void;
}

const emptyForm = {
  code: '',
  name: '',
  headType: 'EXPENSE' as BudgetHeadType,
  departmentId: '',
  costCenterId: '',
  description: '',
  isActive: true,
};

export const BudgetHeadsWindow: React.FC<Props> = ({
  windowState, onClose, onUpdateState, onFocus, onOpenWindow,
}) => {
  const { activeCompanyId } = useAuth();
  const [form, setForm] = useState(emptyForm);
  const [deptFilter, setDeptFilter] = useState('');
  const [filter, setFilter] = useState('');

  const crud = useCrudResource<BudgetHead, BudgetHeadPayload>('budget-heads', budgetHeadsApi, {
    label: (h) => `${h.code} - ${h.name}`,
  });

  const { data: departments = [] } = useQuery({
    queryKey: ['departments', activeCompanyId, 'lookup'],
    queryFn: () => departmentsApi.getAll(),
    enabled: !!activeCompanyId,
  });
  const { data: costCenters = [] } = useQuery({
    queryKey: ['cost-centers', activeCompanyId, 'lookup'],
    queryFn: () => costCentersApi.getAll(),
    enabled: !!activeCompanyId,
  });

  useEffect(() => {
    if (crud.mode === 'new') setForm({ ...emptyForm, departmentId: deptFilter });
    else if (crud.mode === 'edit' && crud.selected) {
      const h = crud.selected;
      setForm({
        code: h.code,
        name: h.name,
        headType: h.headType,
        departmentId: h.departmentId ?? '',
        costCenterId: h.costCenterId ?? '',
        description: h.description ?? '',
        isActive: h.isActive,
      });
    }
    // deptFilter only seeds a new record's default.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crud.mode, crud.selected]);

  const deptName = (id?: string | null) => departments.find((d) => d.id === id)?.name ?? '—';
  const ccLabel = (id?: string | null) => {
    const c = costCenters.find((x) => x.id === id);
    return c ? `${c.code} - ${c.name}` : '—';
  };

  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return [...crud.rows]
      .filter((h) => !deptFilter || h.departmentId === deptFilter)
      .filter((h) => !q || `${h.code} ${h.name}`.toLowerCase().includes(q))
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [crud.rows, deptFilter, filter]);

  const handleSave = () => {
    if (!form.code.trim() || !form.name.trim()) return crud.setError('Budget head code and name are required.');
    if (!form.departmentId) return crud.setError('Choose the department that owns this budget head.');
    crud.save({
      code: form.code,
      name: form.name,
      headType: form.headType,
      departmentId: form.departmentId,
      costCenterId: form.costCenterId || null,
      description: form.description.trim() || null,
      isActive: form.isActive,
    });
  };

  const isForm = crud.mode === 'new' || crud.mode === 'edit';
  const sel = crud.selected;

  return (
    <ClassicWindow
      title="Budget Heads - Setup"
      icon={<ListTree className="w-3.5 h-3.5 text-gray-600" />}
      accent="#f39c12"
      windowState={windowState}
      onClose={onClose}
      onFocus={onFocus}
      onUpdateState={onUpdateState}
      minWidth={760}
      minHeight={420}
      toolbar={
        <>
          <CrudToolbar
            onNew={crud.openNew}
            onEdit={() => sel && crud.openEdit(sel)}
            onDelete={() => crud.remove()}
            onRefresh={crud.refetch}
            canEdit={!!sel}
            canDelete={!!sel}
            isFetching={crud.isFetching}
            isBusy={crud.isBusy}
            extra={
              <div className="flex items-center gap-2 ml-2">
                <span className="text-[10.5px] text-gray-600">Department</span>
                <ClassicSel value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="w-36">
                  <option value="">All</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </ClassicSel>
                <Search className="w-3 h-3 text-gray-500" />
                <ClassicInput
                  placeholder="Find code / name"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  className="w-32"
                />
              </div>
            }
          />
          <StatusNote error={crud.error} status={crud.status} />
        </>
      }
      footer={
        <>
          <span>{rows.length} of {crud.rows.length} budget head{crud.rows.length === 1 ? '' : 's'}</span>
          <button
            className="underline text-blue-700 hover:text-blue-900"
            onClick={() => onOpenWindow?.('departmentBudgetProposals')}
          >
            Department Budget Proposals →
          </button>
        </>
      }
    >
      <LocalDataBanner />
      <div className="flex flex-1 min-h-0">
        <div className="flex-1 bg-white overflow-auto custom-scrollbar min-w-0">
          <table className="w-full border-collapse text-[10.5px]">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#f0f0f0] border-b border-[#d4d0c8]">
                <Th>Head Code</Th>
                <Th>Head Name</Th>
                <Th>Type</Th>
                <Th>Department</Th>
                <Th>Cost Center</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((h, i) => (
                <tr
                  key={h.id}
                  onClick={() => crud.select(h)}
                  onDoubleClick={() => crud.openEdit(h)}
                  className={rowClass(sel?.id === h.id, i)}
                >
                  <Td mono className="font-bold text-[#0b4f9c]">{h.code}</Td>
                  <Td>{h.name}</Td>
                  <Td className="text-gray-600">{HEAD_TYPE_LABEL[h.headType]}</Td>
                  <Td>{deptName(h.departmentId)}</Td>
                  <Td className="text-gray-600">{ccLabel(h.costCenterId)}</Td>
                  <Td>
                    {h.isActive ? <span className="text-green-700">Active</span> : <span className="text-gray-400">Inactive</span>}
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
          <ListPlaceholder
            noCompany={crud.noCompany}
            isLoading={crud.isLoading}
            isEmpty={!crud.isLoading && rows.length === 0}
            emptyText="No budget heads yet. Click New to add one (e.g. Salaries, Travel, IT Hardware)."
          />
        </div>

        <div className="w-[320px] shrink-0 border-l border-[#d4d0c8] bg-white p-3 overflow-auto">
          <PaneTitle>
            {crud.mode === 'new' ? 'New Budget Head' : crud.mode === 'edit' ? `Edit — ${sel?.code}` : 'Details'}
          </PaneTitle>

          {!isForm && !sel && (
            <div className="text-[10.5px] text-gray-400 mt-6 text-center">Select a budget head, or click New.</div>
          )}

          {!isForm && sel && (
            <>
              <FieldRow label="Head Code"><span className="font-mono font-bold">{sel.code}</span></FieldRow>
              <FieldRow label="Head Name">{sel.name}</FieldRow>
              <FieldRow label="Type">{HEAD_TYPE_LABEL[sel.headType]}</FieldRow>
              <FieldRow label="Department">{deptName(sel.departmentId)}</FieldRow>
              <FieldRow label="Cost Center">{ccLabel(sel.costCenterId)}</FieldRow>
              <FieldRow label="Description">{sel.description || '—'}</FieldRow>
              <FieldRow label="Status">{sel.isActive ? 'Active' : 'Inactive'}</FieldRow>
              <div className="mt-3">
                <YellowBtn onClick={() => crud.openEdit(sel)}>Edit</YellowBtn>
              </div>
            </>
          )}

          {isForm && (
            <>
              <FieldRow label="Head Code" required>
                <ClassicInput
                  value={form.code}
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                  className="w-full uppercase font-mono"
                  autoFocus
                />
              </FieldRow>
              <FieldRow label="Head Name" required>
                <ClassicInput
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full"
                />
              </FieldRow>
              <FieldRow label="Type">
                <ClassicSel
                  value={form.headType}
                  onChange={(e) => setForm((f) => ({ ...f, headType: e.target.value as BudgetHeadType }))}
                  className="w-full"
                >
                  {(Object.keys(HEAD_TYPE_LABEL) as BudgetHeadType[]).map((t) => (
                    <option key={t} value={t}>{HEAD_TYPE_LABEL[t]}</option>
                  ))}
                </ClassicSel>
              </FieldRow>
              <FieldRow label="Department" required>
                <ClassicSel
                  value={form.departmentId}
                  onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value }))}
                  className="w-full"
                >
                  <option value="">— Select —</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </ClassicSel>
              </FieldRow>
              <FieldRow label="Cost Center">
                <ClassicSel
                  value={form.costCenterId}
                  onChange={(e) => setForm((f) => ({ ...f, costCenterId: e.target.value }))}
                  className="w-full"
                >
                  <option value="">— None —</option>
                  {costCenters.filter((c) => c.isActive).map((c) => (
                    <option key={c.id} value={c.id}>{c.code} - {c.name}</option>
                  ))}
                </ClassicSel>
              </FieldRow>
              <FieldRow label="Description">
                <ClassicInput
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full"
                />
              </FieldRow>
              <FieldRow label="Active">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                />
              </FieldRow>
              <div className="flex gap-2 mt-4">
                <YellowBtn onClick={handleSave} disabled={crud.isBusy}>
                  {crud.isBusy ? 'Saving…' : crud.mode === 'new' ? 'Add' : 'Update'}
                </YellowBtn>
                <GreyBtn onClick={crud.cancel}>Cancel</GreyBtn>
              </div>
            </>
          )}
        </div>
      </div>
    </ClassicWindow>
  );
};
