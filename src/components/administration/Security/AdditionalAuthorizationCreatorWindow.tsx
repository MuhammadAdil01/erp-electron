import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeySquare } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { authorizationsApi, type CustomAuthorization } from '../../../api/setup.api';
import { ClassicWindow, CrudToolbar, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicInput, ClassicSel, FieldRow, YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';
import { RecordList, DetailPane, ActiveBadge } from '../../ui/RecordList';
import { moduleLabel } from './authorizationLabels';

interface Props {
  windowState: WindowState;
  onClose: () => void;
  onUpdateState: (s: Partial<WindowState>) => void;
  onFocus: () => void;
}

type Mode = 'view' | 'new' | 'edit';
const CODE = /^[a-z][a-z0-9_]{1,49}$/;
const emptyForm = { code: '', name: '', parentKey: '', description: '', isActive: true };

const parentLabel = (key: string | null) => (key ? moduleLabel(key.replace(/^module:/, '')) : '—');

export const AdditionalAuthorizationCreatorWindow: React.FC<Props> = ({ windowState, onClose, onUpdateState, onFocus }) => {
  const { user, activeCompanyId } = useAuth();
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('view');
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const list = useQuery({
    queryKey: ['custom-authorizations', activeCompanyId],
    queryFn: authorizationsApi.custom,
    enabled: !!activeCompanyId,
  });
  const rows = list.data ?? [];
  const selected = rows.find((r) => r.id === selectedId) ?? null;
  const modules = useMemo(() => [...(user?.enabledModuleSlugs ?? [])].sort((a, b) => moduleLabel(a).localeCompare(moduleLabel(b))), [user?.enabledModuleSlugs]);

  useEffect(() => {
    if (mode === 'new') setForm(emptyForm);
    else if (mode === 'edit' && selected) {
      setForm({
        code: selected.code,
        name: selected.name,
        parentKey: selected.parentKey ?? '',
        description: selected.description ?? '',
        isActive: selected.isActive,
      });
    }
    // A list refresh must not wipe a half-typed form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, selectedId]);

  const finish = (message: string, row?: CustomAuthorization) => {
    void qc.invalidateQueries({ queryKey: ['custom-authorizations'] });
    void qc.invalidateQueries({ queryKey: ['authorization-tree'] });
    if (row) setSelectedId(row.id);
    setMode('view');
    setError('');
    setStatus(message);
  };
  const failed = (e: unknown) => { setStatus(''); setError(e instanceof Error ? e.message : 'The server rejected that change.'); };

  const create = useMutation({
    mutationFn: () => authorizationsApi.createCustom({
      code: form.code.trim(),
      name: form.name.trim(),
      ...(form.parentKey ? { parentKey: form.parentKey } : {}),
      description: form.description.trim() || undefined,
      isActive: form.isActive,
    }),
    onSuccess: (row) => finish('Created. Grant it in General Authorizations.', row),
    onError: failed,
  });
  const update = useMutation({
    mutationFn: () => authorizationsApi.updateCustom(selected!.id, {
      name: form.name.trim(),
      parentKey: form.parentKey,
      description: form.description.trim(),
      isActive: form.isActive,
    }),
    onSuccess: (row) => finish('Saved.', row),
    onError: failed,
  });
  const remove = useMutation({
    mutationFn: (id: string) => authorizationsApi.removeCustom(id),
    onSuccess: () => { setSelectedId(null); finish('Deleted.'); },
    onError: failed,
  });
  const busy = create.isPending || update.isPending || remove.isPending;

  const save = () => {
    if (mode === 'new' && !CODE.test(form.code.trim()))
      return failed(new Error('Code: start with a letter; use 2 to 50 lower-case letters, digits and underscores.'));
    if (!form.name.trim()) return failed(new Error('Name is required.'));
    if (mode === 'edit' && selected?.isActive && !form.isActive &&
      !window.confirm('Switching this off takes it away from everyone who holds it, and print layouts that require it can no longer be used. Continue?')) return;
    if (mode === 'new') create.mutate(); else update.mutate();
  };

  const onDelete = () => {
    if (!selected) return;
    if (!window.confirm(`Delete "${selected.name}"? Every General Authorizations setting on it is removed too.`)) return;
    remove.mutate(selected.id);
  };

  const open = (m: Mode) => { setMode(m); setError(''); setStatus(''); };
  const isForm = mode !== 'view';

  return (
    <ClassicWindow
      title="Additional Authorization Creator"
      icon={<KeySquare className="w-3.5 h-3.5 text-gray-600" />}
      windowState={windowState}
      onClose={onClose}
      onUpdateState={onUpdateState}
      onFocus={onFocus}
      minWidth={760}
      minHeight={400}
      toolbar={
        <>
          <CrudToolbar
            onNew={() => { setSelectedId(null); open('new'); }}
            onEdit={() => selected && open('edit')}
            onDelete={onDelete}
            onRefresh={() => void list.refetch()}
            canEdit={!!selected}
            canDelete={!!selected}
            isFetching={list.isFetching}
            isBusy={busy}
          />
          <StatusNote error={error || (list.error instanceof Error ? `Could not load the list: ${list.error.message}` : '')} status={status} />
        </>
      }
      footer={<span>Your company's own authorizations. They appear in General Authorizations, where Read Only and Full can be granted; a print layout can require one.</span>}
    >
      <div className="flex flex-1 min-h-0">
        <RecordList
          rows={rows}
          selectedId={selected?.id}
          onSelect={(r) => { setSelectedId(r?.id ?? null); open('view'); }}
          onOpen={(r) => { setSelectedId(r.id); open('edit'); }}
          isLoading={list.isLoading}
          noCompany={!activeCompanyId}
          emptyText="No additional authorizations yet. Click New to create one."
          columns={[
            { header: 'Code', render: (r) => r.code, mono: true },
            { header: 'Name', render: (r) => r.name },
            { header: 'Listed Under', render: (r) => parentLabel(r.parentKey) },
            { header: 'Status', render: (r) => <ActiveBadge active={r.isActive} /> },
          ]}
        />
        <DetailPane width={360} title={mode === 'new' ? 'New Authorization' : mode === 'edit' ? `Edit — ${selected?.name}` : 'Details'}>
          {!isForm && !selected && <div className="text-[10.5px] text-gray-400 mt-6 text-center">Select an authorization, or click New.</div>}
          {!isForm && selected && (
            <>
              <FieldRow label="Code">{selected.code}</FieldRow>
              <FieldRow label="Name">{selected.name}</FieldRow>
              <FieldRow label="Listed under">{parentLabel(selected.parentKey)}</FieldRow>
              <FieldRow label="Description">{selected.description || '—'}</FieldRow>
              <FieldRow label="Status"><ActiveBadge active={selected.isActive} /></FieldRow>
            </>
          )}
          {isForm && (
            <>
              <FieldRow label="Code" required>
                {mode === 'new' ? (
                  <ClassicInput
                    value={form.code}
                    maxLength={50}
                    onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toLowerCase() }))}
                    className="w-full font-mono"
                    autoFocus
                  />
                ) : <span className="font-mono">{form.code}</span>}
              </FieldRow>
              {mode === 'new' && <div className="text-[10px] text-gray-500 -mt-1 mb-1 pl-[110px]">Fixed once saved, e.g. approve_discounts.</div>}
              <FieldRow label="Name" required>
                <ClassicInput value={form.name} maxLength={120} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full" autoFocus={mode === 'edit'} />
              </FieldRow>
              <FieldRow label="Listed under">
                <ClassicSel value={form.parentKey} onChange={(e) => setForm((f) => ({ ...f, parentKey: e.target.value }))} className="w-full">
                  <option value="">Additional Authorizations</option>
                  {modules.map((m) => <option key={m} value={`module:${m}`}>{moduleLabel(m)}</option>)}
                  {form.parentKey && !modules.includes(form.parentKey.replace(/^module:/, '')) && (
                    <option value={form.parentKey}>{parentLabel(form.parentKey)}</option>
                  )}
                </ClassicSel>
              </FieldRow>
              <FieldRow label="Description">
                <ClassicInput value={form.description} maxLength={500} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="w-full" />
              </FieldRow>
              <FieldRow label="Active">
                <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} />
              </FieldRow>
              <div className="flex gap-2 mt-3">
                <YellowBtn onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</YellowBtn>
                <GreyBtn onClick={() => open('view')}>Cancel</GreyBtn>
              </div>
            </>
          )}
        </DetailPane>
      </div>
    </ClassicWindow>
  );
};
