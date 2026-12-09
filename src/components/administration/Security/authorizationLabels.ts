import type { AuthorizationResource } from '../../../api/setup.api';

const MODULE_LABELS: Record<string, string> = {
  administration: 'Administration',
  financials: 'Financials',
  crm: 'CRM',
  sales: 'Sales',
  purchasing: 'Purchasing',
  inventory: 'Inventory',
  banking: 'Banking',
  production: 'Production',
  service: 'Service',
  projects: 'Projects',
  hr: 'Human Resources',
  'hr-attendance': 'Attendance',
  'hr-payroll': 'Payroll',
};

const humanize = (s: string) => {
  const words = s.replace(/[._-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export function moduleLabel(slug: string): string {
  return MODULE_LABELS[slug] ?? humanize(slug);
}

/** "View journal entries" gives "Journal entries"; otherwise the last part of the key. */
export function resourceLabel(resource: AuthorizationResource): string {
  const view = resource.actions.find((a) => a.action === 'view')?.description;
  if (view && /^View /.test(view)) return humanize(view.slice(5));
  return humanize(resource.key.split('.').slice(1).join(' ') || resource.key);
}
