import React, { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../../context/AuthContext';
import { settingsApi } from '../../../api/administration.api';
import { ClassicWindow, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicSel, FieldRow, YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';

interface Props {
  show: boolean;
  onClose: () => void;
  windowState: WindowState;
  setWindowState: React.Dispatch<React.SetStateAction<WindowState>>;
}

const REFRESH = [
  { value: 60, label: 'Every minute' },
  { value: 300, label: 'Every 5 minutes' },
  { value: 900, label: 'Every 15 minutes' },
  { value: 1800, label: 'Every 30 minutes' },
  { value: 3600, label: 'Every hour' },
];
const PERIODS = [
  { value: 'month', label: 'This month to date' },
  { value: 'quarter', label: 'This quarter to date' },
  { value: 'year', label: 'This year to date' },
];

type Values = { kpiRefreshSeconds: number; dashboardPeriod: string };

export const DashboardParametersWindow: React.FC<Props> = ({ show, onClose, windowState, setWindowState }) => {
  const { activeCompanyId } = useAuth();
  const qc = useQueryClient();
  const [edits, setEdits] = useState<Partial<Values>>({});
  const [note, setNote] = useState({ error: '', status: '' });

  const group = useQuery({
    queryKey: ['settings-group', activeCompanyId, 'cockpit'],
    queryFn: () => settingsApi.getGroup('cockpit'),
    enabled: show && !!activeCompanyId,
  });
  const stored: Values = {
    kpiRefreshSeconds: REFRESH.some((r) => r.value === Number(group.data?.kpiRefreshSeconds)) ? Number(group.data?.kpiRefreshSeconds) : 300,
    dashboardPeriod: PERIODS.some((p) => p.value === group.data?.dashboardPeriod) ? String(group.data?.dashboardPeriod) : 'month',
  };
  const values: Values = { ...stored, ...edits };
  const dirty = values.kpiRefreshSeconds !== stored.kpiRefreshSeconds || values.dashboardPeriod !== stored.dashboardPeriod;

  const save = useMutation({
    mutationFn: () => settingsApi.saveGroup('cockpit', values),
    onSuccess: () => {
      setEdits({});
      setNote({ error: '', status: 'Dashboard parameters saved for everyone in this company.' });
      void qc.invalidateQueries({ queryKey: ['settings-group', activeCompanyId, 'cockpit'] });
      void qc.invalidateQueries({ queryKey: ['me', activeCompanyId] });
    },
    onError: (e: Error) => setNote({ error: e.message, status: '' }),
  });

  return (
    <ClassicWindow
      title="Dashboard Parameters - Setup"
      icon={<SlidersHorizontal className="w-3.5 h-3.5 text-gray-600" />}
      show={show}
      onClose={onClose}
      windowState={windowState}
      setWindowState={setWindowState}
      minWidth={440}
      minHeight={240}
      toolbar={<StatusNote error={note.error || (group.error as Error | null)?.message} status={note.status} />}
      footer={<span>Company settings for every My Cockpit dashboard and KPI.</span>}
    >
      <div className="flex-1 min-h-0 overflow-auto bg-white p-3">
        {!activeCompanyId ? (
          <div className="text-[10.5px] text-gray-400">Choose a company first.</div>
        ) : (
          <>
            <FieldRow label="Reload figures">
              <ClassicSel
                value={String(values.kpiRefreshSeconds)}
                onChange={(e) => { setNote({ error: '', status: '' }); setEdits((x) => ({ ...x, kpiRefreshSeconds: Number(e.target.value) })); }}
                className="w-[180px]"
                disabled={group.isLoading}
              >
                {REFRESH.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </ClassicSel>
            </FieldRow>
            <FieldRow label="Reporting period">
              <ClassicSel
                value={values.dashboardPeriod}
                onChange={(e) => { setNote({ error: '', status: '' }); setEdits((x) => ({ ...x, dashboardPeriod: e.target.value })); }}
                className="w-[180px]"
                disabled={group.isLoading}
              >
                {PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </ClassicSel>
            </FieldRow>
            <div className="text-[10px] text-gray-500 mt-1">
              The period applies to Profit and Loss and Trial Balance. Balance Sheet and the aging dashboards always show today.
            </div>
            <div className="flex gap-2 mt-3">
              <YellowBtn onClick={() => save.mutate()} disabled={!dirty || save.isPending}>{save.isPending ? 'Saving…' : 'Update'}</YellowBtn>
              <GreyBtn onClick={() => setEdits({})} disabled={!dirty}>Cancel</GreyBtn>
            </div>
          </>
        )}
      </div>
    </ClassicWindow>
  );
};
