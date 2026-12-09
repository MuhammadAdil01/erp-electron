import React, { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import api from '../../../lib/axios';
import { useAuth } from '../../../context/AuthContext';
import { useCockpit, type CockpitWidget } from '../../../hooks/useCockpit';
import { useMenuAccess } from '../../../hooks/useMenu';
import { meApi, type PredefinedDashboard } from '../../../api/me.api';
import { alertsApi } from '../../../api/administration.api';
import { arInvoicesApi, apBillsApi } from '../../../api/ar-ap.api';
import { modulesData, widgetGallery } from '../SidebarNav/menuData';
import { canOpen, holdsPermission, type MenuSubItem } from '../SidebarNav/menuVisibility';
import type { WindowType } from '../../../types/window';
import { cn } from '../../ui/ClassicERPUI';

const SHORTCUTS: WindowType[] = [
  'journalEntry', 'bpMaster', 'chartOfAccounts', 'documentPrintingSelection',
  'employeeCurrentInfo', 'payrollProcess', 'alertsManagement', 'changePassword',
];

const money = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—';
};

const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** How often KPI and dashboard widgets reload, kept to between a minute and an hour. */
function refreshSecondsOf(parameters: Record<string, unknown>): number {
  const n = Number(parameters.kpiRefreshSeconds);
  return Number.isFinite(n) && n > 0 ? Math.min(3600, Math.max(60, Math.round(n))) : 300;
}

/** The reporting window from the company's Dashboard Parameters. */
function dashboardRange(period: unknown, today = new Date()) {
  const m = today.getMonth();
  const startMonth = period === 'year' ? 0 : period === 'quarter' ? m - (m % 3) : m;
  return { from: isoDay(new Date(today.getFullYear(), startMonth, 1)), to: isoDay(today) };
}

interface Summary {
  figures: [string, string][];
  rows: [string, string][];
}

type Node = { code?: string; name: string; amount: string };

/** Headline figures and a short breakdown for each predefined dashboard. */
function summarize(id: string, data: Record<string, unknown>): Summary {
  const get = (path: string) => path.split('.').reduce<unknown>(
    (o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), data);
  const sections = (path: string) => ((get(path) as Node[] | undefined) ?? [])
    .map((n): [string, string] => [n.name, money(n.amount)]);
  switch (id) {
    case 'profit_and_loss':
      return {
        figures: [['Income', money(get('income.total'))], ['Expenses', money(get('expenses.total'))], ['Net profit', money(get('netProfit'))]],
        rows: [...sections('income.sections'), ...sections('expenses.sections')],
      };
    case 'balance_sheet':
      return {
        figures: [['Assets', money(get('assets.total'))], ['Liabilities', money(get('liabilities.total'))], ['Equity', money(get('equity.total'))]],
        rows: [...sections('assets.sections'), ...sections('liabilities.sections'), ...sections('equity.sections')],
      };
    case 'trial_balance': {
      const rows = (get('rows') as { code: string; name: string; closing: string }[] | undefined) ?? [];
      return {
        figures: [['Debit', money(get('totals.debit'))], ['Credit', money(get('totals.credit'))]],
        rows: [...rows]
          .sort((a, b) => Math.abs(Number(b.closing)) - Math.abs(Number(a.closing)))
          .slice(0, 10)
          .map((r) => [`${r.code} ${r.name}`, money(r.closing)]),
      };
    }
    default: {
      const labels = (get('bucketLabels') as string[] | undefined) ?? [];
      const rows = (get('rows') as { partner: { cardName: string }; total: string }[] | undefined) ?? [];
      return {
        figures: [['Total', money(get('totals.grandTotal'))], ...labels.map((l): [string, string] => [l, money(get(`totals.${l}`))])],
        rows: rows.slice(0, 10).map((r) => [r.partner.cardName, money(r.total)]),
      };
    }
  }
}

const Frame: React.FC<{
  title: string;
  onRemove: () => void;
  onMove: (delta: -1 | 1) => void;
  extra?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, onRemove, onMove, extra, children }) => (
  <div className="bg-white border border-[#b0b0b0] shadow-sm flex flex-col min-h-[180px] max-h-[320px]">
    <div className="flex items-center gap-1 px-2 h-[24px] bg-gradient-to-b from-[#f7f7f7] to-[#e2e2e2] border-b border-[#c0c0c0]">
      <span className="font-bold text-[11px] text-[#333] flex-1 truncate">{title}</span>
      {extra}
      <button title="Move left" onClick={() => onMove(-1)} className="p-0.5 hover:bg-black/10"><ChevronLeft className="w-3 h-3" /></button>
      <button title="Move right" onClick={() => onMove(1)} className="p-0.5 hover:bg-black/10"><ChevronRight className="w-3 h-3" /></button>
      <button title="Remove from My Cockpit" onClick={onRemove} className="p-0.5 hover:bg-red-100"><X className="w-3 h-3" /></button>
    </div>
    <div className="flex-1 overflow-auto p-2 text-[11px]">{children}</div>
  </div>
);

const Note: React.FC<{ children: React.ReactNode; error?: boolean }> = ({ children, error }) => (
  <div className={cn('text-[10.5px] italic', error ? 'text-red-700' : 'text-gray-500')}>{children}</div>
);

const CommonFunctions: React.FC<{ onOpen: (t: WindowType, title?: string) => void }> = ({ onOpen }) => {
  const access = useMenuAccess();
  const items = useMemo(() => {
    const leaves: MenuSubItem[] = [];
    const walk = (list: MenuSubItem[]) => list.forEach((i) => (i.subItems ? walk(i.subItems) : leaves.push(i)));
    walk(modulesData);
    return SHORTCUTS
      .map((w) => leaves.find((l) => l.window === w && canOpen(l, access)))
      .filter((l): l is MenuSubItem => !!l);
  }, [access]);
  if (!items.length) return <Note>None of the common functions are open to you.</Note>;
  return (
    <div className="grid grid-cols-2 gap-1">
      {items.map((i) => (
        <button key={i.id} onClick={() => onOpen(i.window!, i.title)}
          className="text-left px-2 py-1 border border-[#d0d0d0] bg-[#fafafa] hover:bg-[#ffed99] truncate">
          {i.name}
        </button>
      ))}
    </div>
  );
};

const OPEN_AR = new Set(['ISSUED', 'PARTIALLY_PAID', 'OVERDUE']);
const OPEN_AP = new Set(['APPROVED', 'PARTIALLY_PAID', 'OVERDUE']);

const OpenDocuments: React.FC = () => {
  const access = useMenuAccess();
  const { activeCompanyId } = useAuth();
  const finance = access.isSuperAdmin || access.enabledModules.includes('financials');
  const seeAr = finance && (access.isSuperAdmin || holdsPermission(access.permissions, 'financials.ar.view'));
  const seeAp = finance && (access.isSuperAdmin || holdsPermission(access.permissions, 'financials.ap.view'));
  const ar = useQuery({
    queryKey: ['cockpit', activeCompanyId, 'open-ar'],
    queryFn: () => arInvoicesApi.getAll({ take: 200 }),
    enabled: seeAr,
  });
  const ap = useQuery({
    queryKey: ['cockpit', activeCompanyId, 'open-ap'],
    queryFn: () => apBillsApi.getAll({ take: 200 }),
    enabled: seeAp,
  });
  if (!seeAr && !seeAp) return <Note>You cannot view customer or vendor documents.</Note>;
  const rows = [
    ...(ar.data ?? []).filter((d) => OPEN_AR.has(d.status)).map((d) => ({ ...d, side: 'A/R' })),
    ...(ap.data ?? []).filter((d) => OPEN_AP.has(d.status)).map((d) => ({ ...d, side: 'A/P' })),
  ].slice(0, 15);
  const error = ar.error ?? ap.error;
  return (
    <>
      {error && <Note error>{error.message}</Note>}
      {(ar.isLoading || ap.isLoading) && <Note>Loading…</Note>}
      {!rows.length && !ar.isLoading && !ap.isLoading && !error && <Note>No open documents.</Note>}
      <table className="w-full">
        <tbody>
          {rows.map((d) => (
            <tr key={`${d.side}-${d.id}`} className="border-b border-gray-100">
              <td className="pr-1 text-gray-500">{d.side}</td>
              <td className="pr-1">{d.number}</td>
              <td className="pr-1 truncate max-w-[120px]">{d.bp?.cardName ?? ''}</td>
              <td className="pr-1 text-gray-500">{d.dueDate?.slice(0, 10) ?? ''}</td>
              <td className="text-right">{money(Number(d.total) - Number(d.paid))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
};

const MessagesAndAlerts: React.FC<{ refreshSeconds: number }> = ({ refreshSeconds }) => {
  const { activeCompanyId } = useAuth();
  const qc = useQueryClient();
  const key = ['cockpit', activeCompanyId, 'alerts-inbox'];
  const inbox = useQuery({
    queryKey: key,
    queryFn: () => alertsApi.inbox(false),
    refetchInterval: refreshSeconds * 1000,
  });
  const markRead = useMutation({
    mutationFn: (ids: string[]) => alertsApi.markRead(ids),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
  if (inbox.error) return <Note error>{inbox.error.message}</Note>;
  if (inbox.isLoading) return <Note>Loading…</Note>;
  const items = (inbox.data ?? []).slice(0, 20);
  if (!items.length) return <Note>No messages.</Note>;
  return (
    <div className="flex flex-col">
      {markRead.error && <Note error>{markRead.error.message}</Note>}
      {items.map((a) => (
        <div
          key={a.id}
          onClick={() => !a.readAt && markRead.mutate([a.id])}
          title={a.readAt ? undefined : 'Mark as read'}
          className={cn('flex gap-2 py-0.5 border-b border-gray-100', !a.readAt && 'font-bold cursor-pointer hover:bg-[#fff8d0]')}
        >
          <span className={cn('w-1.5 shrink-0', a.alert.priority === 'HIGH' ? 'bg-red-500' : a.alert.priority === 'LOW' ? 'bg-gray-300' : 'bg-amber-400')} />
          <span className="flex-1 truncate">{a.subject}</span>
          <span className="text-gray-500 font-normal">{a.createdAt.slice(0, 10)}</span>
        </div>
      ))}
    </div>
  );
};

const DashboardView: React.FC<{
  widget: CockpitWidget;
  dashboards: PredefinedDashboard[];
  parameters: Record<string, unknown>;
  compact: boolean;
}> = ({ widget, dashboards, parameters, compact }) => {
  const { activeCompanyId } = useAuth();
  const dashboard = dashboards.find((d) => d.id === widget.dashboardId) ?? dashboards[0];
  const refreshSeconds = refreshSecondsOf(parameters);
  const params = dashboard?.parameters.includes('asOf')
    ? { asOf: isoDay(new Date()) }
    : dashboardRange(parameters.dashboardPeriod);
  const report = useQuery({
    queryKey: ['cockpit', activeCompanyId, 'dashboard', dashboard?.id, params],
    queryFn: () => api.get<Record<string, unknown>>(dashboard!.endpoint, { params }).then((r) => r.data),
    enabled: !!dashboard,
    refetchInterval: refreshSeconds * 1000,
  });
  if (!dashboard) return <Note>No dashboards are open to you.</Note>;
  if (report.error) return <Note error>{report.error.message}</Note>;
  if (!report.data) return <Note>Loading…</Note>;
  const summary = summarize(dashboard.id, report.data);
  return (
    <div className="flex flex-col gap-2">
      <div className={cn('grid gap-1', compact ? 'grid-cols-1' : 'grid-cols-3')}>
        {summary.figures.map(([label, value]) => (
          <div key={label} className="border border-[#e0e0e0] bg-[#fafafa] px-2 py-1">
            <div className="text-[10px] text-gray-500">{label}</div>
            <div className={cn('font-bold', compact ? 'text-[15px]' : 'text-[12px]')}>{value}</div>
          </div>
        ))}
      </div>
      {!compact && (
        <table className="w-full">
          <tbody>
            {summary.rows.map(([label, value], i) => (
              <tr key={`${label}-${i}`} className="border-b border-gray-100">
                <td className="truncate max-w-[180px]">{label}</td>
                <td className="text-right">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="text-[10px] text-gray-400">
        {'asOf' in params ? `As of ${params.asOf}` : `${params.from} to ${params.to}`}
      </div>
    </div>
  );
};

export const CockpitBoard: React.FC<{ onOpen: (t: WindowType, title?: string) => void }> = ({ onOpen }) => {
  const { activeCompanyId, user } = useAuth();
  const cockpit = useCockpit();
  const needsDashboards = cockpit.widgets.some((w) => w.kind === 'kpi' || w.kind === 'dashboard');
  const board = useQuery({
    queryKey: ['me', activeCompanyId, user?.id, 'dashboards'],
    queryFn: () => meApi.dashboards(),
    enabled: needsDashboards || cockpit.widgets.some((w) => w.kind === 'messagesAndAlerts'),
  });
  if (!cockpit.widgets.length) return null;
  const dashboards = board.data?.dashboards ?? [];
  const parameters = board.data?.parameters ?? {};
  const refreshSeconds = refreshSecondsOf(parameters);
  const title = (w: CockpitWidget) => widgetGallery.find((g) => g.kind === w.kind)?.name ?? w.kind;

  return (
    <div className="absolute inset-0 overflow-auto p-3 bg-[#f4f4f4]">
      {cockpit.error && <div className="mb-2"><Note error>{cockpit.error}</Note></div>}
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
        {cockpit.widgets.map((w) => {
          const picker = (w.kind === 'kpi' || w.kind === 'dashboard') && dashboards.length > 0 ? (
            <select
              value={w.dashboardId ?? dashboards[0].id}
              onChange={(e) => cockpit.update(w.id, { dashboardId: e.target.value })}
              className="text-[10px] border border-gray-400 bg-white h-[18px]"
            >
              {dashboards.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          ) : undefined;
          return (
            <Frame key={w.id} title={title(w)} extra={picker}
              onRemove={() => cockpit.remove(w.id)} onMove={(d) => cockpit.move(w.id, d)}>
              {w.kind === 'commonFunctions' && <CommonFunctions onOpen={onOpen} />}
              {w.kind === 'openDocuments' && <OpenDocuments />}
              {w.kind === 'messagesAndAlerts' && <MessagesAndAlerts refreshSeconds={refreshSeconds} />}
              {(w.kind === 'kpi' || w.kind === 'dashboard') && (
                board.error
                  ? <Note error>{board.error.message}</Note>
                  : board.isLoading
                    ? <Note>Loading…</Note>
                    : <DashboardView widget={w} dashboards={dashboards} parameters={parameters} compact={w.kind === 'kpi'} />
              )}
            </Frame>
          );
        })}
      </div>
    </div>
  );
};
