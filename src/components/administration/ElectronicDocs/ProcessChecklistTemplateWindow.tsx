import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ListChecks, ArrowUp, ArrowDown, Trash2 } from 'lucide-react';
import { useCrudResource } from '../../../hooks/useCrudResource';
import { useUiConfig } from '../../../hooks/useUiConfig';
import { useAuth } from '../../../context/AuthContext';
import {
  checklistTemplatesApi, type ChecklistItem, type ChecklistTemplate, type ChecklistTemplatePayload,
} from '../../../api/setup.api';
import { ClassicWindow, CrudToolbar, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicInput, FieldRow, YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';
import { RecordList, DetailPane, ActiveBadge } from '../../ui/RecordList';

interface ProcessChecklistTemplateWindowProps {
  show: boolean;
  onClose: () => void;
  windowState: WindowState;
  setWindowState: React.Dispatch<React.SetStateAction<WindowState>>;
}

interface ItemRow {
  title: string;
  category: string;
  assigneeRole: string;
  daysFromStart: string;
}

const MAX_ITEMS = 200;
const emptyItem = (): ItemRow => ({ title: '', category: '', assigneeRole: '', daysFromStart: '' });
const emptyForm = () => ({ name: '', description: '', isActive: true, items: [emptyItem()] });

const toRow = (i: ChecklistItem): ItemRow => ({
  title: i.title,
  category: i.category ?? '',
  assigneeRole: i.assigneeRole ?? '',
  daysFromStart: i.daysFromStart == null ? '' : String(i.daysFromStart),
});

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
}

/** The problem the server would report, caught before sending. */
function check(form: ReturnType<typeof emptyForm>): string {
  if (!form.name.trim()) return 'Name is required.';
  const used = (i: ItemRow) => !!(i.title.trim() || i.category.trim() || i.assigneeRole.trim() || i.daysFromStart.trim());
  if (!form.items.some(used)) return 'Add at least one step.';
  for (const [n, i] of form.items.entries()) {
    if (!used(i)) continue;
    if (!i.title.trim()) return `Step ${n + 1} needs a title.`;
    const day = i.daysFromStart.trim();
    if (day !== '' && (!/^\d{1,4}$/.test(day) || Number(day) > 3650)) return `Step ${n + 1}: the day must be a whole number from 0 to 3650.`;
  }
  return '';
}

export const ProcessChecklistTemplateWindow: React.FC<ProcessChecklistTemplateWindowProps> = ({
  show, onClose, windowState, setWindowState,
}) => {
  const { activeCompanyId } = useAuth();
  const ui = useUiConfig('administration.checklist_templates');
  const showCol = (id: string) => !ui.hiddenColumns.includes(id);
  const [form, setForm] = useState(emptyForm);
  const crud = useCrudResource<ChecklistTemplate, ChecklistTemplatePayload>('checklist-templates', checklistTemplatesApi, {
    label: (t) => t.name,
  });
  const f = crud.selected;

  // The list only carries a step count; the steps come with the single template.
  const detail = useQuery({
    queryKey: ['checklist-templates', activeCompanyId, 'one', f?.id],
    queryFn: () => checklistTemplatesApi.getOne(f!.id),
    enabled: !!f && !!activeCompanyId,
  });
  const full = detail.data && detail.data.id === f?.id ? detail.data : null;

  useEffect(() => {
    if (crud.mode === 'new') setForm(emptyForm());
    else if (crud.mode === 'edit' && full) {
      const items = (full.items ?? []).map(toRow);
      setForm({
        name: full.name,
        description: full.description ?? '',
        isActive: full.isActive,
        items: items.length ? items : [emptyItem()],
      });
    }
  }, [crud.mode, full]);

  const setItem = (i: number, patch: Partial<ItemRow>) =>
    setForm((s) => ({ ...s, items: s.items.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));

  const save = () => {
    const problem = check(form);
    if (problem) { crud.setError(problem); return; }
    const items: ChecklistItem[] = form.items
      .filter((i) => i.title.trim())
      .map((i, idx) => ({
        title: i.title.trim(),
        category: i.category.trim() || undefined,
        assigneeRole: i.assigneeRole.trim() || undefined,
        daysFromStart: i.daysFromStart.trim() === '' ? undefined : Number(i.daysFromStart.trim()),
        ordering: idx,
      }));
    crud.save({
      name: form.name.trim(),
      description: form.description.trim(),
      isActive: form.isActive,
      items,
    });
  };

  const isForm = crud.mode === 'new' || crud.mode === 'edit';
  const waitingForSteps = crud.mode === 'edit' && !full;

  return (
    <ClassicWindow
      title="Process Checklist Template"
      icon={<ListChecks className="w-3.5 h-3.5 text-gray-600" />}
      show={show}
      onClose={onClose}
      windowState={windowState}
      setWindowState={setWindowState}
      minWidth={900}
      minHeight={460}
      toolbar={
        <>
          <CrudToolbar
            onNew={crud.openNew}
            onEdit={() => f && crud.openEdit(f)}
            onDelete={() => crud.remove()}
            onRefresh={crud.refetch}
            canEdit={!!f}
            canDelete={!!f}
            isFetching={crud.isFetching}
            isBusy={crud.isBusy}
          />
          <StatusNote error={crud.error || (detail.error instanceof Error ? `Could not load the steps: ${detail.error.message}` : '')} status={crud.status} />
        </>
      }
      footer={<span>{crud.rows.length} checklist template{crud.rows.length === 1 ? '' : 's'}. Onboarding checklists are kept in HR → Onboarding.</span>}
    >
      <div className="flex flex-1 min-h-0">
        <RecordList
          rows={crud.rows}
          selectedId={f?.id}
          onSelect={crud.select}
          onOpen={crud.openEdit}
          isLoading={crud.isLoading}
          noCompany={crud.noCompany}
          emptyText="No checklist templates yet. Click New to list the steps of a process."
          columns={[
            { header: 'Name', render: (r) => r.name },
            { header: 'Steps', align: 'right', render: (r) => r._count?.items ?? r.items?.length ?? 0 },
            { header: 'Status', render: (r) => <ActiveBadge active={r.isActive} /> },
          ]}
        />
        <DetailPane width={520} title={crud.mode === 'new' ? 'New Checklist Template' : crud.mode === 'edit' ? `Edit — ${f?.name}` : 'Details'}>
          {!isForm && !f && <div className="text-[10.5px] text-gray-400 mt-6 text-center">Select a template, or click New.</div>}
          {!isForm && f && (
            <>
              <FieldRow label="Name">{f.name}</FieldRow>
              {ui.showField('description') && <FieldRow label="Description">{f.description || '—'}</FieldRow>}
              <FieldRow label="Status"><ActiveBadge active={f.isActive} /></FieldRow>
              <div className="text-[10.5px] font-bold mt-2 mb-1">Steps</div>
              {detail.isLoading && <div className="text-[10.5px] text-gray-400">Loading…</div>}
              {full && (
                <table className="w-full text-[10.5px] border-collapse">
                  <thead>
                    <tr className="bg-[#e8e8e8] text-left">
                      <th className="px-1 border border-gray-300 w-[24px]">#</th>
                      <th className="px-1 border border-gray-300">Step</th>
                      {showCol('category') && <th className="px-1 border border-gray-300">Category</th>}
                      {showCol('assigneeRole') && <th className="px-1 border border-gray-300">Assignee Role</th>}
                      {showCol('daysFromStart') && <th className="px-1 border border-gray-300 text-right">Day</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {(full.items ?? []).map((i, n) => (
                      <tr key={i.id ?? n}>
                        <td className="px-1 border border-gray-200 text-gray-500">{n + 1}</td>
                        <td className="px-1 border border-gray-200">{i.title}</td>
                        {showCol('category') && <td className="px-1 border border-gray-200">{i.category ?? ''}</td>}
                        {showCol('assigneeRole') && <td className="px-1 border border-gray-200">{i.assigneeRole ?? ''}</td>}
                        {showCol('daysFromStart') && <td className="px-1 border border-gray-200 text-right">{i.daysFromStart ?? ''}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
          {isForm && waitingForSteps && <div className="text-[10.5px] text-gray-400 mt-6 text-center">Loading the steps…</div>}
          {isForm && !waitingForSteps && (
            <>
              <FieldRow label="Name" required>
                <ClassicInput value={form.name} maxLength={100} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} className="w-full" autoFocus />
              </FieldRow>
              {ui.showField('description') && (
                <FieldRow label="Description">
                  <ClassicInput value={form.description} maxLength={500} onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))} className="w-full" />
                </FieldRow>
              )}
              <FieldRow label="Active">
                <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((s) => ({ ...s, isActive: e.target.checked }))} />
              </FieldRow>

              <div className="text-[10.5px] font-bold mt-2 mb-1">Steps</div>
              <div className="flex gap-1 text-[10px] text-gray-500 mb-0.5 pl-[22px]">
                <span className="flex-1">Step</span>
                {showCol('category') && <span className="w-[80px]">Category</span>}
                {showCol('assigneeRole') && <span className="w-[80px]">Assignee Role</span>}
                {showCol('daysFromStart') && <span className="w-[44px]">Day</span>}
                <span className="w-[48px]" />
              </div>
              <div className="max-h-[220px] overflow-auto">
                {form.items.map((x, i) => (
                  <div key={i} className="flex items-center gap-1 mb-1">
                    <span className="w-[18px] text-right text-[10px] text-gray-500">{i + 1}</span>
                    <ClassicInput value={x.title} maxLength={200} placeholder="What has to be done" onChange={(e) => setItem(i, { title: e.target.value })} className="flex-1 min-w-0" />
                    {showCol('category') && (
                      <ClassicInput value={x.category} maxLength={50} onChange={(e) => setItem(i, { category: e.target.value })} className="w-[80px]" />
                    )}
                    {showCol('assigneeRole') && (
                      <ClassicInput value={x.assigneeRole} maxLength={50} onChange={(e) => setItem(i, { assigneeRole: e.target.value })} className="w-[80px]" />
                    )}
                    {showCol('daysFromStart') && (
                      <ClassicInput
                        value={x.daysFromStart} maxLength={4} inputMode="numeric"
                        onChange={(e) => setItem(i, { daysFromStart: e.target.value.replace(/\D/g, '') })}
                        className="w-[44px] text-right"
                      />
                    )}
                    <button type="button" title="Move up" disabled={i === 0} onClick={() => setForm((s) => ({ ...s, items: move(s.items, i, i - 1) }))} className="text-gray-500 hover:text-black disabled:opacity-30">
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button type="button" title="Move down" disabled={i === form.items.length - 1} onClick={() => setForm((s) => ({ ...s, items: move(s.items, i, i + 1) }))} className="text-gray-500 hover:text-black disabled:opacity-30">
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button type="button" title="Remove this step" disabled={form.items.length === 1} onClick={() => setForm((s) => ({ ...s, items: s.items.filter((_, j) => j !== i) }))} className="text-gray-500 hover:text-red-700 disabled:opacity-30">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
              <GreyBtn onClick={() => setForm((s) => ({ ...s, items: [...s.items, emptyItem()] }))} disabled={form.items.length >= MAX_ITEMS}>
                Add step
              </GreyBtn>
              <div className="text-[10px] text-gray-500 mt-1">Day is counted from the day the process starts. Empty rows are left out.</div>
              <div className="flex gap-2 mt-3">
                <YellowBtn onClick={save} disabled={crud.isBusy}>{crud.isBusy ? 'Saving…' : 'Save'}</YellowBtn>
                <GreyBtn onClick={crud.cancel}>Cancel</GreyBtn>
              </div>
            </>
          )}
        </DetailPane>
      </div>
    </ClassicWindow>
  );
};
