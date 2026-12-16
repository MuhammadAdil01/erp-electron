import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../context/AuthContext';
import type { BpCardType } from '../../../api/crm.api';
import { searchActiveItems, searchBps, searchItems, type PickedRef } from '../pickerSearch';
import { cn } from '../../ui/ClassicERPUI';
import { YInput } from '../ui';


const Picker: React.FC<{
  value: PickedRef | null;
  onPick: (v: PickedRef | null) => void;
  search: (term: string) => Promise<PickedRef[]>;
  queryName: string;
  className?: string;
  autoFocus?: boolean;
  disabled?: boolean;
}> = ({ value, onPick, search, queryName, className, autoFocus, disabled }) => {
  const { activeCompanyId } = useAuth();
  const [text, setText] = useState(value?.code ?? '');
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState('');
  useEffect(() => { setText(value?.code ?? ''); }, [value?.id, value?.code]);
  useEffect(() => {
    const t = setTimeout(() => setTerm(text), 250);
    return () => clearTimeout(t);
  }, [text]);
  const q = useQuery({
    queryKey: ['inventory-ref', queryName, activeCompanyId, term],
    queryFn: () => search(term),
    enabled: open && !!activeCompanyId,
  });
  return (
    <div className={cn('relative', className)}>
      <YInput
        className="w-full pr-4"
        value={text}
        autoFocus={autoFocus}
        disabled={disabled}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          if (!e.target.value) onPick(null);
        }}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          const exact = q.data?.find((r) => r.code.toLowerCase() === text.trim().toLowerCase());
          const pick = exact ?? (q.data?.length === 1 ? q.data[0] : undefined);
          if (pick) { onPick(pick); setOpen(false); }
        }}
      />
      <span className="absolute right-1 top-1/2 -translate-y-1/2 w-[11px] h-[11px] rounded-full border border-[#9aa] bg-[#eef] text-[7px] leading-[9px] text-center text-[#567] pointer-events-none">≡</span>
      {open && (
        <div className="absolute left-0 top-[18px] z-30 min-w-[260px] max-h-[180px] overflow-auto bg-white border border-[#a8a8a8] shadow text-[11px]">
          {q.isLoading && <div className="px-1 py-0.5 text-[#777]">Loading…</div>}
          {q.error && <div className="px-1 py-0.5 text-[#b00020]">{q.error instanceof Error ? q.error.message : 'Lookup failed'}</div>}
          {q.data?.length === 0 && <div className="px-1 py-0.5 text-[#777]">No matching records found</div>}
          {q.data?.map((r) => (
            <div
              key={r.id}
              className="px-1 py-0.5 hover:bg-[#fde88a] cursor-default whitespace-nowrap"
              onMouseDown={(e) => {
                e.preventDefault();
                onPick(r);
                setOpen(false);
              }}
            >
              {r.code} - {r.name}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ItemPicker: React.FC<Omit<React.ComponentProps<typeof Picker>, 'search' | 'queryName'> & { activeOnly?: boolean }> = ({
  activeOnly,
  ...p
}) => (
  <Picker {...p} search={activeOnly ? searchActiveItems : searchItems} queryName={activeOnly ? 'items-active' : 'items'} />
);

export const BpPicker: React.FC<Omit<React.ComponentProps<typeof Picker>, 'search' | 'queryName'> & { cardType?: BpCardType }> = ({
  cardType,
  ...p
}) => <Picker {...p} search={(t) => searchBps(t, cardType)} queryName={`bps-${cardType ?? 'all'}`} />;
