import type { LayoutBlock } from '../../../api/setup.api';

export const LAYOUT_FIELD_LABELS: Record<string, string> = {
  'company.name': 'Company name',
  title: 'Document title',
  number: 'Number',
  postingDate: 'Posting date',
  dueDate: 'Due date',
  reference: 'Reference',
  remarks: 'Remarks',
  currency: 'Currency',
  status: 'Status',
  'partner.code': 'Partner code',
  'partner.name': 'Partner name',
  'partner.email': 'Partner e-mail',
  'partner.phone': 'Partner phone',
  'partner.taxId': 'Partner tax ID',
  'partner.address': 'Partner address',
};

export const BLOCK_TYPES: { type: LayoutBlock['type']; label: string }[] = [
  { type: 'heading', label: 'Heading' },
  { type: 'fields', label: 'Fields' },
  { type: 'lines', label: 'Document lines' },
  { type: 'totals', label: 'Totals' },
  { type: 'text', label: 'Text' },
  { type: 'spacer', label: 'Space' },
  { type: 'divider', label: 'Divider' },
];

export const MAX_TEXT = 500;
export const MAX_LABEL = 80;

export function newBlock(type: LayoutBlock['type']): LayoutBlock {
  switch (type) {
    case 'heading': return { type, field: 'title', align: 'left' };
    case 'fields': return { type, columns: 2, items: [{ label: 'Number', field: 'number' }] };
    case 'lines': return { type, showHeader: true };
    case 'totals': return { type };
    case 'text': return { type, text: 'Text', align: 'left' };
    case 'spacer': return { type, heightMm: 6 };
    case 'divider': return { type };
  }
}

const fieldLabel = (f: string | undefined) => (f ? LAYOUT_FIELD_LABELS[f] ?? f : '');

/** One line describing a block, for the block list. */
export function describeBlock(b: LayoutBlock): string {
  switch (b.type) {
    case 'heading': return `Heading: ${b.field ? `[${fieldLabel(b.field)}]` : b.text ?? ''}`;
    case 'fields': return `Fields (${b.items.length}): ${b.items.map((i) => i.label).join(', ')}`;
    case 'lines': return b.columns?.length ? `Document lines, columns ${b.columns.map((c) => c + 1).join(', ')}` : 'Document lines, all columns';
    case 'totals': return 'Totals';
    case 'text': return `Text: ${b.text.length > 40 ? `${b.text.slice(0, 40)}…` : b.text}`;
    case 'spacer': return `Space, ${b.heightMm} mm`;
    case 'divider': return 'Divider';
  }
}

/**
 * Column numbers as people count them ("1, 3, 4") to the positions the
 * layout stores ([0, 2, 3]). Empty means every column.
 */
export function parseColumns(text: string): { columns?: number[]; error?: string } {
  const parts = text.split(',').map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return {};
  const nums = parts.map(Number);
  if (nums.some((n) => !Number.isInteger(n) || n < 1 || n > 30)) {
    return { error: 'Columns are numbers from 1 to 30, separated by commas.' };
  }
  return { columns: nums.map((n) => n - 1) };
}

export function formatColumns(columns: number[] | undefined): string {
  return columns?.length ? columns.map((c) => c + 1).join(', ') : '';
}

export function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}
