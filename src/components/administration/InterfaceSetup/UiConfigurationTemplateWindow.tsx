import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LayoutTemplate, ChevronDown, ChevronRight } from 'lucide-react';
import { useCrudResource } from '../../../hooks/useCrudResource';
import { useLookup, firstError } from '../../../hooks/useLookup';
import { useAuth } from '../../../context/AuthContext';
import { UI_TEMPLATE_ELEMENTS } from '../../../hooks/useUiConfig';
import { uiTemplatesApi, type UiTemplate, type UiTemplatePayload, type UiWindowSettings } from '../../../api/setup.api';
import { usersApi, type User } from '../../../api/users.api';
import { userGroupsApi, type UserGroup } from '../../../api/administration.api';
import { ClassicWindow, CrudToolbar, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicInput, FieldRow, YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';
import { RecordList, DetailPane, CheckList } from '../../ui/RecordList';

interface UiConfigurationTemplateWindowProps {
  windowState: WindowState;
  onClose: () => void;
  onUpdateState: (s: Partial<WindowState>) => void;
  onFocus: () => void;
}

type Windows = Record<string, UiWindowSettings>;
type Kind = keyof UiWindowSettings;
type Tab = 'windows' | 'users' | 'groups';

const KINDS: { kind: Kind; source: 'fields' | 'columns' | 'tabs'; label: string }[] = [
  { kind: 'hiddenFields', source: 'fields', label: 'Fields' },
  { kind: 'hiddenColumns', source: 'columns', label: 'Table columns' },
  { kind: 'hiddenTabs', source: 'tabs', label: 'Tabs' },
];

const emptySettings = (): UiWindowSettings => ({ hiddenFields: [], hiddenTabs: [], hiddenColumns: [] });
const hiddenCount = (w?: UiWindowSettings) => (w ? w.hiddenFields.length + w.hiddenTabs.length + w.hiddenColumns.length : 0);

/** Keeps only the windows and elements this version knows, and drops windows with nothing hidden. */
function cleanWindows(windows: Windows): Windows {
  const out: Windows = {};
  for (const [id, el] of Object.entries(UI_TEMPLATE_ELEMENTS)) {
    const w = windows[id];
    if (!w) continue;
    const keep = (list: string[], allowed: { id: string }[]) => list.filter((x) => allowed.some((a) => a.id === x));
    const next = {
      hiddenFields: keep(w.hiddenFields ?? [], el.fields),
      hiddenColumns: keep(w.hiddenColumns ?? [], el.columns),
      hiddenTabs: keep(w.hiddenTabs ?? [], el.tabs),
    };
    if (hiddenCount(next)) out[id] = next;
  }
  return out;
}

const emptyForm = () => ({ name: '', description: '', windows: {} as Windows });

export const UiConfigurationTemplateWindow: React.FC<UiConfigurationTemplateWindowProps> = ({
  windowState, onClose, onUpdateState, onFocus,
}) => {
  const { activeCompanyId } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [tab, setTab] = useState<Tab>('windows');
  const [open, setOpen] = useState<string | null>(null);
  const [assignUsers, setAssignUsers] = useState<string[]>([]);
  const [assignGroups, setAssignGroups] = useState<string[]>([]);
  const [assignNote, setAssignNote] = useState('');

  const crud = useCrudResource<UiTemplate, UiTemplatePayload>('ui-templates', uiTemplatesApi, { label: (t) => t.name });
  const users = useLookup<User>('users', () => usersApi.getAll(activeCompanyId ?? undefined));
  const groups = useLookup<UserGroup>('user-groups', () => userGroupsApi.getAll());
  const t = crud.selected;

  useEffect(() => {
    if (crud.mode === 'new') setForm(emptyForm());
    else if (crud.mode === 'edit' && t) setForm({ name: t.name, description: t.description ?? '', windows: cleanWindows(t.config?.windows ?? {}) });
    if (crud.mode !== 'view') setTab('windows');
  }, [crud.mode, t]);

  useEffect(() => {
    setAssignUsers(t?.users?.map((u) => u.id) ?? []);
    setAssignGroups(t?.userGroups?.map((g) => g.id) ?? []);
    setAssignNote('');
  }, [t]);

  // Which template each user and group is on now, to show what an assignment moves.
  const currentOf = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of crud.rows) {
      for (const u of row.users ?? []) map.set(u.id, row.name);
      for (const g of row.userGroups ?? []) map.set(g.id, row.name);
    }
    return map;
  }, [crud.rows]);

  const assign = useMutation({
    mutationFn: () => uiTemplatesApi.assign(t!.id, assignUsers, assignGroups),
    onSuccess: (row) => {
      crud.select(row);
      void qc.invalidateQueries({ queryKey: ['ui-templates'] });
      void qc.invalidateQueries({ queryKey: ['me'] });
      setAssignNote('Assignments saved. Users see the change the next time they open the window.');
    },
    onError: () => setAssignNote(''),
  });

  const toggle = (windowId: string, kind: Kind, id: string) =>
    setForm((s) => {
      const w = s.windows[windowId] ?? emptySettings();
      const list = w[kind].includes(id) ? w[kind].filter((x) => x !== id) : [...w[kind], id];
      return { ...s, windows: { ...s.windows, [windowId]: { ...w, [kind]: list } } };
    });

  const save = () => {
    if (!form.name.trim()) { crud.setError('Name is required.'); return; }
    crud.save({ name: form.name.trim(), description: form.description.trim(), config: { windows: cleanWindows(form.windows) } });
  };

  const isForm = crud.mode === 'new' || crud.mode === 'edit';
  const shown: Windows = isForm ? form.windows : cleanWindows(t?.config?.windows ?? {});
  const assignError = assign.error instanceof Error ? assign.error.message : '';

  const windowList = (editable: boolean) => (
    <div className="border border-[#d4d0c8] bg-white max-h-[300px] overflow-auto">
      {Object.entries(UI_TEMPLATE_ELEMENTS).map(([id, el]) => {
        const w = shown[id];
        const expanded = open === id;
        return (
          <div key={id} className="border-b border-gray-200 last:border-b-0">
            <button
              type="button"
              onClick={() => setOpen(expanded ? null : id)}
              className="w-full flex items-center gap-1 px-1.5 py-0.5 text-[10.5px] hover:bg-blue-50/50 text-left"
            >
              {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
              <span className="flex-1">{el.title}</span>
              <span className="text-gray-500">{hiddenCount(w) ? `${hiddenCount(w)} hidden` : 'nothing hidden'}</span>
            </button>
            {expanded && (
              <div className="pl-5 pb-1">
                {KINDS.filter((k) => el[k.source].length).map((k) => (
                  <div key={k.kind} className="mb-0.5">
                    <div className="text-[10px] text-gray-500">{k.label}</div>
                    {el[k.source].map((x) => (
                      <label key={x.id} className="flex items-center gap-1.5 text-[10.5px]">
                        <input
                          type="checkbox"
                          disabled={!editable}
                          checked={!!w?.[k.kind].includes(x.id)}
                          onChange={() => toggle(id, k.kind, x.id)}
                        />
                        Hide {x.label}
                      </label>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <ClassicWindow
      title="UI Configuration Template"
      icon={<LayoutTemplate className="w-3.5 h-3.5 text-gray-600" />}
      windowState={windowState}
      onClose={onClose}
      onUpdateState={onUpdateState}
      onFocus={onFocus}
      minWidth={860}
      minHeight={500}
      toolbar={
        <>
          <CrudToolbar
            onNew={crud.openNew}
            onEdit={() => t && crud.openEdit(t)}
            onDelete={() => crud.remove()}
            onRefresh={crud.refetch}
            canEdit={!!t}
            canDelete={!!t}
            isFetching={crud.isFetching}
            isBusy={crud.isBusy || assign.isPending}
          />
          <StatusNote error={crud.error || assignError || firstError(users.error, groups.error)} status={crud.status || assignNote} />
        </>
      }
      footer={<span>A user's own template wins over their groups'. In several groups, the group first by name counts. Only the windows listed can apply a template.</span>}
    >
      <div className="flex flex-1 min-h-0">
        <RecordList
          rows={crud.rows}
          selectedId={t?.id}
          onSelect={crud.select}
          onOpen={crud.openEdit}
          isLoading={crud.isLoading}
          noCompany={crud.noCompany}
          emptyText="No templates yet. Click New to hide fields, columns or tabs for a group of users."
          columns={[
            { header: 'Name', render: (r) => r.name },
            { header: 'Windows', align: 'right', render: (r) => Object.keys(cleanWindows(r.config?.windows ?? {})).length },
            { header: 'Users', align: 'right', render: (r) => r.users?.length ?? 0 },
            { header: 'Groups', align: 'right', render: (r) => r.userGroups?.length ?? 0 },
          ]}
        />
        <DetailPane width={440} title={crud.mode === 'new' ? 'New Template' : crud.mode === 'edit' ? `Edit — ${t?.name}` : 'Details'}>
          {!isForm && !t && <div className="text-[10.5px] text-gray-400 mt-6 text-center">Select a template, or click New.</div>}
          {isForm && (
            <>
              <FieldRow label="Name" required>
                <ClassicInput value={form.name} maxLength={100} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} className="w-full" autoFocus />
              </FieldRow>
              <FieldRow label="Description">
                <ClassicInput value={form.description} maxLength={500} onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))} className="w-full" />
              </FieldRow>
              <div className="text-[10.5px] font-bold mt-2 mb-1">What this template hides</div>
              {windowList(true)}
              <div className="text-[10px] text-gray-500 mt-1">Fields a record needs to be saved are never offered.</div>
              <div className="flex gap-2 mt-3">
                <YellowBtn onClick={save} disabled={crud.isBusy}>{crud.isBusy ? 'Saving…' : 'Save'}</YellowBtn>
                <GreyBtn onClick={crud.cancel}>Cancel</GreyBtn>
              </div>
              {crud.mode === 'new' && <div className="text-[10px] text-gray-500 mt-2">Save the template, then assign it to users and groups.</div>}
            </>
          )}
          {!isForm && t && (
            <>
              <FieldRow label="Name">{t.name}</FieldRow>
              <FieldRow label="Description">{t.description || '—'}</FieldRow>
              <div className="flex gap-0.5 mt-2 border-b border-gray-300">
                {([['windows', 'Windows'], ['users', 'Assigned Users'], ['groups', 'Assigned Groups']] as [Tab, string][]).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={`px-2 py-0.5 text-[10.5px] border border-b-0 border-gray-300 ${tab === id ? 'bg-white font-bold' : 'bg-[#e8e8e8]'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="pt-1.5">
                {tab === 'windows' && windowList(false)}
                {tab === 'users' && (
                  <CheckList
                    items={users.items.filter((u) => u.isActive || assignUsers.includes(u.id))}
                    selected={assignUsers}
                    onChange={setAssignUsers}
                    label={(u) => {
                      const now = currentOf.get(u.id);
                      return <>{u.name} <span className="text-gray-500">{u.email}{now && now !== t.name ? ` · now ${now}` : ''}</span></>;
                    }}
                    height={240}
                  />
                )}
                {tab === 'groups' && (
                  <CheckList
                    items={groups.items.filter((g) => g.isActive || assignGroups.includes(g.id))}
                    selected={assignGroups}
                    onChange={setAssignGroups}
                    label={(g) => {
                      const now = currentOf.get(g.id);
                      return <>{g.name} <span className="text-gray-500">{g.code}{now && now !== t.name ? ` · now ${now}` : ''}</span></>;
                    }}
                    height={240}
                  />
                )}
                {tab !== 'windows' && (
                  <>
                    <div className="text-[10px] text-gray-500 mt-1">Each user and group has one template. Ticking one that is on another template moves it here.</div>
                    <div className="mt-2">
                      <YellowBtn onClick={() => assign.mutate()} disabled={assign.isPending}>
                        {assign.isPending ? 'Saving…' : 'Save Assignments'}
                      </YellowBtn>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </DetailPane>
      </div>
    </ClassicWindow>
  );
};
