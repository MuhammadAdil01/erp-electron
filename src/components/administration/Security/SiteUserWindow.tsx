import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { siteUsersApi, type SiteUser } from '../../../api/setup.api';
import { formatAppDateTime } from '../../../utils/dateFormatter';
import { ClassicWindow, CrudToolbar, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicInput, FieldRow, YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';
import { RecordList, DetailPane, ActiveBadge } from '../../ui/RecordList';

interface SiteUserWindowProps {
  show: boolean;
  onClose: () => void;
  windowState: WindowState;
  setWindowState: React.Dispatch<React.SetStateAction<WindowState>>;
}

type Mode = 'view' | 'new' | 'edit' | 'reset';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const emptyForm = { name: '', email: '', isActive: true, password: '', confirm: '' };

const isLocked = (u: SiteUser) => !!u.lockedUntil && new Date(u.lockedUntil).getTime() > Date.now();

export const SiteUserWindow: React.FC<SiteUserWindowProps> = ({ show, onClose, windowState, setWindowState }) => {
  const { user: me, isSuperAdmin } = useAuth();
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('view');
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const list = useQuery({
    queryKey: ['site-users'],
    queryFn: siteUsersApi.getAll,
    enabled: show && isSuperAdmin,
  });
  const rows = list.data ?? [];
  const selected = rows.find((u) => u.id === selectedId) ?? null;
  const activeCount = rows.filter((u) => u.isActive).length;
  const isMe = !!selected && selected.id === me?.id;
  const lastActive = !!selected && selected.isActive && activeCount <= 1;

  useEffect(() => {
    if (mode === 'new') setForm(emptyForm);
    else if (selected && (mode === 'edit' || mode === 'reset')) {
      setForm({ ...emptyForm, name: selected.name, email: selected.email, isActive: selected.isActive });
    }
    // Not on a list refresh: that must not wipe a half-typed form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, selectedId]);

  const finish = (message: string, row?: SiteUser) => {
    void qc.invalidateQueries({ queryKey: ['site-users'] });
    if (row) setSelectedId(row.id);
    setMode('view');
    setError('');
    setStatus(message);
  };
  const failed = (e: unknown) => { setStatus(''); setError(e instanceof Error ? e.message : 'The server rejected that change.'); };
  const fail = (message: string) => { setStatus(''); setError(message); };

  const create = useMutation({
    mutationFn: () => siteUsersApi.create({ name: form.name.trim(), email: form.email.trim(), password: form.password }),
    onSuccess: (row) => finish('Platform administrator created.', row),
    onError: failed,
  });
  const update = useMutation({
    mutationFn: (payload: { name?: string; email?: string; isActive?: boolean; password?: string }) => siteUsersApi.update(selected!.id, payload),
    onSuccess: (row, payload) => finish(
      payload.password ? 'Password reset. They have been signed out everywhere.'
        : payload.isActive === false && selected?.isActive ? 'Deactivated and signed out everywhere.' : 'Saved.',
      row,
    ),
    onError: failed,
  });
  const unlock = useMutation({
    mutationFn: (id: string) => siteUsersApi.unlock(id),
    onSuccess: (row) => finish('Unlocked.', row),
    onError: failed,
  });
  const remove = useMutation({
    mutationFn: (id: string) => siteUsersApi.remove(id),
    onSuccess: () => { setSelectedId(null); finish('Deleted.'); },
    onError: failed,
  });
  const busy = create.isPending || update.isPending || unlock.isPending || remove.isPending;

  const passwordProblem = () => {
    if (form.password.length < 8) return 'The password must be at least 8 characters.';
    if (form.password !== form.confirm) return 'The two passwords do not match.';
    return '';
  };

  const save = () => {
    const name = form.name.trim();
    const email = form.email.trim();
    if (mode === 'reset') {
      const problem = passwordProblem();
      if (problem) return fail(problem);
      update.mutate({ password: form.password });
      return;
    }
    if (!name || !email) return fail('Name and e-mail are required.');
    if (!EMAIL.test(email)) return fail('Enter a valid e-mail address.');
    if (mode === 'new') {
      const problem = passwordProblem();
      if (problem) return fail(problem);
      create.mutate();
      return;
    }
    if (selected && !form.isActive && selected.isActive) {
      if (isMe) return fail('You cannot deactivate your own account.');
      if (lastActive) return fail('There must always be at least one active platform administrator.');
    }
    update.mutate({
      ...(name !== selected?.name ? { name } : {}),
      ...(email !== selected?.email ? { email } : {}),
      ...(form.isActive !== selected?.isActive ? { isActive: form.isActive } : {}),
    });
  };

  const onDelete = () => {
    if (!selected) return;
    if (isMe) return fail('You cannot delete your own account.');
    if (lastActive) return fail('There must always be at least one active platform administrator.');
    if (!window.confirm(`Delete platform administrator "${selected.name}"? They are signed out and can no longer sign in.`)) return;
    remove.mutate(selected.id);
  };

  const open = (m: Mode) => { setMode(m); setError(''); setStatus(''); };
  const isForm = mode !== 'view';

  return (
    <ClassicWindow
      title="Site User"
      icon={<ShieldCheck className="w-3.5 h-3.5 text-gray-600" />}
      show={show}
      onClose={onClose}
      windowState={windowState}
      setWindowState={setWindowState}
      minWidth={820}
      minHeight={420}
      toolbar={
        isSuperAdmin ? (
          <>
            <CrudToolbar
              onNew={() => { setSelectedId(null); open('new'); }}
              onEdit={() => selected && open('edit')}
              onDelete={onDelete}
              onRefresh={() => void list.refetch()}
              canEdit={!!selected}
              canDelete={!!selected && !isMe}
              isFetching={list.isFetching}
              isBusy={busy}
            />
            <StatusNote error={error || (list.error instanceof Error ? `Could not load the list: ${list.error.message}` : '')} status={status} />
          </>
        ) : undefined
      }
      footer={<span>Platform administrators sign in without a company and can work in every company. {activeCount} active.</span>}
    >
      {!isSuperAdmin && <div className="p-4 text-[11px] text-gray-600">Only platform administrators can manage site users.</div>}
      {isSuperAdmin && (
        <div className="flex flex-1 min-h-0">
          <RecordList
            rows={rows}
            selectedId={selected?.id}
            onSelect={(u) => { setSelectedId(u?.id ?? null); setMode('view'); setError(''); setStatus(''); }}
            onOpen={(u) => { setSelectedId(u.id); open('edit'); }}
            isLoading={list.isLoading}
            noCompany={false}
            emptyText="No platform administrators."
            columns={[
              { header: 'Name', render: (u) => <>{u.name}{u.id === me?.id && <span className="text-gray-500"> (you)</span>}</> },
              { header: 'E-Mail', render: (u) => u.email },
              { header: 'Status', render: (u) => (isLocked(u) ? <span className="text-red-700">Locked</span> : <ActiveBadge active={u.isActive} />) },
              { header: 'Last Sign-In', render: (u) => formatAppDateTime(u.lastLoginAt) },
            ]}
          />
          <DetailPane
            width={360}
            title={mode === 'new' ? 'New Platform Administrator' : mode === 'edit' ? `Edit — ${selected?.name}` : mode === 'reset' ? `Reset Password — ${selected?.name}` : 'Details'}
          >
            {!isForm && !selected && <div className="text-[10.5px] text-gray-400 mt-6 text-center">Select an administrator, or click New.</div>}
            {!isForm && selected && (
              <>
                <FieldRow label="Name">{selected.name}</FieldRow>
                <FieldRow label="E-Mail">{selected.email}</FieldRow>
                <FieldRow label="Status"><ActiveBadge active={selected.isActive} /></FieldRow>
                <FieldRow label="Locked until">{isLocked(selected) ? formatAppDateTime(selected.lockedUntil) : '—'}</FieldRow>
                <FieldRow label="Last sign-in">{formatAppDateTime(selected.lastLoginAt)}</FieldRow>
                <FieldRow label="Password changed">{formatAppDateTime(selected.passwordChangedAt)}</FieldRow>
                <FieldRow label="Created">{formatAppDateTime(selected.createdAt)}</FieldRow>
                <div className="flex flex-wrap gap-2 mt-3">
                  <GreyBtn onClick={() => open('reset')} disabled={busy || isMe}>Reset Password</GreyBtn>
                  {isLocked(selected) && <GreyBtn onClick={() => unlock.mutate(selected.id)} disabled={busy}>Unlock</GreyBtn>}
                </div>
                {isMe && <div className="text-[10px] text-gray-500 mt-1">Change your own password in Change Password.</div>}
              </>
            )}
            {isForm && (
              <>
                {mode !== 'reset' && (
                  <>
                    <FieldRow label="Name" required>
                      <ClassicInput value={form.name} maxLength={120} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full" autoFocus />
                    </FieldRow>
                    <FieldRow label="E-Mail" required>
                      <ClassicInput type="email" value={form.email} maxLength={254} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="w-full" />
                    </FieldRow>
                  </>
                )}
                {mode === 'edit' && (
                  <FieldRow label="Active">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      disabled={selected?.isActive && (isMe || lastActive)}
                      onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                    />
                    {selected?.isActive && (isMe || lastActive) && (
                      <span className="text-[10px] text-gray-500 ml-1.5">{isMe ? 'You cannot deactivate yourself.' : 'The last active administrator.'}</span>
                    )}
                  </FieldRow>
                )}
                {(mode === 'new' || mode === 'reset') && (
                  <>
                    <FieldRow label={mode === 'reset' ? 'New password' : 'Password'} required>
                      <ClassicInput type="password" autoComplete="new-password" value={form.password} maxLength={128} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} className="w-full" autoFocus={mode === 'reset'} />
                    </FieldRow>
                    <FieldRow label="Confirm" required>
                      <ClassicInput type="password" autoComplete="new-password" value={form.confirm} maxLength={128} onChange={(e) => setForm((f) => ({ ...f, confirm: e.target.value }))} className="w-full" />
                    </FieldRow>
                    <div className="text-[10px] text-gray-500">The platform password policy applies.{mode === 'reset' ? ' They are signed out everywhere.' : ''}</div>
                  </>
                )}
                <div className="flex gap-2 mt-3">
                  <YellowBtn onClick={save} disabled={busy}>{busy ? 'Saving…' : mode === 'reset' ? 'Reset' : 'Save'}</YellowBtn>
                  <GreyBtn onClick={() => open('view')}>Cancel</GreyBtn>
                </div>
              </>
            )}
          </DetailPane>
        </div>
      )}
    </ClassicWindow>
  );
};
