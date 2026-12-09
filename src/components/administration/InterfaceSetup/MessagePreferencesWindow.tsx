import React, { useMemo, useState } from 'react';
import { Mail } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ALERT_EVENTS } from '../../../api/administration.api';
import { notificationPreferencesApi, type NotificationPreference } from '../../../api/setup.api';
import { ClassicWindow, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicSel, YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';

interface Props {
  show: boolean;
  onClose: () => void;
  windowState: WindowState;
  setWindowState: React.Dispatch<React.SetStateAction<WindowState>>;
}

type EmailChoice = 'IMMEDIATE' | 'OFF';

const ROWS = ALERT_EVENTS.map((e) => ({ category: `alert.${e.key}`, label: e.label }));

/**
 * The server's rule: a preference for the message type wins over the "*" one,
 * and only immediate delivery sends anything, as digests would need a
 * scheduled job.
 */
function effectiveEmail(prefs: NotificationPreference[], category: string): EmailChoice {
  const email = prefs.filter((p) => p.channel === 'EMAIL');
  const pref = email.find((p) => p.category === category) ?? email.find((p) => p.category === '*');
  return pref?.enabled && pref.digest === 'IMMEDIATE' ? 'IMMEDIATE' : 'OFF';
}

export const MessagePreferencesWindow: React.FC<Props> = ({ show, onClose, windowState, setWindowState }) => {
  const qc = useQueryClient();
  const [edits, setEdits] = useState<Record<string, EmailChoice>>({});
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const prefsQuery = useQuery({
    queryKey: ['notification-preferences'],
    queryFn: notificationPreferencesApi.list,
    enabled: show,
  });

  const stored = useMemo(() => {
    const prefs = prefsQuery.data ?? [];
    return Object.fromEntries(ROWS.map((r) => [r.category, effectiveEmail(prefs, r.category)])) as Record<string, EmailChoice>;
  }, [prefsQuery.data]);

  const changed = ROWS.filter((r) => edits[r.category] && edits[r.category] !== stored[r.category]);

  const saveMut = useMutation({
    mutationFn: async () => {
      for (const r of changed) {
        const choice = edits[r.category];
        await notificationPreferencesApi.save({
          category: r.category,
          channel: 'EMAIL',
          enabled: choice === 'IMMEDIATE',
          digest: choice,
        });
      }
    },
    onSuccess: () => {
      setEdits({});
      setError('');
      setStatus('Message preferences saved.');
      void qc.invalidateQueries({ queryKey: ['notification-preferences'] });
    },
    onError: (e: Error) => {
      setStatus('');
      setError(e.message);
      void qc.invalidateQueries({ queryKey: ['notification-preferences'] });
    },
  });

  return (
    <ClassicWindow
      title="Message Preferences"
      icon={<Mail className="w-3.5 h-3.5 text-gray-600" />}
      show={show}
      onClose={onClose}
      windowState={windowState}
      setWindowState={setWindowState}
      minWidth={560}
      minHeight={300}
      toolbar={<StatusNote error={error || (prefsQuery.error as Error | null)?.message} status={status} />}
      footer={<span>Your own settings. They apply in every company you work in.</span>}
    >
      <div className="flex-1 min-h-0 overflow-auto bg-white p-3">
        <table className="w-full border-collapse text-[10.5px]">
          <thead>
            <tr className="bg-[#f0f0f0] border-b border-[#d4d0c8] text-left">
              <th className="px-2 py-1 border-r border-[#d4d0c8] font-bold text-[#444]">Message</th>
              <th className="px-2 py-1 border-r border-[#d4d0c8] font-bold text-[#444] w-[90px] text-center">In the App</th>
              <th className="px-2 py-1 font-bold text-[#444] w-[140px]">By E-mail</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.category} className="border-b border-[#f0f0f0]">
                <td className="px-2 py-1 border-r border-[#f0f0f0]">{r.label}</td>
                <td className="px-2 py-1 border-r border-[#f0f0f0] text-center">
                  <input type="checkbox" checked disabled title="Always shown in My Cockpit" />
                </td>
                <td className="px-2 py-1">
                  <ClassicSel
                    value={edits[r.category] ?? stored[r.category]}
                    disabled={prefsQuery.isLoading || saveMut.isPending}
                    onChange={(e) => {
                      const value = e.target.value as EmailChoice;
                      setStatus('');
                      setEdits((prev) => ({ ...prev, [r.category]: value }));
                    }}
                    className="w-full"
                  >
                    <option value="IMMEDIATE">Immediately</option>
                    <option value="OFF">Off</option>
                  </ClassicSel>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="text-[10px] text-gray-500 mt-3 space-y-1 max-w-[520px]">
          <div>You receive an alert only when an administrator has subscribed you to it in Alerts Management.</div>
          <div>
            E-mail goes through your company's mail server (Server Print Configuration), or the server-wide one when
            the company has none. Without either, the message still appears in the app.
          </div>
        </div>

        <div className="flex gap-2 mt-3">
          <YellowBtn onClick={() => saveMut.mutate()} disabled={!changed.length || saveMut.isPending}>
            {saveMut.isPending ? 'Saving…' : 'Update'}
          </YellowBtn>
          <GreyBtn onClick={() => { setEdits({}); setStatus(''); setError(''); }} disabled={!Object.keys(edits).length}>
            Cancel
          </GreyBtn>
        </div>
      </div>
    </ClassicWindow>
  );
};
