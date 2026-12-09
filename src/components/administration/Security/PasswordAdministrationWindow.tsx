import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useLookup } from '../../../hooks/useLookup';
import { passwordAdministrationApi, type PasswordPolicy } from '../../../api/setup.api';
import { usersApi, type User } from '../../../api/users.api';
import { formatAppDateTime } from '../../../utils/dateFormatter';
import { ClassicWindow, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicInput, ClassicSel, FieldRow, YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';

interface PasswordAdministrationWindowProps {
  show: boolean;
  onClose: () => void;
  windowState: WindowState;
  setWindowState: React.Dispatch<React.SetStateAction<WindowState>>;
}

type NumberKey = 'passwordMinLength' | 'passwordExpiryDays' | 'passwordHistoryCount' | 'maxFailedAttempts' | 'lockoutMinutes';
type FlagKey = 'passwordRequireUppercase' | 'passwordRequireNumber' | 'passwordRequireSymbol';

const NUMBERS: { key: NumberKey; label: string; min: number; max: number; hint: string }[] = [
  { key: 'passwordMinLength', label: 'Minimum length', min: 8, max: 128, hint: '8 to 128 characters' },
  { key: 'passwordExpiryDays', label: 'Expires after (days)', min: 0, max: 3650, hint: '0 = never' },
  { key: 'passwordHistoryCount', label: 'Recent passwords blocked', min: 0, max: 24, hint: '0 to 24, the current one included' },
  { key: 'maxFailedAttempts', label: 'Failed sign-ins before lockout', min: 1, max: 100, hint: '1 to 100' },
  { key: 'lockoutMinutes', label: 'Lockout (minutes)', min: 1, max: 1440, hint: '1 to 1440' },
];
const FLAGS: { key: FlagKey; label: string }[] = [
  { key: 'passwordRequireUppercase', label: 'At least one capital letter' },
  { key: 'passwordRequireNumber', label: 'At least one digit' },
  { key: 'passwordRequireSymbol', label: 'At least one symbol' },
];

type Draft = Record<NumberKey, string> & Record<FlagKey, boolean>;

const toDraft = (p: PasswordPolicy): Draft => ({
  passwordMinLength: String(p.passwordMinLength),
  passwordExpiryDays: String(p.passwordExpiryDays),
  passwordHistoryCount: String(p.passwordHistoryCount),
  maxFailedAttempts: String(p.maxFailedAttempts),
  lockoutMinutes: String(p.lockoutMinutes),
  passwordRequireUppercase: p.passwordRequireUppercase,
  passwordRequireNumber: p.passwordRequireNumber,
  passwordRequireSymbol: p.passwordRequireSymbol,
});

/** What the policy rejects, checked before sending so the message names the rule. */
function policyProblem(password: string, p: PasswordPolicy): string {
  if (password.length < p.passwordMinLength) return `The password must be at least ${p.passwordMinLength} characters.`;
  if (password.length > 128) return 'The password can be at most 128 characters.';
  if (p.passwordRequireUppercase && !/[A-Z]/.test(password)) return 'The password needs a capital letter.';
  if (p.passwordRequireNumber && !/\d/.test(password)) return 'The password needs a digit.';
  if (p.passwordRequireSymbol && !/[^A-Za-z0-9]/.test(password)) return 'The password needs a symbol.';
  return '';
}

export const PasswordAdministrationWindow: React.FC<PasswordAdministrationWindowProps> = ({
  show, onClose, windowState, setWindowState,
}) => {
  const { activeCompanyId, user: me } = useAuth();
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [resetUserId, setResetUserId] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  const enabled = show && !!activeCompanyId;
  const policy = useQuery({
    queryKey: ['password-policy', activeCompanyId],
    queryFn: passwordAdministrationApi.policy,
    enabled,
  });
  const locked = useQuery({
    queryKey: ['locked-users', activeCompanyId],
    queryFn: passwordAdministrationApi.lockedUsers,
    enabled,
  });
  const users = useLookup<User>('users', () => usersApi.getAll(activeCompanyId ?? undefined), { enabled });

  useEffect(() => {
    if (policy.data) setDraft(toDraft(policy.data));
  }, [policy.data]);

  const done = (message: string) => { setError(''); setStatus(message); };
  const failed = (e: unknown) => { setStatus(''); setError(e instanceof Error ? e.message : 'The server rejected that change.'); };

  const savePolicy = useMutation({
    mutationFn: (payload: Partial<PasswordPolicy>) => passwordAdministrationApi.savePolicy(payload),
    onSuccess: (saved) => {
      qc.setQueryData(['password-policy', activeCompanyId], saved);
      done('Password policy saved. It applies from the next password change; expiry counts from today for passwords older than that.');
    },
    onError: failed,
  });
  const unlock = useMutation({
    mutationFn: (userId: string) => passwordAdministrationApi.unlock(userId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['locked-users'] });
      done('User unlocked. They can sign in again now.');
    },
    onError: failed,
  });
  const reset = useMutation({
    mutationFn: () => usersApi.update(resetUserId, { password: newPassword }, activeCompanyId ?? undefined),
    onSuccess: () => {
      setNewPassword('');
      setConfirm('');
      void qc.invalidateQueries({ queryKey: ['locked-users'] });
      done('Password reset. The user has been signed out everywhere and must use the new password.');
    },
    onError: failed,
  });

  const onSavePolicy = () => {
    if (!draft) return;
    const payload: Partial<PasswordPolicy> = {};
    for (const n of NUMBERS) {
      const raw = draft[n.key].trim();
      const value = Number(raw);
      if (!/^\d+$/.test(raw) || value < n.min || value > n.max) {
        setStatus('');
        setError(`${n.label}: enter a whole number from ${n.min} to ${n.max}.`);
        return;
      }
      payload[n.key] = value;
    }
    for (const f of FLAGS) payload[f.key] = draft[f.key];
    savePolicy.mutate(payload);
  };

  const onReset = () => {
    if (!resetUserId) { setStatus(''); setError('Choose the user whose password you are resetting.'); return; }
    if (resetUserId === me?.id) { setStatus(''); setError('Change your own password in Change Password; it asks for your current one.'); return; }
    if (policy.data) {
      const problem = policyProblem(newPassword, policy.data);
      if (problem) { setStatus(''); setError(problem); return; }
    }
    if (newPassword !== confirm) { setStatus(''); setError('The two passwords do not match.'); return; }
    reset.mutate();
  };

  const busy = savePolicy.isPending || unlock.isPending || reset.isPending;
  const loadError = [policy.error, locked.error].find((e) => e instanceof Error) as Error | undefined;
  const lockedRows = locked.data ?? [];
  const resettable = users.items.filter((u) => u.isActive && u.id !== me?.id);

  return (
    <ClassicWindow
      title="Password Administration"
      icon={<KeyRound className="w-3.5 h-3.5 text-gray-600" />}
      show={show}
      onClose={onClose}
      windowState={windowState}
      setWindowState={setWindowState}
      minWidth={720}
      minHeight={500}
      toolbar={<StatusNote error={error || (loadError ? `Could not load: ${loadError.message}` : '') || users.error} status={status} />}
      footer={<span>The server enforces these rules on every password change, including resets made here.</span>}
    >
      {!activeCompanyId && <div className="p-4 text-[11px] text-gray-500">Choose a company first.</div>}
      {activeCompanyId && (
        <div className="flex flex-1 min-h-0 gap-3 p-3 overflow-auto">
          <div className="w-[340px] shrink-0">
            <div className="text-[11px] font-bold mb-1.5">Password policy</div>
            {!draft && <div className="text-[10.5px] text-gray-400">Loading…</div>}
            {draft && (
              <>
                {NUMBERS.map((n) => (
                  <FieldRow key={n.key} label={n.label}>
                    <ClassicInput
                      value={draft[n.key]}
                      inputMode="numeric"
                      maxLength={4}
                      onChange={(e) => setDraft((d) => d && { ...d, [n.key]: e.target.value.replace(/\D/g, '') })}
                      className="w-[60px] text-right"
                    />
                    <span className="text-[10px] text-gray-500 ml-1.5">{n.hint}</span>
                  </FieldRow>
                ))}
                {FLAGS.map((f) => (
                  <FieldRow key={f.key} label="">
                    <label className="flex items-center gap-1.5 text-[10.5px]">
                      <input type="checkbox" checked={draft[f.key]} onChange={(e) => setDraft((d) => d && { ...d, [f.key]: e.target.checked })} />
                      {f.label}
                    </label>
                  </FieldRow>
                ))}
                {policy.data?.expiryStartedAt && Number(draft.passwordExpiryDays) > 0 && (
                  <div className="text-[10px] text-gray-500 mt-1">Expiry was switched on {formatAppDateTime(policy.data.expiryStartedAt)}; older passwords count from then.</div>
                )}
                <div className="flex gap-2 mt-3">
                  <YellowBtn onClick={onSavePolicy} disabled={busy}>{savePolicy.isPending ? 'Saving…' : 'Save Policy'}</YellowBtn>
                  <GreyBtn onClick={() => policy.data && setDraft(toDraft(policy.data))} disabled={busy}>Undo Changes</GreyBtn>
                </div>
              </>
            )}
          </div>

          <div className="flex-1 min-w-0 flex flex-col gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-[11px] font-bold">Locked users</span>
                <GreyBtn onClick={() => void locked.refetch()} disabled={locked.isFetching}>Refresh</GreyBtn>
              </div>
              <div className="border border-[#d4d0c8] bg-white max-h-[170px] overflow-auto">
                <table className="w-full text-[10.5px] border-collapse">
                  <thead>
                    <tr className="bg-[#e8e8e8] text-left">
                      <th className="px-1.5 border-b border-gray-300">User</th>
                      <th className="px-1.5 border-b border-gray-300">Locked until</th>
                      <th className="px-1.5 border-b border-gray-300 text-right">Failed</th>
                      <th className="px-1.5 border-b border-gray-300" />
                    </tr>
                  </thead>
                  <tbody>
                    {locked.isLoading && <tr><td colSpan={4} className="px-1.5 py-1 text-gray-400">Loading…</td></tr>}
                    {!locked.isLoading && lockedRows.length === 0 && <tr><td colSpan={4} className="px-1.5 py-1 text-gray-400">Nobody is locked out.</td></tr>}
                    {lockedRows.map((u) => (
                      <tr key={u.id} className="border-b border-gray-100">
                        <td className="px-1.5">{u.name} <span className="text-gray-500">{u.email}</span></td>
                        <td className="px-1.5">{formatAppDateTime(u.lockedUntil)}</td>
                        <td className="px-1.5 text-right">{u.failedLoginAttempts}</td>
                        <td className="px-1.5 py-0.5 text-right">
                          <GreyBtn onClick={() => unlock.mutate(u.id)} disabled={busy}>Unlock</GreyBtn>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold mb-1.5">Reset a user's password</div>
              <FieldRow label="User" required>
                <ClassicSel value={resetUserId} onChange={(e) => setResetUserId(e.target.value)} className="w-full">
                  <option value="">Choose a user…</option>
                  {resettable.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
                </ClassicSel>
              </FieldRow>
              <FieldRow label="New password" required>
                <ClassicInput type="password" autoComplete="new-password" value={newPassword} maxLength={128} onChange={(e) => setNewPassword(e.target.value)} className="w-full" />
              </FieldRow>
              <FieldRow label="Confirm" required>
                <ClassicInput type="password" autoComplete="new-password" value={confirm} maxLength={128} onChange={(e) => setConfirm(e.target.value)} className="w-full" />
              </FieldRow>
              <div className="text-[10px] text-gray-500 mt-1">The user is signed out on every device. A reset also lifts a lockout.</div>
              <div className="mt-2">
                <YellowBtn onClick={onReset} disabled={busy}>{reset.isPending ? 'Resetting…' : 'Reset Password'}</YellowBtn>
              </div>
            </div>
          </div>
        </div>
      )}
    </ClassicWindow>
  );
};
