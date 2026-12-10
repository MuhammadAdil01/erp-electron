import React from 'react';
import { Info } from 'lucide-react';
import { cn } from '../../../ui/ClassicERPUI';

/** Grid header cell, matching the other setup windows. */
export const Th: React.FC<{ children?: React.ReactNode; right?: boolean; className?: string }> = ({
  children, right, className,
}) => (
  <th
    className={cn(
      'py-1 px-2 border-r border-[#d4d0c8] font-bold text-[#444] whitespace-nowrap',
      right ? 'text-right' : 'text-left',
      className,
    )}
  >
    {children}
  </th>
);

export const Td: React.FC<{ children?: React.ReactNode; right?: boolean; mono?: boolean; className?: string }> = ({
  children, right, mono, className,
}) => (
  <td
    className={cn(
      'py-1 px-2 border-r border-[#f0f0f0] whitespace-nowrap',
      right && 'text-right',
      mono && 'font-mono',
      className,
    )}
  >
    {children}
  </td>
);

export const rowClass = (selected: boolean, i: number) =>
  cn(
    'border-b border-[#f0f0f0] cursor-default',
    selected ? 'bg-[#ffed99]' : i % 2 === 0 ? 'bg-white hover:bg-blue-50/50' : 'bg-[#fafafa] hover:bg-blue-50/50',
  );

const STATUS_STYLE: Record<string, string> = {
  DRAFT: 'bg-gray-100 text-gray-700 border-gray-300',
  PENDING_APPROVAL: 'bg-amber-50 text-amber-800 border-amber-300',
  APPROVED: 'bg-green-50 text-green-800 border-green-300',
  ACTIVE: 'bg-blue-50 text-blue-800 border-blue-300',
  RETURNED: 'bg-orange-50 text-orange-800 border-orange-300',
  REJECTED: 'bg-red-50 text-red-700 border-red-300',
  NOT_STARTED: 'bg-white text-gray-400 border-gray-300 border-dashed',
};

export const StatusTag: React.FC<{ status: string; label?: string }> = ({ status, label }) => (
  <span
    className={cn(
      'inline-block px-1.5 py-[1px] border rounded-[2px] text-[9.5px] font-bold uppercase tracking-wide',
      STATUS_STYLE[status] ?? STATUS_STYLE.DRAFT,
    )}
  >
    {label ?? status.replace(/_/g, ' ')}
  </span>
);

/** Says plainly that the window saves on this computer only, until its backend exists. */
export const LocalDataBanner: React.FC = () => (
  <div className="flex items-center gap-1.5 px-3 py-1 bg-[#fffbe6] border-b border-[#f0d68a] text-[10px] text-[#7a5b00] shrink-0">
    <Info className="w-3 h-3 shrink-0" />
    Frontend preview: records are saved on this computer only, until the backend for this screen is built.
  </div>
);

/** Section heading inside a detail pane. */
export const PaneTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="text-[11px] font-bold text-[#333] mb-2 border-b border-[#e0e0e0] pb-1">{children}</div>
);

export const money = (n: number | string | null | undefined) =>
  (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
