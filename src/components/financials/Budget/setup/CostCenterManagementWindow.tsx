import React, { useEffect, useMemo, useState } from 'react';
import { Network, Search } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useCrudResource } from '../../../../hooks/useCrudResource';
import { useAuth } from '../../../../context/AuthContext';
import { costCentersApi, dimensionsApi, type CostCenter } from '../../../../api/financials.api';
import { ClassicWindow, CrudToolbar, StatusNote, ListPlaceholder, type WindowState } from '../../../ui/ClassicWindow';
import { ClassicInput, ClassicSel, FieldRow, YellowBtn, GreyBtn } from '../../../ui/ClassicERPUI';
import type { WindowType } from '../../../../types/window';
import { Th, Td, rowClass, PaneTitle } from './BudgetSetupUI';

interface Props {
  windowState: WindowState;
  onClose: () => void;
  onUpdateState: (s: Partial<WindowState>) => void;
  onFocus: () => void;
  onOpenWindow?: (type: WindowType, title?: string) => void;
}

type CostCenterPayload = {
  dimensionId: string;
  code: string;
  name: string;
  parentId?: string;
  effectiveFrom?: string;
  effectiveTo?: string;
  isActive: boolean;
};

const emptyForm = {
  dimensionId: '', code: '', name: '', parentId: '', effectiveFrom: '', effectiveTo: '', isActive: true,
};

const day = (iso?: string | null) => (iso ? String(iso).slice(0, 10) : '');

export const CostCenterManagementWindow: React.FC<Props> = ({
  windowState, onClose, onUpdateState, onFocus, onOpenWindow,
}) => {
  const { activeCompanyId } = useAuth();
  const [form, setForm] = useState(emptyForm);
  const [dimFilter, setDimFilter] = useState('');
  const [filter, setFilter] = useState('');
  const [showInactive, setShowInactive] = useState(true);

  const crud = useCrudResource<CostCenter, CostCenterPayload>('cost-centers', costCentersApi, {
    label: (c) => `${c.code} - ${c.name}`,
  });

  const { data: dimensions = [] } = useQuery({
    queryKey: ['dimensions', activeCompanyId, 'lookup'],
    queryFn: () => dimensionsApi.getAll(),
    enabled: !!activeCompanyId,
  });
  const activeDims = useMemo(
    () => [...dimensions].filter((d) => d.isActive).sort((a, b) => a.dimensionNo - b.dimensionNo),
    [dimensions],
  );

  useEffect(() => {
    if (crud.mode === 'new') {
      setForm({ ...emptyForm, dimensionId: dimFilter || activeDims[0]?.id || '' });
    } else if (crud.mode === 'edit' && crud.selected) {
      const c = crud.selected;
      setForm({
        dimensionId: c.dimensionId,
        code: c.code,
        name: c.name,
        parentId: c.parentId ?? '',
        effectiveFrom: day(c.effectiveFrom),
        effectiveTo: day(c.effectiveTo),
        isActive: c.isActive,
      });
    }
    // activeDims/dimFilter only seed a new record's default.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [crud.mode, crud.selected]);

  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return [...crud.rows]
      .filter((c) => !dimFilter || c.dimensionId === dimFilter)
      .filter((c) => showInactive || c.isActive)
      .filter((c) => !q || `${c.code} ${c.name}`.toLowerCase().includes(q))
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [crud.rows, dimFilter, filter, showInactive]);

  const byId = useMemo(() => new Map(crud.rows.map((c) => [c.id, c])), [crud.rows]);
  const dimName = (id: string) => {
    const d = dimensions.find((x) => x.id === id);
    return d ? `${d.dimensionNo} - ${d.name}` : '—';
  };

  // A parent must sit in the same dimension and cannot be the record itself.
  const parentOptions = crud.rows.filter(
    (c) => c.dimensionId === form.dimensionId && c.id !== crud.selected?.id,
  );

  const handleSave = () => {
    if (!form.dimensionId) return crud.setError('Choose a dimension.');
    if (!form.code.trim() || !form.name.trim()) return crud.setError('Cost center code and name are required.');
    if (form.effectiveFrom && form.effectiveTo && form.effectiveTo < form.effectiveFrom) {
      return crud.setError('Effective To cannot be before Effective From.');
    }
    const code = form.code.trim().toUpperCase();
    if (crud.mode === 'new' && crud.rows.some((c) => c.code.toUpperCase() === code)) {
      return crud.setError(`Cost center code "${code}" already exists.`);
    }
    crud.save({
      dimensionId: form.dimensionId,
      code,
      name: form.name.trim(),
      parentId: form.parentId || undefined,
      effectiveFrom: form.effectiveFrom || undefined,
      effectiveTo: form.effectiveTo || undefined,
      isActive: form.isActive,
    });
  };

  const isForm = crud.mode === 'new' || crud.mode === 'edit';
  const sel = crud.selected;

  return (
    <ClassicWindow
      title="Cost Center Management"
      icon={<Network className="w-3.5 h-3.5 text-gray-600" />}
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
                <span className="text-[10.5px] text-gray-600">Dimension</span>
                <ClassicSel value={dimFilter} onChange={(e) => setDimFilter(e.target.value)} className="w-36">
                  <option value="">All</option>
                  {activeDims.map((d) => (
                    <option key={d.id} value={d.id}>{d.dimensionNo} - {d.name}</option>
                  ))}
                </ClassicSel>
                <Search className="w-3 h-3 text-gray-500" />
                <ClassicInput
                  placeholder="Find code / name"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  className="w-32"
                />
                <label className="flex items-center gap-1 text-[10.5px] text-gray-600">
                  <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
                  Show inactive
                </label>
              </div>
            }
          />
          <StatusNote error={crud.error} status={crud.status} />
        </>
      }
      footer={
        <>
          <span>{rows.length} of {crud.rows.length} cost center{crud.rows.length === 1 ? '' : 's'}</span>
          <button
            className="underline text-blue-700 hover:text-blue-900"
            onClick={() => onOpenWindow?.('dimensions')}
          >
            Dimensions setup
          </button>
        </>
      }
    >
      <div className="flex flex-1 min-h-0">
        <div className="flex-1 bg-white overflow-auto custom-scrollbar min-w-0">
          <table className="w-full border-collapse text-[10.5px]">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#f0f0f0] border-b border-[#d4d0c8]">
                <Th>Cost Center</Th>
                <Th>Name</Th>
                <Th>Dimension</Th>
                <Th>Parent</Th>
                <Th>Effective From</Th>
                <Th>Effective To</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c, i) => (
                <tr
                  key={c.id}
                  onClick={() => crud.select(c)}
                  onDoubleClick={() => crud.openEdit(c)}
                  className={rowClass(sel?.id === c.id, i)}
                >
                  <Td mono className="font-bold text-[#0b4f9c]">{c.code}</Td>
                  <Td>{c.name}</Td>
                  <Td className="text-gray-600">{c.dimension ? `${c.dimension.dimensionNo} - ${c.dimension.name}` : dimName(c.dimensionId)}</Td>
                  <Td mono className="text-gray-600">{c.parentId ? byId.get(c.parentId)?.code ?? '—' : '—'}</Td>
                  <Td>{day(c.effectiveFrom) || '—'}</Td>
                  <Td>{day(c.effectiveTo) || '—'}</Td>
                  <Td>
                    {c.isActive ? <span className="text-green-700">Active</span> : <span className="text-gray-400">Inactive</span>}
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
          <ListPlaceholder
            noCompany={crud.noCompany}
            isLoading={crud.isLoading}
            isEmpty={!crud.isLoading && rows.length === 0}
            emptyText={
              activeDims.length === 0
                ? 'No active dimension yet. Create one in Cost Accounting → Dimensions first.'
                : 'No cost centers match. Click New to add one.'
            }
          />
        </div>

        <div className="w-[320px] shrink-0 border-l border-[#d4d0c8] bg-white p-3 overflow-auto">
          <PaneTitle>
            {crud.mode === 'new' ? 'New Cost Center' : crud.mode === 'edit' ? `Edit — ${sel?.code}` : 'Details'}
          </PaneTitle>

          {!isForm && !sel && (
            <div className="text-[10.5px] text-gray-400 mt-6 text-center">Select a cost center, or click New.</div>
          )}

          {!isForm && sel && (
            <>
              <FieldRow label="Cost Center"><span className="font-mono font-bold">{sel.code}</span></FieldRow>
              <FieldRow label="Name">{sel.name}</FieldRow>
              <FieldRow label="Dimension">{dimName(sel.dimensionId)}</FieldRow>
              <FieldRow label="Parent">
                {sel.parentId ? `${byId.get(sel.parentId)?.code ?? ''} - ${byId.get(sel.parentId)?.name ?? ''}` : '—'}
              </FieldRow>
              <FieldRow label="Effective From">{day(sel.effectiveFrom) || '—'}</FieldRow>
              <FieldRow label="Effective To">{day(sel.effectiveTo) || '—'}</FieldRow>
              <FieldRow label="Status">{sel.isActive ? 'Active' : 'Inactive'}</FieldRow>
              <div className="mt-3">
                <YellowBtn onClick={() => crud.openEdit(sel)}>Edit</YellowBtn>
              </div>
            </>
          )}

          {isForm && (
            <>
              <FieldRow label="Dimension" required>
                <ClassicSel
                  value={form.dimensionId}
                  onChange={(e) => setForm((f) => ({ ...f, dimensionId: e.target.value, parentId: '' }))}
                  className="w-full"
                >
                  <option value="">— Select —</option>
                  {activeDims.map((d) => (
                    <option key={d.id} value={d.id}>{d.dimensionNo} - {d.name}</option>
                  ))}
                </ClassicSel>
              </FieldRow>
              <FieldRow label="Cost Center" required>
                <ClassicInput
                  value={form.code}
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                  className="w-full uppercase font-mono"
                  autoFocus
                />
              </FieldRow>
              <FieldRow label="Name" required>
                <ClassicInput
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full"
                />
              </FieldRow>
              <FieldRow label="Parent">
                <ClassicSel
                  value={form.parentId}
                  onChange={(e) => setForm((f) => ({ ...f, parentId: e.target.value }))}
                  className="w-full"
                >
                  <option value="">— None —</option>
                  {parentOptions.map((c) => (
                    <option key={c.id} value={c.id}>{c.code} - {c.name}</option>
                  ))}
                </ClassicSel>
              </FieldRow>
              <FieldRow label="Effective From">
                <ClassicInput
                  type="date"
                  value={form.effectiveFrom}
                  onChange={(e) => setForm((f) => ({ ...f, effectiveFrom: e.target.value }))}
                  className="w-full"
                />
              </FieldRow>
              <FieldRow label="Effective To">
                <ClassicInput
                  type="date"
                  value={form.effectiveTo}
                  onChange={(e) => setForm((f) => ({ ...f, effectiveTo: e.target.value }))}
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
