import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldHalf, ChevronDown, ChevronRight } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useLookup, firstError } from '../../../hooks/useLookup';
import {
  authorizationsApi,
  type AuthorizationLevel, type AuthorizationResource, type AuthorizationTree,
  type CustomAuthorization, type OverrideEntry, type PermissionScope, type SubjectType,
} from '../../../api/setup.api';
import { usersApi, type User } from '../../../api/users.api';
import { userGroupsApi, type UserGroup } from '../../../api/administration.api';
import { holdsPermission } from '../../layout/SidebarNav/menuVisibility';
import { ClassicWindow, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicInput, ClassicSel, YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';
import { moduleLabel, resourceLabel } from './authorizationLabels';

interface Props {
  windowState: WindowState;
  onClose: () => void;
  onUpdateState: (s: Partial<WindowState>) => void;
  onFocus: () => void;
  onOpenCreator: () => void;
}

interface Setting {
  level: AuthorizationLevel | null;
  scope: PermissionScope | null;
}
type Draft = Record<string, Setting>;

const LEVELS: { value: AuthorizationLevel | ''; label: string }[] = [
  { value: '', label: 'As inherited' },
  { value: 'FULL', label: 'Full Authorization' },
  { value: 'READ_ONLY', label: 'Read Only' },
  { value: 'NONE', label: 'No Authorization' },
];
const SCOPES: { value: PermissionScope | ''; label: string }[] = [
  { value: '', label: 'Up to yours' },
  { value: 'OWN', label: 'Own records' },
  { value: 'DEPARTMENT', label: 'Department' },
  { value: 'BRANCH', label: 'Branch' },
  { value: 'ALL', label: 'All' },
];
const NO_SETTING: Setting = { level: null, scope: null };

/** Every row the subject has now, keyed by node. */
function draftOf(tree: AuthorizationTree): Draft {
  const out: Draft = {};
  for (const m of tree.modules) {
    if (m.override) out[m.key] = { ...m.override };
    for (const r of m.resources) if (r.override) out[r.key] = { ...r.override };
  }
  for (const c of tree.custom) if (c.override) out[c.key] = { ...c.override };
  return out;
}

/** The rows to send: only nodes whose setting differs from what is saved. */
function changes(saved: Draft, draft: Draft): OverrideEntry[] {
  const keys = new Set([...Object.keys(saved), ...Object.keys(draft)]);
  const out: OverrideEntry[] = [];
  for (const key of keys) {
    const a = saved[key] ?? NO_SETTING;
    const b = draft[key] ?? NO_SETTING;
    if (a.level === b.level && (b.level === null || a.scope === b.scope)) continue;
    out.push(b.level === null ? { resourceKey: key, level: null } : { resourceKey: key, level: b.level, ...(b.scope ? { scope: b.scope } : {}) });
  }
  return out;
}

/** Actions a setting would grant that the signed-in user does not hold. */
function beyondGrantor(resource: AuthorizationResource, level: AuthorizationLevel | null): boolean {
  if (level !== 'FULL' && level !== 'READ_ONLY') return false;
  return resource.actions.some((a) => (level === 'FULL' || a.action === 'view' || a.action.startsWith('view_')) && a.grantorHolds === null);
}

function effectiveText(resource: AuthorizationResource): string {
  const held = resource.actions.filter((a) => a.effective);
  if (!held.length) return 'none';
  if (held.length === resource.actions.length) return 'all';
  return held.map((a) => a.action.replace(/_/g, ' ')).join(', ');
}

export const GeneralAuthorizationsWindow: React.FC<Props> = ({ windowState, onClose, onUpdateState, onFocus, onOpenCreator }) => {
  const { user: me, activeCompanyId, isSuperAdmin } = useAuth();
  const qc = useQueryClient();
  const [subjectType, setSubjectType] = useState<SubjectType>('USER');
  const [subjectId, setSubjectId] = useState('');
  const [draft, setDraft] = useState<Draft>({});
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [copyType, setCopyType] = useState<SubjectType>('USER');
  const [copyId, setCopyId] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const users = useLookup<User>('users', () => usersApi.getAll(activeCompanyId ?? undefined), { enabled: !!activeCompanyId });
  const groups = useLookup<UserGroup>('user-groups', () => userGroupsApi.getAll(), { enabled: !!activeCompanyId });
  const companyUsers = users.items.filter((u) => u.roleType !== 'SUPER_ADMIN');

  const treeKey = ['authorization-tree', activeCompanyId, subjectType, subjectId];
  const tree = useQuery({
    queryKey: treeKey,
    queryFn: () => authorizationsApi.tree(subjectType, subjectId),
    enabled: !!activeCompanyId && !!subjectId,
  });
  const saved = useMemo(() => (tree.data ? draftOf(tree.data) : {}), [tree.data]);
  useEffect(() => { setDraft(saved); }, [saved]);

  const pending = useMemo(() => changes(saved, draft), [saved, draft]);
  const canEdit = isSuperAdmin || holdsPermission(me?.permissions ?? [], 'administration.authorization.update');
  const isSelf = subjectType === 'USER' && subjectId === me?.id;
  const readOnly = !canEdit || isSelf;

  const done = (message: string) => { setError(''); setStatus(message); };
  const failed = (e: unknown) => { setStatus(''); setError(e instanceof Error ? e.message : 'The server rejected that change.'); };

  const save = useMutation({
    mutationFn: () => authorizationsApi.save(subjectType, subjectId, pending),
    onSuccess: (data) => {
      qc.setQueryData(treeKey, data);
      done('Saved. Open sessions pick it up on their next action, without signing anyone out.');
    },
    onError: failed,
  });
  const copy = useMutation({
    mutationFn: () => authorizationsApi.copy(copyType, copyId, subjectType, subjectId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['authorization-tree'] });
      done('Copied. The settings now match the source.');
    },
    onError: failed,
  });
  const busy = save.isPending || copy.isPending;

  const choose = (type: SubjectType, id: string) => {
    if (pending.length && !window.confirm('Discard the changes you have not saved?')) return;
    setSubjectType(type);
    setSubjectId(id);
    setCopyId('');
    setError('');
    setStatus('');
  };

  const setLevel = (key: string, level: AuthorizationLevel | '') =>
    setDraft((d) => {
      const next = { ...d };
      if (!level) delete next[key];
      else next[key] = { level, scope: d[key]?.scope ?? null };
      return next;
    });
  const setScope = (key: string, scope: PermissionScope | '') =>
    setDraft((d) => ({ ...d, [key]: { level: d[key]?.level ?? null, scope: scope || null } }));

  const onCopy = () => {
    if (!copyId) return failed(new Error('Choose whose settings to copy.'));
    if (copyType === subjectType && copyId === subjectId) return failed(new Error('Choose someone other than the one shown.'));
    if (!window.confirm('Replace every setting shown here with the source\'s? Settings the source does not have are removed.')) return;
    copy.mutate();
  };

  const toggle = (key: string) => setExpanded((s) => {
    const next = new Set(s);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });

  const term = search.trim().toLowerCase();
  const modules = (tree.data?.modules ?? []).map((m) => ({
    ...m,
    label: moduleLabel(m.key.replace(/^module:/, '')) || m.label,
    resources: m.resources
      .filter((r) => !r.key.startsWith('custom.'))
      .map((r) => ({ ...r, label: resourceLabel(r) }))
      .filter((r) => !term || r.label.toLowerCase().includes(term) || r.key.includes(term)),
    custom: (tree.data?.custom ?? []).filter((c) => c.parentKey === m.key && (!term || c.name.toLowerCase().includes(term))),
  })).filter((m) => !term || m.resources.length || m.custom.length || m.label.toLowerCase().includes(term));
  const moduleKeys = new Set(modules.map((m) => m.key));
  const looseCustom = (tree.data?.custom ?? []).filter((c) => (!c.parentKey || !moduleKeys.has(c.parentKey)) && (!term || c.name.toLowerCase().includes(term)));
  const showUser = subjectType === 'USER';

  const settingCells = (key: string, options: { disabled?: boolean; resource?: AuthorizationResource; customOnly?: boolean }) => {
    const s = draft[key] ?? NO_SETTING;
    const changed = pending.some((p) => p.resourceKey === key);
    const warn = options.resource && beyondGrantor(options.resource, s.level);
    return (
      <>
        <td className="px-1 py-[1px]">
          <ClassicSel
            value={s.level ?? ''}
            disabled={readOnly || options.disabled}
            onChange={(e) => setLevel(key, e.target.value as AuthorizationLevel | '')}
            className={`w-[130px] ${changed ? 'bg-[#fffbd5]' : ''}`}
          >
            {LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
          </ClassicSel>
        </td>
        <td className="px-1 py-[1px]">
          {(s.level === 'FULL' || s.level === 'READ_ONLY') && !options.customOnly && (
            <ClassicSel value={s.scope ?? ''} disabled={readOnly || options.disabled} onChange={(e) => setScope(key, e.target.value as PermissionScope | '')} className="w-[100px]">
              {SCOPES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
            </ClassicSel>
          )}
          {warn && <span className="text-[10px] text-amber-700 ml-1" title="You can only grant what you hold yourself; saving this will be refused.">beyond yours</span>}
        </td>
      </>
    );
  };

  const customRow = (c: CustomAuthorization, depth: number) => (
    <tr key={c.key} className={`border-b border-gray-100 ${c.isActive ? '' : 'text-gray-400'}`}>
      <td className="py-[1px]" style={{ paddingLeft: depth * 16 + 20 }}>
        {c.name} <span className="text-gray-400 font-mono">{c.code}</span>{!c.isActive && ' (switched off)'}
      </td>
      {settingCells(c.key, { disabled: !c.isActive, customOnly: true })}
      {showUser && <td className="px-1 text-gray-500">—</td>}
    </tr>
  );

  const subjectOptions = (type: SubjectType) =>
    type === 'USER'
      ? companyUsers.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.email}){u.isActive ? '' : ' — inactive'}</option>)
      : groups.items.map((g) => <option key={g.id} value={g.id}>{g.name} ({g.code}){g.isActive ? '' : ' — inactive'}</option>);

  return (
    <ClassicWindow
      title="General Authorizations"
      icon={<ShieldHalf className="w-3.5 h-3.5 text-gray-600" />}
      windowState={windowState}
      onClose={onClose}
      onUpdateState={onUpdateState}
      onFocus={onFocus}
      minWidth={860}
      minHeight={520}
      toolbar={<StatusNote error={error || firstError(users.error, groups.error) || (tree.error instanceof Error ? `Could not load: ${tree.error.message}` : '')} status={status} />}
      footer={
        <span>
          A user's own setting beats their groups'; between groups the more generous wins; roles apply where nothing is set.
          A module setting covers every window in it unless the window has its own. Additional authorizations count as Administration.
        </span>
      }
    >
      {!activeCompanyId && <div className="p-4 text-[11px] text-gray-500">Choose a company first.</div>}
      {activeCompanyId && (
        <div className="flex flex-col flex-1 min-h-0 p-2 gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <ClassicSel value={subjectType} onChange={(e) => choose(e.target.value as SubjectType, '')} className="w-[100px]">
              <option value="USER">User</option>
              <option value="USER_GROUP">User Group</option>
            </ClassicSel>
            <ClassicSel value={subjectId} onChange={(e) => choose(subjectType, e.target.value)} className="w-[300px]">
              <option value="">{subjectType === 'USER' ? 'Choose a user…' : 'Choose a group…'}</option>
              {subjectOptions(subjectType)}
            </ClassicSel>
            <ClassicInput value={search} maxLength={60} placeholder="Find a window" onChange={(e) => setSearch(e.target.value)} className="w-[160px]" />
            <GreyBtn onClick={() => setExpanded(new Set(modules.map((m) => m.key)))} disabled={!tree.data}>Expand All</GreyBtn>
            <GreyBtn onClick={() => setExpanded(new Set())} disabled={!tree.data}>Collapse All</GreyBtn>
            <GreyBtn onClick={onOpenCreator}>Additional Authorizations…</GreyBtn>
          </div>

          {isSelf && <div className="text-[10.5px] text-amber-800">You cannot change your own authorizations. Another administrator has to.</div>}
          {!canEdit && <div className="text-[10.5px] text-gray-600">You can look but not change: you do not hold the authorization to update authorizations.</div>}

          <div className="flex-1 min-h-0 overflow-auto border border-[#d4d0c8] bg-white">
            {!subjectId && <div className="p-3 text-[10.5px] text-gray-400">Choose a user or a group to see and change what they may open.</div>}
            {subjectId && tree.isLoading && <div className="p-3 text-[10.5px] text-gray-400">Loading…</div>}
            {subjectId && tree.data && (
              <table className="w-full text-[10.5px] border-collapse">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-[#f0f0f0] border-b border-[#d4d0c8] text-left">
                    <th className="px-2 py-1">Authorization</th>
                    <th className="px-1 py-1 w-[140px]">Level</th>
                    <th className="px-1 py-1 w-[170px]">Scope</th>
                    {showUser && <th className="px-1 py-1 w-[150px]" title="What the user can do now, as saved">Has now</th>}
                  </tr>
                </thead>
                <tbody>
                  {modules.map((m) => {
                    const open = expanded.has(m.key) || !!term;
                    return (
                      <React.Fragment key={m.key}>
                        <tr className="border-b border-gray-200 bg-[#fafafa]">
                          <td className="py-[1px] px-1">
                            <button type="button" onClick={() => toggle(m.key)} className="flex items-center gap-1 font-bold">
                              {open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                              {m.label}
                            </button>
                          </td>
                          {settingCells(m.key, {})}
                          {showUser && <td />}
                        </tr>
                        {open && m.resources.map((r) => (
                          <tr key={r.key} className="border-b border-gray-100">
                            <td className="py-[1px] pl-[36px]" title={r.key}>{r.label}</td>
                            {settingCells(r.key, { resource: r })}
                            {showUser && <td className="px-1 text-gray-600">{effectiveText(r)}</td>}
                          </tr>
                        ))}
                        {open && m.custom.map((c) => customRow(c, 1))}
                      </React.Fragment>
                    );
                  })}
                  {looseCustom.length > 0 && (
                    <>
                      <tr className="border-b border-gray-200 bg-[#fafafa]">
                        <td className="py-[1px] px-1 font-bold" colSpan={showUser ? 4 : 3}>Additional Authorizations</td>
                      </tr>
                      {looseCustom.map((c) => customRow(c, 1))}
                    </>
                  )}
                  {modules.length === 0 && looseCustom.length === 0 && (
                    <tr><td colSpan={4} className="p-2 text-gray-400">Nothing matches.</td></tr>
                  )}
                </tbody>
              </table>
            )}
          </div>

          {subjectId && (
            <div className="flex items-center gap-2 flex-wrap">
              <YellowBtn onClick={() => save.mutate()} disabled={readOnly || busy || !pending.length}>
                {save.isPending ? 'Saving…' : pending.length ? `Update (${pending.length})` : 'Update'}
              </YellowBtn>
              <GreyBtn onClick={() => setDraft(saved)} disabled={busy || !pending.length}>Undo Changes</GreyBtn>
              <span className="ml-4 text-[10.5px]">Copy from</span>
              <ClassicSel value={copyType} onChange={(e) => { setCopyType(e.target.value as SubjectType); setCopyId(''); }} className="w-[100px]" disabled={readOnly}>
                <option value="USER">User</option>
                <option value="USER_GROUP">User Group</option>
              </ClassicSel>
              <ClassicSel value={copyId} onChange={(e) => setCopyId(e.target.value)} className="w-[220px]" disabled={readOnly}>
                <option value="">Choose…</option>
                {subjectOptions(copyType)}
              </ClassicSel>
              <GreyBtn onClick={onCopy} disabled={readOnly || busy || !!pending.length} >{copy.isPending ? 'Copying…' : 'Copy'}</GreyBtn>
              {!!pending.length && <span className="text-[10px] text-gray-500">Save or undo before copying.</span>}
            </div>
          )}
        </div>
      )}
    </ClassicWindow>
  );
};
