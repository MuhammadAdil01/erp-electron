import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Search } from 'lucide-react';
import { useCrudResource } from '../../../../hooks/useCrudResource';
import { createCrudApi } from '../../../../api/crud';
import type { Department } from '../../../../api/departments.api';
import { budgetHeadsApi } from '../../../../api/budgetSetupLocal.api';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../../context/AuthContext';
import { ClassicWindow, CrudToolbar, StatusNote, ListPlaceholder, type WindowState } from '../../../ui/ClassicWindow';
import { ClassicInput, FieldRow, YellowBtn, GreyBtn } from '../../../ui/ClassicERPUI';
import type { WindowType } from '../../../../types/window';
import { Th, Td, rowClass, PaneTitle } from './BudgetSetupUI';

interface Props {
  windowState: WindowState;
  onClose: () => void;
  onUpdateState: (s: Partial<WindowState>) => void;
  onFocus: () => void;
  onOpenWindow?: (type: WindowType, title?: string) => void;
}

type DepartmentPayload = { name: string; description?: string };
const departmentsCrud = createCrudApi<Department, DepartmentPayload>('/departments');
const emptyForm = { name: '', description: '' };

export const DepartmentsSetupWindow: React.FC<Props> = ({
  windowState, onClose, onUpdateState, onFocus, onOpenWindow,
}) => {
  const { activeCompanyId } = useAuth();
  const [form, setForm] = useState(emptyForm);
  const [filter, setFilter] = useState('');
  const crud = useCrudResource<Department, DepartmentPayload>('departments', departmentsCrud, {
    label: (d) => d.name,
  });

  const { data: heads = [] } = useQuery({
    queryKey: ['budget-heads', activeCompanyId, 'lookup'],
    queryFn: () => budgetHeadsApi.getAll(),
    enabled: !!activeCompanyId,
  });

  useEffect(() => {
    if (crud.mode === 'new') setForm(emptyForm);
    else if (crud.mode === 'edit' && crud.selected) {
      setForm({ name: crud.selected.name, description: crud.selected.description ?? '' });
    }
  }, [crud.mode, crud.selected]);

  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const sorted = [...crud.rows].sort((a, b) => a.name.localeCompare(b.name));
    return q ? sorted.filter((d) => `${d.name} ${d.description ?? ''}`.toLowerCase().includes(q)) : sorted;
  }, [crud.rows, filter]);

  const headCount = (id: string) => heads.filter((h) => h.departmentId === id).length;

  const handleSave = () => {
    if (!form.name.trim()) {
      crud.setError('Department name is required.');
      return;
    }
    const dupe = crud.rows.find(
      (d) => d.name.trim().toLowerCase() === form.name.trim().toLowerCase() && d.id !== crud.selected?.id,
    );
    if (dupe && crud.mode === 'new') {
      crud.setError(`A department named "${dupe.name}" already exists.`);
      return;
    }
    crud.save({ name: form.name.trim(), description: form.description.trim() || undefined });
  };

  const isForm = crud.mode === 'new' || crud.mode === 'edit';

  return (
    <ClassicWindow
      title="Departments - Setup"
      icon={<Building2 className="w-3.5 h-3.5 text-gray-600" />}
      accent="#f39c12"
      windowState={windowState}
      onClose={onClose}
      onFocus={onFocus}
      onUpdateState={onUpdateState}
      minWidth={640}
      minHeight={400}
      toolbar={
        <>
          <CrudToolbar
            onNew={crud.openNew}
            onEdit={() => crud.selected && crud.openEdit(crud.selected)}
            onDelete={() => crud.remove()}
            onRefresh={crud.refetch}
            canEdit={!!crud.selected}
            canDelete={!!crud.selected}
            isFetching={crud.isFetching}
            isBusy={crud.isBusy}
            extra={
              <div className="flex items-center gap-1 ml-2">
                <Search className="w-3 h-3 text-gray-500" />
                <ClassicInput
                  placeholder="Find"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  className="w-36"
                />
              </div>
            }
          />
          <StatusNote error={crud.error} status={crud.status} />
        </>
      }
      footer={
        <>
          <span>{crud.rows.length} department{crud.rows.length === 1 ? '' : 's'}</span>
          <button
            className="underline text-blue-700 hover:text-blue-900"
            onClick={() => onOpenWindow?.('budgetHeads')}
          >
            Budget Heads →
          </button>
        </>
      }
    >
      <div className="flex flex-1 min-h-0">
        <div className="flex-1 bg-white overflow-auto custom-scrollbar min-w-0">
          <table className="w-full border-collapse text-[10.5px]">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#f0f0f0] border-b border-[#d4d0c8]">
                <Th className="w-10">#</Th>
                <Th>Department Name</Th>
                <Th>Description</Th>
                <Th right>Budget Heads</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d, i) => (
                <tr
                  key={d.id}
                  onClick={() => crud.select(d)}
                  onDoubleClick={() => crud.openEdit(d)}
                  className={rowClass(crud.selected?.id === d.id, i)}
                >
                  <Td className="text-gray-500 bg-[#f7f7f7]">{i + 1}</Td>
                  <Td className="font-medium">{d.name}</Td>
                  <Td className="text-gray-600">{d.description || '—'}</Td>
                  <Td right className="text-gray-500">{headCount(d.id)}</Td>
                </tr>
              ))}
            </tbody>
          </table>
          <ListPlaceholder
            noCompany={crud.noCompany}
            isLoading={crud.isLoading}
            isEmpty={!crud.isLoading && rows.length === 0}
            emptyText={filter ? 'No department matches the filter.' : 'No departments yet. Click New to add one.'}
          />
        </div>

        <div className="w-[300px] shrink-0 border-l border-[#d4d0c8] bg-white p-3 overflow-auto">
          <PaneTitle>
            {crud.mode === 'new' ? 'New Department' : crud.mode === 'edit' ? `Edit — ${crud.selected?.name}` : 'Details'}
          </PaneTitle>

          {!isForm && !crud.selected && (
            <div className="text-[10.5px] text-gray-400 mt-6 text-center">Select a department, or click New.</div>
          )}

          {!isForm && crud.selected && (
            <>
              <FieldRow label="Name">{crud.selected.name}</FieldRow>
              <FieldRow label="Description">{crud.selected.description || '—'}</FieldRow>
              <FieldRow label="Budget Heads">{headCount(crud.selected.id)}</FieldRow>
              <div className="mt-3">
                <YellowBtn onClick={() => crud.openEdit(crud.selected!)}>Edit</YellowBtn>
              </div>
            </>
          )}

          {isForm && (
            <>
              <FieldRow label="Department Name" required>
                <ClassicInput
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full"
                  autoFocus
                />
              </FieldRow>
              <FieldRow label="Description">
                <ClassicInput
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full"
                />
              </FieldRow>
              <div className="flex gap-2 mt-4">
                <YellowBtn onClick={handleSave} disabled={crud.isBusy}>
                  {crud.isBusy ? 'Saving…' : crud.mode === 'new' ? 'Add' : 'Update'}
                </YellowBtn>
                <GreyBtn onClick={crud.cancel}>Cancel</GreyBtn>
              </div>
              <p className="mt-4 text-[10px] text-gray-500 leading-snug">
                Departments are shared with HR. Each department submits its own budget proposal for the year.
              </p>
            </>
          )}
        </div>
      </div>
    </ClassicWindow>
  );
};
