import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { meApi } from '../api/me.api';
import type { WidgetKind } from '../components/layout/SidebarNav/menuData';

export interface CockpitWidget {
  id: string;
  kind: WidgetKind;
  /** Dashboard and KPI widgets: the predefined dashboard they show. */
  dashboardId?: string;
}

export const MAX_WIDGETS = 12;
const KINDS: readonly WidgetKind[] = ['commonFunctions', 'openDocuments', 'messagesAndAlerts', 'kpi', 'dashboard'];

export function parseCockpit(raw: unknown): CockpitWidget[] {
  const list = (raw as { widgets?: unknown } | null)?.widgets;
  if (!Array.isArray(list)) return [];
  return list
    .filter((w): w is CockpitWidget =>
      !!w && typeof w === 'object'
      && typeof (w as CockpitWidget).id === 'string'
      && KINDS.includes((w as CockpitWidget).kind))
    .map((w) => ({ id: w.id, kind: w.kind, dashboardId: typeof w.dashboardId === 'string' ? w.dashboardId : undefined }))
    .slice(0, MAX_WIDGETS);
}

export function useCockpit() {
  const { user, activeCompanyId } = useAuth();
  const qc = useQueryClient();
  const key = ['me', activeCompanyId, user?.id, 'cockpit'] as const;

  const query = useQuery({
    queryKey: key,
    queryFn: () => meApi.getPreference('cockpit'),
    enabled: !!user,
  });
  const widgets = useMemo(() => parseCockpit(query.data), [query.data]);

  const save = useMutation({
    mutationFn: (next: CockpitWidget[]) => meApi.savePreference('cockpit', { widgets: next }),
    onSuccess: (value) => qc.setQueryData(key, value),
  });

  const write = (next: CockpitWidget[]) => save.mutate(next);

  return {
    widgets,
    isLoading: query.isLoading,
    error: (save.error ?? query.error)?.message ?? null,
    isFull: widgets.length >= MAX_WIDGETS,
    /** False when My Cockpit already holds the most widgets it can. */
    add: (kind: WidgetKind, dashboardId?: string): boolean => {
      if (widgets.length >= MAX_WIDGETS) return false;
      write([...widgets, { id: crypto.randomUUID(), kind, ...(dashboardId ? { dashboardId } : {}) }]);
      return true;
    },
    remove: (id: string) => write(widgets.filter((w) => w.id !== id)),
    update: (id: string, patch: Partial<Omit<CockpitWidget, 'id' | 'kind'>>) =>
      write(widgets.map((w) => (w.id === id ? { ...w, ...patch } : w))),
    move: (id: string, delta: -1 | 1) => {
      const i = widgets.findIndex((w) => w.id === id);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= widgets.length) return;
      const next = [...widgets];
      [next[i], next[j]] = [next[j], next[i]];
      write(next);
    },
  };
}
