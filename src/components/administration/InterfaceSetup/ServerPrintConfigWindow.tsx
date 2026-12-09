import React, { useEffect, useState } from 'react';
import { Server } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../../context/AuthContext';
import { serverPrintApi, SMTP_PORTS, type ServerPrintPayload, type ServerPrintSettings } from '../../../api/setup.api';
import { ClassicWindow, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicInput, ClassicSel, FieldRow, YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';

interface Props {
  show: boolean;
  onClose: () => void;
  windowState: WindowState;
  setWindowState: React.Dispatch<React.SetStateAction<WindowState>>;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Form = Omit<ServerPrintSettings, 'passwordSet' | 'encryptionKeyConfigured'> & { password: string; removePassword: boolean };

const fromSettings = (s: ServerPrintSettings): Form => ({
  enabled: s.enabled, host: s.host, port: s.port, secure: s.secure, username: s.username,
  fromAddress: s.fromAddress, fromName: s.fromName, password: '', removePassword: false,
});

export const ServerPrintConfigWindow: React.FC<Props> = ({ show, onClose, windowState, setWindowState }) => {
  const { activeCompanyId, user } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState<Form | null>(null);
  const [testTo, setTestTo] = useState(user?.email ?? '');
  const [note, setNote] = useState({ error: '', status: '' });

  const settings = useQuery({
    queryKey: ['server-print', activeCompanyId],
    queryFn: serverPrintApi.get,
    enabled: show && !!activeCompanyId,
  });

  useEffect(() => {
    if (settings.data) setForm(fromSettings(settings.data));
  }, [settings.data]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setNote({ error: '', status: '' });
    setForm((f) => (f ? { ...f, [key]: value } : f));
  };

  const save = useMutation({
    mutationFn: (payload: ServerPrintPayload) => serverPrintApi.save(payload),
    onSuccess: (data) => {
      qc.setQueryData(['server-print', activeCompanyId], data);
      setNote({ error: '', status: 'Mail server settings saved.' });
    },
    onError: (e: Error) => setNote({ error: e.message, status: '' }),
  });

  const test = useMutation({
    mutationFn: () => serverPrintApi.test(testTo.trim()),
    onSuccess: (r) => setNote({ error: '', status: `Test message sent to ${r.to}.` }),
    onError: (e: Error) => setNote({ error: e.message, status: '' }),
  });

  const submit = () => {
    if (!form) return;
    if (form.enabled && (!form.host.trim() || !form.fromAddress.trim())) {
      setNote({ error: 'A mail server and a sender address are needed before it can be switched on.', status: '' });
      return;
    }
    if (form.fromAddress.trim() && !EMAIL.test(form.fromAddress.trim())) {
      setNote({ error: 'The sender address is not an e-mail address.', status: '' });
      return;
    }
    const payload: ServerPrintPayload = {
      enabled: form.enabled,
      host: form.host.trim(),
      port: form.port,
      secure: form.secure,
      username: form.username.trim(),
      fromName: form.fromName.trim(),
      ...(form.fromAddress.trim() ? { fromAddress: form.fromAddress.trim() } : {}),
      ...(form.removePassword ? { password: '' } : form.password ? { password: form.password } : {}),
    };
    save.mutate(payload);
  };

  const stored = settings.data;
  const dirty = !!form && !!stored && JSON.stringify(form) !== JSON.stringify(fromSettings(stored));

  return (
    <ClassicWindow
      title="Server Print Configuration"
      icon={<Server className="w-3.5 h-3.5 text-gray-600" />}
      show={show}
      onClose={onClose}
      windowState={windowState}
      setWindowState={setWindowState}
      minWidth={520}
      minHeight={460}
      toolbar={<StatusNote error={note.error || (settings.error as Error | null)?.message} status={note.status} />}
      footer={<span>This company's own outgoing mail server, for printed documents and alert e-mails.</span>}
    >
      <div className="flex-1 min-h-0 overflow-auto bg-white p-3">
        {!activeCompanyId && <div className="text-[10.5px] text-gray-400">Choose a company first.</div>}
        {activeCompanyId && settings.isLoading && <div className="text-[10.5px] text-gray-400">Loading…</div>}
        {form && stored && (
          <>
            {!stored.encryptionKeyConfigured && (
              <div className="mb-3 p-2 border border-amber-400 bg-amber-50 text-[10.5px] text-amber-900">
                The server has no encryption key for stored passwords, so a mail password cannot be saved.
                The system administrator needs to set SETTINGS_ENCRYPTION_KEY on the server.
              </div>
            )}
            <FieldRow label="Use this server">
              <input type="checkbox" checked={form.enabled} onChange={(e) => set('enabled', e.target.checked)} />
            </FieldRow>
            <FieldRow label="Mail server" required={form.enabled}>
              <ClassicInput value={form.host} maxLength={253} placeholder="smtp.example.com" onChange={(e) => set('host', e.target.value)} className="w-full" />
            </FieldRow>
            <FieldRow label="Port">
              <ClassicSel value={String(form.port)} onChange={(e) => set('port', Number(e.target.value))} className="w-[100px]">
                {SMTP_PORTS.map((p) => <option key={p} value={p}>{p}</option>)}
              </ClassicSel>
            </FieldRow>
            <FieldRow label="Encrypted (SSL)">
              <input type="checkbox" checked={form.secure} onChange={(e) => set('secure', e.target.checked)} />
              <span className="text-[10px] text-gray-500 ml-2">Usually on for port 465 only; the others upgrade the connection themselves.</span>
            </FieldRow>
            <FieldRow label="User name">
              <ClassicInput value={form.username} maxLength={200} autoComplete="off" onChange={(e) => set('username', e.target.value)} className="w-full" />
            </FieldRow>
            <FieldRow label="Password">
              <ClassicInput
                type="password"
                value={form.password}
                maxLength={200}
                autoComplete="new-password"
                disabled={form.removePassword || !stored.encryptionKeyConfigured}
                placeholder={stored.passwordSet ? 'Stored — type to replace' : 'Not set'}
                onChange={(e) => set('password', e.target.value)}
                className="w-full"
              />
            </FieldRow>
            {stored.passwordSet && (
              <FieldRow label="">
                <label className="flex items-center gap-1 text-[10.5px]">
                  <input type="checkbox" checked={form.removePassword} onChange={(e) => set('removePassword', e.target.checked)} />
                  Remove the stored password
                </label>
              </FieldRow>
            )}
            <FieldRow label="Sender address" required={form.enabled}>
              <ClassicInput value={form.fromAddress} maxLength={254} placeholder="erp@example.com" onChange={(e) => set('fromAddress', e.target.value)} className="w-full" />
            </FieldRow>
            <FieldRow label="Sender name">
              <ClassicInput value={form.fromName} maxLength={100} onChange={(e) => set('fromName', e.target.value)} className="w-full" />
            </FieldRow>
            <div className="text-[10px] text-gray-500 mt-1">
              The password is stored encrypted and is never shown again. Servers on private or local network addresses are refused.
            </div>
            <div className="flex gap-2 mt-3">
              <YellowBtn onClick={submit} disabled={!dirty || save.isPending}>{save.isPending ? 'Saving…' : 'Update'}</YellowBtn>
              <GreyBtn onClick={() => { setForm(fromSettings(stored)); setNote({ error: '', status: '' }); }} disabled={!dirty}>Cancel</GreyBtn>
            </div>

            <div className="mt-5 pt-3 border-t border-[#d4d0c8]">
              <div className="text-[10.5px] font-bold mb-1">Send a Test Message</div>
              <FieldRow label="To">
                <ClassicInput value={testTo} maxLength={254} onChange={(e) => setTestTo(e.target.value)} className="w-full" />
              </FieldRow>
              <div className="flex items-center gap-2 mt-1">
                <GreyBtn
                  onClick={() => test.mutate()}
                  disabled={!stored.enabled || dirty || !EMAIL.test(testTo.trim()) || test.isPending}
                >
                  {test.isPending ? 'Sending…' : 'Send Test'}
                </GreyBtn>
                <span className="text-[10px] text-gray-500">
                  {dirty ? 'Save your changes first.' : !stored.enabled ? 'Switch the server on and save first.' : 'At most 3 tests every 10 minutes.'}
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </ClassicWindow>
  );
};
