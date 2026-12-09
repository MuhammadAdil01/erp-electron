import React from 'react';
import { cn } from './ClassicERPUI';
import { ListPlaceholder } from './ClassicWindow';

export interface RecordColumn<T> {
  header: string;
  render: (row: T) => React.ReactNode;
  align?: 'left' | 'right' | 'center';
  mono?: boolean;
  /** Element id a UI Configuration Template can hide. */
  id?: string;
}

interface Props<T extends { id: string }> {
  columns: RecordColumn<T>[];
  rows: T[];
  selectedId?: string | null;
  onSelect?: (row: T) => void;
  onOpen?: (row: T) => void;
  isLoading?: boolean;
  noCompany?: boolean;
  emptyText?: string;
  hiddenColumns?: readonly string[];
}

/** The list half of a list-and-details window. */
export function RecordList<T extends { id: string }>({
  columns, rows, selectedId, onSelect, onOpen, isLoading, noCompany, emptyText, hiddenColumns = [],
}: Props<T>) {
  const shown = columns.filter((c) => !c.id || !hiddenColumns.includes(c.id));
  const align = (a?: string) => (a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left');
  return (
    <div className="flex-1 bg-white overflow-auto custom-scrollbar min-w-0">
      <table className="w-full border-collapse text-[10.5px]">
        <thead className="sticky top-0 z-10">
          <tr className="bg-[#f0f0f0] border-b border-[#d4d0c8]">
            {shown.map((c) => (
              <th key={c.header} className={cn('py-1 px-2 border-r border-[#d4d0c8] font-bold text-[#444] whitespace-nowrap', align(c.align))}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={row.id}
              onClick={() => onSelect?.(row)}
              onDoubleClick={() => onOpen?.(row)}
              className={cn(
                'border-b border-[#f0f0f0] cursor-default',
                selectedId === row.id
                  ? 'bg-[#ffed99]'
                  : i % 2 === 0 ? 'bg-white hover:bg-blue-50/50' : 'bg-[#fafafa] hover:bg-blue-50/50',
              )}
            >
              {shown.map((c) => (
                <td key={c.header} className={cn('py-1 px-2 border-r border-[#f0f0f0]', align(c.align), c.mono && 'font-mono')}>
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <ListPlaceholder noCompany={noCompany} isLoading={isLoading} isEmpty={!isLoading && rows.length === 0} emptyText={emptyText} />
    </div>
  );
}

export const ActiveBadge: React.FC<{ active: boolean }> = ({ active }) =>
  active ? <span className="text-green-700">Active</span> : <span className="text-gray-400">Inactive</span>;

/** The details pane beside a RecordList. */
export const DetailPane: React.FC<{ title: string; width?: number; children: React.ReactNode }> = ({ title, width = 320, children }) => (
  <div style={{ width }} className="shrink-0 border-l border-[#d4d0c8] bg-white p-3 overflow-auto">
    <div className="text-[11px] font-bold text-[#333] mb-2 border-b border-[#e0e0e0] pb-1">{title}</div>
    {children}
  </div>
);

/** A scrollable tick list, used to pick users, groups and the like. */
export function CheckList<T extends { id: string }>({
  items, selected, onChange, label, disabled, height = 140,
}: {
  items: T[];
  selected: readonly string[];
  onChange: (ids: string[]) => void;
  label: (item: T) => React.ReactNode;
  disabled?: boolean;
  height?: number;
}) {
  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  return (
    <div style={{ maxHeight: height }} className="border border-[#d4d0c8] overflow-auto bg-white">
      {items.length === 0 && <div className="p-2 text-[10.5px] text-gray-400">Nothing to choose from.</div>}
      {items.map((item) => (
        <label key={item.id} className="flex items-center gap-1.5 px-1.5 py-0.5 text-[10.5px] hover:bg-blue-50/50">
          <input type="checkbox" disabled={disabled} checked={selected.includes(item.id)} onChange={() => toggle(item.id)} />
          <span className="truncate">{label(item)}</span>
        </label>
      ))}
    </div>
  );
}
