import React from 'react';
import { cn } from '../ui/ClassicERPUI';

/*
 * Small SAP Business One–style building blocks for the Inventory screens in
 * INVENTORY GUIDELINES.pptx: yellow entry fields, grey read-only fields,
 * underlined labels, yellow buttons (the main one with an orange edge) and
 * grey grids with a # column.
 */

const fieldBase = 'h-[17px] px-1 text-[11px] outline-none border rounded-[1px] min-w-0';
const yellow = 'bg-[#fbf3b5] border-[#dcd49a] focus:bg-[#fde88a] focus:border-[#e0a800]';
const grey = 'bg-[#e8e8e8] border-[#d0d0d0] text-[#555]';

export const YInput: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({ className, ...p }) => (
  <input {...p} className={cn(fieldBase, yellow, className)} />
);

/** Plain white input (the "To" boxes and criteria fields in the selection windows). */
export const WInput: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({ className, ...p }) => (
  <input {...p} className={cn(fieldBase, 'bg-white border-[#c8c8c8] focus:border-[#e0a800]', className)} />
);

export const GInput: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({ className, ...p }) => (
  <input readOnly tabIndex={-1} {...p} className={cn(fieldBase, grey, className)} />
);

export const YSelect: React.FC<React.SelectHTMLAttributes<HTMLSelectElement> & { white?: boolean }> = ({
  className,
  white,
  children,
  ...p
}) => (
  <select
    {...p}
    className={cn(
      'h-[17px] text-[11px] outline-none border rounded-[1px] px-0.5 min-w-0',
      white ? 'bg-white border-[#c8c8c8]' : yellow,
      className,
    )}
  >
    {children}
  </select>
);

/** A label with SAP's thin rule under it, followed by its field(s). */
export const Row: React.FC<{
  label: React.ReactNode;
  labelWidth?: number;
  children?: React.ReactNode;
  className?: string;
  muted?: boolean;
}> = ({ label, labelWidth = 170, children, className, muted }) => (
  <div className={cn('flex items-center gap-1 min-h-[19px]', className)}>
    <div
      style={{ width: labelWidth }}
      className={cn(
        'shrink-0 text-[11px] leading-[17px] border-b border-[#d6d6d6] truncate',
        muted ? 'text-[#9a9a9a]' : 'text-[#222]',
      )}
    >
      {label}
    </div>
    {children}
  </div>
);

export const Check: React.FC<{
  label: React.ReactNode;
  checked?: boolean;
  onChange?: (v: boolean) => void;
  disabled?: boolean;
  className?: string;
}> = ({ label, checked, onChange, disabled, className }) => (
  <label className={cn('flex items-center gap-1.5 text-[11px] select-none', disabled ? 'text-[#9a9a9a]' : 'text-[#222] cursor-pointer', className)}>
    <input
      type="checkbox"
      className="w-[12px] h-[12px] accent-[#e0a800]"
      checked={!!checked}
      disabled={disabled}
      onChange={(e) => onChange?.(e.target.checked)}
    />
    {label}
  </label>
);

export const Radio: React.FC<{
  label: React.ReactNode;
  name: string;
  checked?: boolean;
  onChange?: () => void;
  disabled?: boolean;
}> = ({ label, name, checked, onChange, disabled }) => (
  <label className={cn('flex items-center gap-1.5 text-[11px] select-none', disabled ? 'text-[#9a9a9a]' : 'text-[#222] cursor-pointer')}>
    <input type="radio" name={name} className="w-[12px] h-[12px] accent-[#e0a800]" checked={!!checked} disabled={disabled} onChange={() => onChange?.()} />
    {label}
  </label>
);

/** Yellow SAP button; `primary` adds the orange edge the OK / Find / Add buttons carry. */
export const SapBtn: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }> = ({
  primary,
  className,
  children,
  ...p
}) => (
  <button
    type="button"
    {...p}
    className={cn(
      'relative h-[21px] min-w-[78px] px-3 text-[11px] text-[#222] border border-[#c9a227] rounded-[1px]',
      'bg-gradient-to-b from-[#fff4bf] to-[#f6cd4f] hover:from-[#fff8d6] hover:to-[#f8d566] active:to-[#e9b92e]',
      'disabled:from-[#f1f1f1] disabled:to-[#e2e2e2] disabled:border-[#c8c8c8] disabled:text-[#a0a0a0] disabled:cursor-default',
      primary && 'pl-4',
      className,
    )}
  >
    {primary && <span className="absolute left-0 top-0 bottom-0 w-[5px] bg-[#f39c12]" />}
    {children}
  </button>
);

/** The "..." browse button next to some fields. */
export const DotsBtn: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className, ...p }) => (
  <button
    type="button"
    {...p}
    className={cn('h-[15px] w-[22px] text-[10px] leading-none border border-[#b5b5b5] bg-gradient-to-b from-white to-[#e3e3e3] rounded-[1px] hover:to-[#d6d6d6]', className)}
  >
    …
  </button>
);

/** Row of SAP-style folder tabs. */
export function SapTabs<T extends string>({
  tabs,
  active,
  onChange,
  stretch,
}: {
  tabs: readonly T[];
  active: T;
  onChange: (t: T) => void;
  stretch?: boolean;
}) {
  return (
    <div className="flex items-end border-b border-[#a8a8a8] px-1 shrink-0">
      {tabs.map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => onChange(t)}
          className={cn(
            'h-[20px] px-4 text-[11px] border border-b-0 rounded-t-[3px] -mb-px whitespace-nowrap',
            stretch && 'flex-1',
            t === active
              ? 'bg-[#f7f7f7] border-[#a8a8a8] text-black relative z-10 h-[22px]'
              : 'bg-gradient-to-b from-[#f4f4f4] to-[#dcdcdc] border-[#b8b8b8] text-[#333] hover:from-white',
          )}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

export interface GridCol {
  key: string;
  label: string;
  width?: number;
  /** Grey (read-only) column, as SAP shades derived columns. */
  shaded?: boolean;
  /** Renders a checkbox in each cell. */
  checkbox?: boolean;
  align?: 'left' | 'right' | 'center';
}

/**
 * Grey-headed grid with the SAP "#" column. Editable cells are white, shaded
 * columns grey; empty filler rows keep the look of the screenshots.
 */
export function SapGrid({
  cols,
  rows,
  minRows = 6,
  onCell,
  selected,
  onSelect,
  numbered = true,
  className,
  rowHeight = 20,
}: {
  cols: GridCol[];
  rows: Record<string, string | boolean>[];
  minRows?: number;
  onCell?: (row: number, key: string, value: string | boolean) => void;
  selected?: number | null;
  onSelect?: (row: number) => void;
  numbered?: boolean;
  className?: string;
  rowHeight?: number;
}) {
  const filler = Math.max(0, minRows - rows.length);
  return (
    <div className={cn('border border-[#b8b8b8] bg-[#e9e9e9] overflow-auto', className)}>
      <table className="border-collapse text-[11px] w-full table-fixed">
        <colgroup>
          {numbered && <col style={{ width: 26 }} />}
          {cols.map((c) => (
            <col key={c.key} style={c.width ? { width: c.width } : undefined} />
          ))}
        </colgroup>
        <thead className="sticky top-0 z-10">
          <tr className="bg-gradient-to-b from-[#f3f3f3] to-[#dedede]">
            {numbered && <th className="border border-[#c4c4c4] font-normal text-left px-1 h-[22px]">#</th>}
            {cols.map((c) => (
              <th key={c.key} className="border border-[#c4c4c4] font-normal text-left px-1 h-[22px] truncate">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={i}
              onClick={() => onSelect?.(i)}
              style={{ height: rowHeight }}
              className={cn(selected === i && 'outline outline-1 outline-[#e0a800]')}
            >
              {numbered && (
                <td className={cn('border border-[#d0d0d0] px-1', selected === i ? 'bg-[#fde88a]' : 'bg-[#e4e4e4]')}>{i + 1}</td>
              )}
              {cols.map((c) => {
                const v = r[c.key];
                if (c.checkbox) {
                  return (
                    <td key={c.key} className="border border-[#d0d0d0] bg-white text-center">
                      <input
                        type="checkbox"
                        className="w-[12px] h-[12px] accent-[#e0a800] align-middle"
                        checked={!!v}
                        onChange={(e) => onCell?.(i, c.key, e.target.checked)}
                      />
                    </td>
                  );
                }
                return (
                  <td key={c.key} className={cn('border border-[#d0d0d0] p-0', c.shaded ? 'bg-[#e4e4e4]' : 'bg-white')}>
                    {onCell && !c.shaded ? (
                      <input
                        value={String(v ?? '')}
                        onChange={(e) => onCell(i, c.key, e.target.value)}
                        className={cn('w-full h-full px-1 bg-transparent outline-none focus:bg-[#fde88a]', c.align === 'right' && 'text-right')}
                      />
                    ) : (
                      <div className={cn('px-1 truncate', c.align === 'right' && 'text-right')}>{String(v ?? '')}</div>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
          {Array.from({ length: filler }).map((_, i) => (
            <tr key={`f${i}`} style={{ height: rowHeight }}>
              {numbered && <td className="border border-[#d0d0d0] bg-[#e4e4e4]" />}
              {cols.map((c) => (
                <td key={c.key} className={cn('border border-[#d0d0d0]', c.shaded ? 'bg-[#e4e4e4]' : 'bg-white')} />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Grey section body under a tab row. */
export const Panel: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <div className={cn('bg-[#f7f7f7] border border-t-0 border-[#a8a8a8] p-3', className)}>{children}</div>
);

/** Underlined small heading ("Inventory Level", "Business Partner", "Items"). */
export const SubHead: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <div className={cn('text-[11px] text-[#222] underline underline-offset-2', className)}>{children}</div>
);

/** dd.mm.yy, the date format the guideline screenshots use. */
export const shortDate = (d: Date) =>
  `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getFullYear()).slice(2)}`;

/** Item / BP property names exactly as SAP seeds them: "Items Property 1" … 64. */
export const propertyNames = (prefix: string, count = 64) =>
  Array.from({ length: count }, (_, i) => `${prefix} ${i + 1}`);
