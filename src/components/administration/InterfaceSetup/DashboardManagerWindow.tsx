import React, { useState } from 'react';
import { LayoutDashboard } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../context/AuthContext';
import { useCockpit, MAX_WIDGETS } from '../../../hooks/useCockpit';
import { meApi, type PredefinedDashboard } from '../../../api/me.api';
import { ClassicWindow, StatusNote, ToolBtn, type WindowState } from '../../ui/ClassicWindow';
import { FieldRow } from '../../ui/ClassicERPUI';
import { RecordList, DetailPane } from '../../ui/RecordList';

interface Props {
  show: boolean;
  onClose: () => void;
  windowState: WindowState;
  setWindowState: React.Dispatch<React.SetStateAction<WindowState>>;
}

const PARAMETER_LABELS: Record<string, string> = { from: 'From', to: 'To', asOf: 'As of' };
const describeParameters = (d: PredefinedDashboard) =>
  d.parameters.includes('asOf') ? 'Today' : 'The period set in Dashboard Parameters';

export const DashboardManagerWindow: React.FC<Props> = ({ show, onClose, windowState, setWindowState }) => {
  const { activeCompanyId, user } = useAuth();
  const cockpit = useCockpit();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [status, setStatus] = useState('');

  const board = useQuery({
    queryKey: ['me', activeCompanyId, user?.id, 'dashboards'],
    queryFn: () => meApi.dashboards(),
    enabled: show && !!user,
  });
  const dashboards = board.data?.dashboards ?? [];
  const selected = dashboards.find((d) => d.id === selectedId) ?? null;
  const onCockpit = (id: string) => cockpit.widgets.filter((w) => w.dashboardId === id).length;

  const add = (kind: 'dashboard' | 'kpi') => {
    if (!selected) return;
    setStatus(cockpit.add(kind, selected.id)
      ? `${selected.name} added to My Cockpit as a ${kind === 'kpi' ? 'KPI' : 'dashboard'}.`
      : '');
  };

  return (
    <ClassicWindow
      title="Dashboard Manager"
      icon={<LayoutDashboard className="w-3.5 h-3.5 text-gray-600" />}
      show={show}
      onClose={onClose}
      windowState={windowState}
      setWindowState={setWindowState}
      minWidth={640}
      minHeight={380}
      toolbar={
        <>
          <ToolBtn onClick={() => add('dashboard')} disabled={!selected || cockpit.isFull}>Add as Dashboard</ToolBtn>
          <ToolBtn onClick={() => add('kpi')} disabled={!selected || cockpit.isFull}>Add as KPI</ToolBtn>
          <StatusNote
            error={cockpit.isFull ? `My Cockpit is full (${MAX_WIDGETS} widgets). Remove one to add another.` : cockpit.error ?? (board.error as Error | null)?.message}
            status={status}
          />
        </>
      }
      footer={<span>{dashboards.length} dashboard{dashboards.length === 1 ? '' : 's'} you can open · {cockpit.widgets.length} of {MAX_WIDGETS} widgets on My Cockpit</span>}
    >
      <div className="flex flex-1 min-h-0">
        <RecordList
          rows={dashboards}
          selectedId={selectedId}
          onSelect={(d) => { setSelectedId(d.id); setStatus(''); }}
          isLoading={board.isLoading}
          emptyText="No dashboards. Each one is built on a report, and you can only see those whose module and report access you hold."
          columns={[
            { header: 'Dashboard', render: (d) => d.name },
            { header: 'Figures as of', render: describeParameters },
            { header: 'On My Cockpit', align: 'right', render: (d) => onCockpit(d.id) || '' },
          ]}
        />
        <DetailPane title="Details">
          {!selected && <div className="text-[10.5px] text-gray-400 mt-6 text-center">Select a dashboard.</div>}
          {selected && (
            <>
              <FieldRow label="Dashboard">{selected.name}</FieldRow>
              <FieldRow label="Report">{selected.endpoint.split('/').slice(-1)[0].replace(/-/g, ' ')}</FieldRow>
              <FieldRow label="Parameters">{selected.parameters.map((p) => PARAMETER_LABELS[p] ?? p).join(', ')}</FieldRow>
              <div className="text-[10px] text-gray-500 mt-2">
                A dashboard widget shows the headline figures and a short breakdown; a KPI widget shows the figures only.
                Both reload on the interval set in Dashboard Parameters.
              </div>
            </>
          )}
        </DetailPane>
      </div>
    </ClassicWindow>
  );
};
