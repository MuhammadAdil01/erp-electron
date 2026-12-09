import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { authApi } from '../../../api/auth.api';
import { useAuthStore } from '../../../store/authStore';
import { ClassicInput, FieldRow, GreyBtn, YellowBtn } from '../../ui/ClassicERPUI';

interface Props {
  onDone?: () => void;
  onCancel?: () => void;
}

const empty = { current: '', next: '', confirm: '' };

/**
 * The company's password policy is checked on the server, which lists every
 * rule a new password breaks; they are shown here as they come back.
 */
export const ChangePasswordForm: React.FC<Props> = ({ onDone, onCancel }) => {
  const [form, setForm] = useState(empty);
  const [localError, setLocalError] = useState('');
  const [done, setDone] = useState(false);

  const change = useMutation({
    mutationFn: () => authApi.changePassword(form.current, form.next),
    onSuccess: (res) => {
      useAuthStore.getState().setTokens(res.accessToken, res.refreshToken, res.user);
      setForm(empty);
      setDone(true);
      onDone?.();
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setDone(false);
    if (!form.current || !form.next) {
      setLocalError('Enter your current password and a new one.');
      return;
    }
    if (form.next !== form.confirm) {
      setLocalError('The new password and its confirmation do not match.');
      return;
    }
    if (form.next === form.current) {
      setLocalError('The new password must differ from the current one.');
      return;
    }
    setLocalError('');
    change.mutate();
  };

  const error = localError || change.error?.message;
  const set = (key: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <form onSubmit={submit} className="flex flex-col gap-1 text-[11px]">
      <FieldRow label="Current Password" required labelWidth="130px">
        <ClassicInput type="password" autoComplete="current-password" value={form.current} onChange={set('current')} className="w-full" autoFocus />
      </FieldRow>
      <FieldRow label="New Password" required labelWidth="130px">
        <ClassicInput type="password" autoComplete="new-password" value={form.next} onChange={set('next')} className="w-full" />
      </FieldRow>
      <FieldRow label="Confirm" required labelWidth="130px">
        <ClassicInput type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} className="w-full" />
      </FieldRow>
      {error && <div role="alert" className="text-red-700 text-[10.5px] mt-1">{error}</div>}
      {done && (
        <div className="text-green-700 text-[10.5px] mt-1">
          Password changed. Every other session has been signed out; this one stays signed in.
        </div>
      )}
      <div className="flex gap-2 mt-3">
        <YellowBtn type="submit" disabled={change.isPending}>{change.isPending ? 'Saving…' : 'OK'}</YellowBtn>
        {onCancel && <GreyBtn type="button" onClick={onCancel}>Cancel</GreyBtn>}
      </div>
    </form>
  );
};
