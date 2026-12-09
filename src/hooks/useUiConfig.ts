import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { meApi } from '../api/me.api';

interface Element {
  id: string;
  label: string;
}

interface WindowElements {
  title: string;
  fields: Element[];
  columns: Element[];
  tabs: Element[];
}

/**
 * The windows that apply a UI Configuration Template, and what each lets a
 * template hide. Must match the server's list of template windows; a field the
 * server needs to save a record is never offered here.
 */
export const UI_TEMPLATE_ELEMENTS: Record<string, WindowElements> = {
  'administration.user_groups': {
    title: 'User Groups',
    fields: [{ id: 'description', label: 'Description' }],
    columns: [{ id: 'description', label: 'Description' }, { id: 'members', label: 'Members' }],
    tabs: [],
  },
  'administration.predefined_text': {
    title: 'Predefined Text',
    fields: [{ id: 'name', label: 'Name' }],
    columns: [{ id: 'name', label: 'Name' }],
    tabs: [],
  },
  'administration.sales_employees': {
    title: 'Sales Employees/Buyers',
    fields: [
      { id: 'jobTitle', label: 'Job Title' }, { id: 'telephone', label: 'Telephone' },
      { id: 'mobile', label: 'Mobile' }, { id: 'fax', label: 'Fax' }, { id: 'email', label: 'E-Mail' },
      { id: 'remarks', label: 'Remarks' }, { id: 'employee', label: 'Employee' }, { id: 'user', label: 'User' },
    ],
    columns: [{ id: 'territory', label: 'Territory' }, { id: 'commissionGroup', label: 'Commission Group' }],
    tabs: [],
  },
  'administration.freight': {
    title: 'Freight',
    fields: [{ id: 'taxCode', label: 'Tax Code' }, { id: 'defaultAmount', label: 'Default Amount' }],
    columns: [{ id: 'distribution', label: 'Distribution' }, { id: 'defaultAmount', label: 'Default Amount' }],
    tabs: [],
  },
  'administration.reference_field_links': {
    title: 'Reference Field Links',
    fields: [{ id: 'description', label: 'Description' }],
    columns: [{ id: 'description', label: 'Description' }],
    tabs: [],
  },
  'administration.export_formats': {
    title: 'Electronic File Manager',
    fields: [{ id: 'xmlNames', label: 'XML element names' }],
    columns: [{ id: 'fileType', label: 'File Type' }],
    tabs: [],
  },
  'administration.checklist_templates': {
    title: 'Process Checklist Template',
    fields: [{ id: 'description', label: 'Description' }],
    columns: [{ id: 'category', label: 'Item Category' }, { id: 'assigneeRole', label: 'Assignee Role' }, { id: 'daysFromStart', label: 'Days From Start' }],
    tabs: [],
  },
  'administration.print_layouts': {
    title: 'Report and Layout Manager',
    fields: [{ id: 'requiredAuthorization', label: 'Required Authorization' }],
    columns: [{ id: 'requiredAuthorization', label: 'Required Authorization' }],
    tabs: [{ id: 'page', label: 'Page Setup' }],
  },
};

export type UiTemplateWindow = keyof typeof UI_TEMPLATE_ELEMENTS;

const NONE: readonly string[] = [];

/** What the signed-in user's UI Configuration Template hides in one window. */
export function useUiConfig(windowId: UiTemplateWindow) {
  const { user, activeCompanyId } = useAuth();
  const { data } = useQuery({
    queryKey: ['me', activeCompanyId, user?.id, 'ui-configuration'],
    queryFn: () => meApi.uiConfiguration(),
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  });
  return useMemo(() => {
    const w = data?.template?.config?.windows?.[windowId];
    const hiddenFields = w?.hiddenFields ?? NONE;
    const hiddenTabs = w?.hiddenTabs ?? NONE;
    const hiddenColumns = w?.hiddenColumns ?? NONE;
    return {
      hiddenFields,
      hiddenTabs,
      hiddenColumns,
      showField: (id: string) => !hiddenFields.includes(id),
      showTab: (id: string) => !hiddenTabs.includes(id),
    };
  }, [data, windowId]);
}
