import api from '../lib/axios';
import { createCrudApi, type Auditable } from './crud';

// ─── Freight ──────────────────────────────────────────────────────────────────
export type FreightDistributionMethod = 'NONE' | 'EQUALLY' | 'QUANTITY' | 'VOLUME' | 'WEIGHT' | 'ROW_TOTAL';

export interface FreightCharge extends Auditable {
  code: string;
  name: string;
  revenueAccountId: string | null;
  expenseAccountId: string | null;
  taxCodeId: string | null;
  distributionMethod: FreightDistributionMethod;
  defaultAmount: string | number;
  isActive: boolean;
}
export interface FreightChargePayload {
  code: string;
  name: string;
  revenueAccountId?: string;
  expenseAccountId?: string;
  taxCodeId?: string;
  distributionMethod?: FreightDistributionMethod;
  defaultAmount?: number;
  isActive?: boolean;
}
export const freightApi = createCrudApi<FreightCharge, FreightChargePayload>('/administration/freight');

// ─── Reference Field Links ────────────────────────────────────────────────────
export const REFERENCE_FIELDS: Record<string, string[]> = {
  journal_entry: ['reference', 'ref1', 'ref2', 'ref3'],
};
export const REFERENCE_TARGETS = ['journal_entry', 'ar_invoice', 'ap_invoice'] as const;

export interface ReferenceFieldLink extends Auditable {
  documentType: string;
  referenceField: string;
  targetDocumentType: string;
  description: string | null;
  isActive: boolean;
}
export interface ReferenceFieldLinkPayload {
  documentType: string;
  referenceField: string;
  targetDocumentType: string;
  description?: string;
  isActive?: boolean;
}
export interface ResolvedReference {
  link: { targetDocumentType: string } | null;
  matches: { documentType: string; id: string; number: string; postingDate: string }[];
}
export const referenceFieldLinksApi = {
  ...createCrudApi<ReferenceFieldLink, ReferenceFieldLinkPayload>('/administration/reference-field-links'),
  resolve: (documentType: string, referenceField: string, value: string) =>
    api.get<ResolvedReference>('/reference-links/resolve', { params: { documentType, referenceField, value } })
      .then((r) => r.data),
};

// ─── Print layouts ────────────────────────────────────────────────────────────
export const PRINTABLE_DOCUMENT_TYPES = [
  'journal_entry', 'ar_invoice', 'incoming_payment', 'ap_invoice', 'outgoing_payment', 'budget_scenario',
] as const;
export type PrintableDocumentType = (typeof PRINTABLE_DOCUMENT_TYPES)[number];

export const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  journal_entry: 'Journal Entry',
  ar_invoice: 'A/R Invoice',
  incoming_payment: 'Incoming Payment',
  ap_invoice: 'A/P Invoice',
  outgoing_payment: 'Outgoing Payment',
  budget_scenario: 'Budget Scenario',
};

export type LayoutAlign = 'left' | 'center' | 'right';
export type LayoutBlock =
  | { type: 'heading'; text?: string; field?: string; align?: LayoutAlign }
  | { type: 'fields'; columns?: 1 | 2; items: { label: string; field: string }[] }
  | { type: 'lines'; columns?: number[]; showHeader?: boolean }
  | { type: 'totals' }
  | { type: 'text'; text: string; align?: LayoutAlign }
  | { type: 'spacer'; heightMm: number }
  | { type: 'divider' };

export interface PrintLayoutDefinition {
  version: 1;
  page: { size: 'A4' | 'Letter'; orientation: 'portrait' | 'landscape'; marginMm: number };
  font: { family: 'sans' | 'serif' | 'mono'; sizePt: number };
  watermarkDrafts?: boolean;
  blocks: LayoutBlock[];
}

export interface PrintLayout extends Auditable {
  documentType: string;
  name: string;
  isDefault: boolean;
  definition: PrintLayoutDefinition;
  requiredAuthorization: string | null;
}
export interface PrintLayoutPayload {
  documentType: string;
  name: string;
  isDefault?: boolean;
  definition: PrintLayoutDefinition;
  requiredAuthorization?: string;
}
export const printLayoutsApi = {
  ...createCrudApi<PrintLayout, PrintLayoutPayload>('/administration/print-layouts'),
  format: () =>
    api.get<{ fields: string[]; defaultLayout: PrintLayoutDefinition }>('/administration/print-layouts/format')
      .then((r) => r.data),
  preview: (definition: PrintLayoutDefinition) =>
    api.post<{ html: string }>('/administration/print-layouts/preview', { definition }).then((r) => r.data.html),
  duplicate: (id: string, name: string, documentType?: string) =>
    api.post<PrintLayout>(`/administration/print-layouts/${id}/duplicate`, { name, documentType }).then((r) => r.data),
  setMyDefault: (id: string) =>
    api.put<{ key: string; value: unknown }>(`/administration/print-layouts/${id}/my-default`).then((r) => r.data),
};

// ─── Server Print Configuration ───────────────────────────────────────────────
export interface ServerPrintSettings {
  enabled: boolean;
  host: string;
  port: number;
  secure: boolean;
  username: string;
  passwordSet: boolean;
  fromAddress: string;
  fromName: string;
  encryptionKeyConfigured: boolean;
}
export interface ServerPrintPayload {
  enabled?: boolean;
  host?: string;
  port?: number;
  secure?: boolean;
  username?: string;
  password?: string;
  fromAddress?: string;
  fromName?: string;
}
export const SMTP_PORTS = [25, 465, 587, 2525] as const;
export const serverPrintApi = {
  get: () => api.get<ServerPrintSettings>('/administration/server-print').then((r) => r.data),
  save: (payload: ServerPrintPayload) =>
    api.put<ServerPrintSettings>('/administration/server-print', payload).then((r) => r.data),
  test: (to: string) =>
    api.post<{ sent: boolean; to: string }>('/administration/server-print/test', { to }).then((r) => r.data),
};

// ─── Export formats (Electronic File Manager) ─────────────────────────────────
export type ExportFileType = 'CSV' | 'XML' | 'JSON';
export interface ExportField {
  source: string;
  header: string;
}
export interface ExportDefinition {
  delimiter: ',' | ';' | '\t' | '|';
  includeHeader: boolean;
  rootElement: string;
  rowElement: string;
  fields: ExportField[];
}
export interface ExportFormat extends Auditable {
  code: string;
  name: string;
  documentType: string;
  fileType: ExportFileType;
  definition: ExportDefinition;
  isActive: boolean;
}
export interface ExportFormatPayload {
  code: string;
  name: string;
  documentType: string;
  fileType?: ExportFileType;
  definition: ExportDefinition;
  isActive?: boolean;
}
export const exportFormatsApi = {
  ...createCrudApi<ExportFormat, ExportFormatPayload>('/administration/export-formats'),
  sources: () =>
    api.get<{ documentFields: string[]; lineColumns: string }>('/administration/export-formats/sources')
      .then((r) => r.data),
};

// ─── UI Configuration Templates ───────────────────────────────────────────────
export interface UiWindowSettings {
  hiddenFields: string[];
  hiddenTabs: string[];
  hiddenColumns: string[];
}
export interface UiTemplate extends Auditable {
  name: string;
  description: string | null;
  config: { windows: Record<string, UiWindowSettings> };
  users?: { id: string; name: string; email: string }[];
  userGroups?: { id: string; name: string; code: string }[];
}
export interface UiTemplatePayload {
  name: string;
  description?: string;
  config: { windows: Record<string, UiWindowSettings> };
}
export const uiTemplatesApi = {
  ...createCrudApi<UiTemplate, UiTemplatePayload>('/administration/ui-templates'),
  windows: () => api.get<string[]>('/administration/ui-templates/windows').then((r) => r.data),
  assign: (id: string, userIds: string[], groupIds: string[]) =>
    api.put<UiTemplate>(`/administration/ui-templates/${id}/assignments`, { userIds, groupIds }).then((r) => r.data),
};

// ─── Process Checklist Templates ──────────────────────────────────────────────
export interface ChecklistItem {
  id?: string;
  title: string;
  description?: string | null;
  category?: string | null;
  assigneeRole?: string | null;
  daysFromStart?: number | null;
  ordering?: number | null;
}
export interface ChecklistTemplate {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  items?: ChecklistItem[];
  _count?: { items: number };
}
export interface ChecklistTemplatePayload {
  name: string;
  description?: string;
  isActive?: boolean;
  items: ChecklistItem[];
}
export const checklistTemplatesApi = createCrudApi<ChecklistTemplate, ChecklistTemplatePayload>(
  '/administration/checklist-templates',
);

// ─── Authorizations ───────────────────────────────────────────────────────────
export type AuthorizationLevel = 'FULL' | 'READ_ONLY' | 'NONE';
export type SubjectType = 'USER' | 'USER_GROUP';
export type PermissionScope = 'OWN' | 'DEPARTMENT' | 'BRANCH' | 'ALL';

export interface AuthorizationOverride {
  level: AuthorizationLevel;
  scope: PermissionScope | null;
}
export interface AuthorizationAction {
  key: string;
  action: string;
  description?: string | null;
  /** The scope the subject ends up with, or null when it does not hold the action. */
  effective: PermissionScope | null;
  /** The scope you hold yourself; you cannot grant past it. */
  grantorHolds: PermissionScope | null;
}
export interface AuthorizationResource {
  key: string;
  label: string;
  override: AuthorizationOverride | null;
  actions: AuthorizationAction[];
}
export interface AuthorizationModule {
  key: string;
  label: string;
  override: AuthorizationOverride | null;
  resources: AuthorizationResource[];
}
export interface CustomAuthorization {
  id: string;
  code: string;
  key: string;
  name: string;
  parentKey: string | null;
  description: string | null;
  isActive: boolean;
  override?: AuthorizationOverride | null;
}
export interface AuthorizationTree {
  subject: { subjectType: SubjectType; subjectId: string };
  modules: AuthorizationModule[];
  custom: CustomAuthorization[];
}
export interface OverrideEntry {
  resourceKey: string;
  level: AuthorizationLevel | null;
  scope?: PermissionScope;
}
export interface CustomAuthorizationPayload {
  code: string;
  name: string;
  parentKey?: string;
  description?: string;
  isActive?: boolean;
}
const AUTH = '/administration/authorizations';
export const authorizationsApi = {
  tree: (subjectType: SubjectType, subjectId: string) =>
    api.get<AuthorizationTree>(`${AUTH}/tree`, { params: { subjectType, subjectId } }).then((r) => r.data),
  save: (subjectType: SubjectType, subjectId: string, entries: OverrideEntry[]) =>
    api.put<unknown>(`${AUTH}/overrides`, { subjectType, subjectId, entries }).then((r) => r.data),
  copy: (fromType: SubjectType, fromId: string, toType: SubjectType, toId: string) =>
    api.post<{ copied: number }>(`${AUTH}/copy`, { fromType, fromId, toType, toId }).then((r) => r.data),
  custom: () => api.get<CustomAuthorization[]>(`${AUTH}/custom`).then((r) => r.data),
  createCustom: (payload: CustomAuthorizationPayload) =>
    api.post<CustomAuthorization>(`${AUTH}/custom`, payload).then((r) => r.data),
  updateCustom: (id: string, payload: Partial<Omit<CustomAuthorizationPayload, 'code'>>) =>
    api.put<CustomAuthorization>(`${AUTH}/custom/${id}`, payload).then((r) => r.data),
  removeCustom: (id: string) => api.delete<{ id: string }>(`${AUTH}/custom/${id}`).then((r) => r.data),
};

// ─── Password Administration ──────────────────────────────────────────────────
export interface PasswordPolicy {
  passwordMinLength: number;
  passwordRequireUppercase: boolean;
  passwordRequireNumber: boolean;
  passwordRequireSymbol: boolean;
  passwordExpiryDays: number;
  passwordHistoryCount: number;
  maxFailedAttempts: number;
  lockoutMinutes: number;
  expiryStartedAt?: string | null;
}
export interface LockedUser {
  id: string;
  name: string;
  email: string;
  lockedUntil: string;
  failedLoginAttempts: number;
}
const PWD = '/administration/password-administration';
export const passwordAdministrationApi = {
  policy: () => api.get<PasswordPolicy>(`${PWD}/policy`).then((r) => r.data),
  savePolicy: (payload: Partial<PasswordPolicy>) => api.put<PasswordPolicy>(`${PWD}/policy`, payload).then((r) => r.data),
  lockedUsers: () => api.get<LockedUser[]>(`${PWD}/locked-users`).then((r) => r.data),
  unlock: (userId: string) => api.post<{ id: string }>(`${PWD}/users/${userId}/unlock`).then((r) => r.data),
};

// ─── Site User (platform administrators) ──────────────────────────────────────
export interface SiteUser {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  passwordChangedAt: string | null;
  createdAt: string;
}
const SITE = '/platform/site-users';
export const siteUsersApi = {
  getAll: () => api.get<SiteUser[]>(SITE).then((r) => r.data),
  create: (payload: { name: string; email: string; password: string }) =>
    api.post<SiteUser>(SITE, payload).then((r) => r.data),
  update: (id: string, payload: { name?: string; email?: string; isActive?: boolean; password?: string }) =>
    api.patch<SiteUser>(`${SITE}/${id}`, payload).then((r) => r.data),
  unlock: (id: string) => api.post<SiteUser>(`${SITE}/${id}/unlock`).then((r) => r.data),
  remove: (id: string) => api.delete<{ id: string }>(`${SITE}/${id}`).then((r) => r.data),
};

// ─── Message Preferences ──────────────────────────────────────────────────────
export type NotificationChannel = 'IN_APP' | 'EMAIL' | 'SMS' | 'WHATSAPP' | 'PUSH' | 'DESKTOP_TOAST';
export type NotificationDigest = 'IMMEDIATE' | 'HOURLY' | 'DAILY' | 'WEEKLY' | 'OFF';
export interface NotificationPreference {
  id: string;
  category: string;
  channel: NotificationChannel;
  enabled: boolean;
  digest: NotificationDigest;
}
export const notificationPreferencesApi = {
  list: () => api.get<NotificationPreference[]>('/notifications/preferences').then((r) => r.data),
  save: (payload: { category: string; channel: NotificationChannel; enabled: boolean; digest?: NotificationDigest }) =>
    api.put<NotificationPreference>('/notifications/preferences', payload).then((r) => r.data),
};

// ─── My defaults ──────────────────────────────────────────────────────────────
export const myDefaultsApi = {
  get: () =>
    api.get<{ groupName: string | null; defaults: Record<string, unknown> }>('/me/defaults').then((r) => r.data),
};
