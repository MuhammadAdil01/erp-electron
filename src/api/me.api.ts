import api from '../lib/axios';

export type PreferenceKey = 'menuStructure' | 'cockpit' | `printLayout.${string}`;

export interface UiWindowConfig {
  hiddenFields: string[];
  hiddenTabs: string[];
  hiddenColumns: string[];
}

export interface UiConfiguration {
  template: { id: string; name: string; config: { windows?: Record<string, UiWindowConfig> } } | null;
  windows: string[];
}

export interface PredefinedDashboard {
  id: string;
  name: string;
  module: string;
  permission: string;
  endpoint: string;
  parameters: string[];
}

export const meApi = {
  getPreference: <T = unknown>(key: PreferenceKey) =>
    api.get<{ key: string; value: T | null }>(`/me/preferences/${key}`).then((r) => r.data.value),

  savePreference: <T>(key: PreferenceKey, value: T) =>
    api.put<{ key: string; value: T | null }>(`/me/preferences/${key}`, { value }).then((r) => r.data.value),

  resetPreference: (key: PreferenceKey) =>
    api.delete<{ key: string; value: null }>(`/me/preferences/${key}`).then((r) => r.data.value),

  uiConfiguration: () => api.get<UiConfiguration>('/me/ui-configuration').then((r) => r.data),

  dashboards: () =>
    api.get<{ parameters: Record<string, unknown>; dashboards: PredefinedDashboard[] }>('/me/dashboards')
      .then((r) => r.data),
};
