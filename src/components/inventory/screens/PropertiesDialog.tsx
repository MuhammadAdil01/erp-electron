import React, { useState } from 'react';
import { SquareArrowOutUpRight } from 'lucide-react';
import { Check, Radio, SapBtn } from '../ui';
import { cn } from '../../ui/ClassicERPUI';
import { useSetupRef } from '../useInventoryRefs';
import { usePropertySelection, type PropertyKind, type PropertySelection } from '../propertySelection';

export const PropertiesDialog: React.FC<{ kind: PropertyKind; close: () => void }> = ({ kind, close }) => {
  const saved = usePropertySelection((s) => s[kind]);
  const setSel = usePropertySelection((s) => s.setSel);
  const [sel, setLocal] = useState<PropertySelection>(saved);
  const namesQ = useSetupRef(kind === 'bp' ? 'bp-properties' : 'item-properties');
  const names = (namesQ.data ?? []).map((p) => ({ idx: Number(p.number) - 1, name: String(p.name) }));
  const off = sel.ignore;

  const toggle = (i: number) =>
    setLocal((s) => ({ ...s, selected: s.selected.includes(i) ? s.selected.filter((x) => x !== i) : [...s.selected, i] }));

  return (
    <div className="flex flex-col h-full bg-[#f7f7f7] p-3">
      <div className="flex-1 min-h-0 border border-[#c8c8c8] bg-[#f7f7f7] p-4 flex flex-col">
        <Check label={<span><u>I</u>gnore Properties</span>} checked={sel.ignore} onChange={(v) => setLocal((s) => ({ ...s, ignore: v }))} />
        <div className="flex items-center gap-6 mt-2 ml-5">
          <span className="text-[11px] w-[80px] border-b border-[#d6d6d6]">Link</span>
          <Radio name={`prop-link-${kind}`} label={<u>Or</u>} checked={sel.link === 'or'} disabled={off} onChange={() => setLocal((s) => ({ ...s, link: 'or' }))} />
          <Radio name={`prop-link-${kind}`} label={<u>And</u>} checked={sel.link === 'and'} disabled={off} onChange={() => setLocal((s) => ({ ...s, link: 'and' }))} />
        </div>
        <Check
          className="mt-2 ml-5"
          label={<span>E<u>x</u>actly Match</span>}
          checked={sel.exactlyMatch}
          disabled={off}
          onChange={(v) => setLocal((s) => ({ ...s, exactlyMatch: v }))}
        />

        <div className="mt-3 flex-1 min-h-[150px] border border-[#b8b8b8] bg-[#e9e9e9] overflow-auto">
          <table className="border-collapse text-[11px] w-full table-fixed">
            <colgroup><col style={{ width: 28 }} /><col /><col style={{ width: 110 }} /></colgroup>
            <thead className="sticky top-0 z-10">
              <tr className="bg-gradient-to-b from-[#f3f3f3] to-[#dedede]">
                <th className="border border-[#c4c4c4] font-normal text-left px-1 h-[22px]">#</th>
                <th className="border border-[#c4c4c4] font-normal text-left px-1">Property</th>
                <th className="border border-[#c4c4c4] font-normal text-right px-1">
                  <SquareArrowOutUpRight className="w-3.5 h-3.5 inline text-[#3a7bd5]" />
                </th>
              </tr>
            </thead>
            <tbody>
              {namesQ.isLoading && <tr><td colSpan={3} className="px-1 text-[#777]">Loading…</td></tr>}
              {namesQ.error && (
                <tr><td colSpan={3} className="px-1 text-[#b00020]">{namesQ.error instanceof Error ? namesQ.error.message : 'Could not load the properties.'}</td></tr>
              )}
              {names.map(({ idx: i, name: n }) => (
                <tr key={i} className="h-[20px]">
                  <td className="border border-[#d0d0d0] bg-[#e4e4e4] px-1">{i + 1}</td>
                  <td className="border border-[#d0d0d0] bg-[#e4e4e4] px-1 truncate">{n}</td>
                  <td className="border border-[#d0d0d0] bg-white text-center">
                    <input
                      type="checkbox"
                      className="w-[12px] h-[12px] accent-[#e0a800] align-middle"
                      checked={sel.selected.includes(i)}
                      disabled={off}
                      onChange={() => toggle(i)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={cn('flex justify-center gap-1 mt-4')}>
          <SapBtn className="w-[122px]" disabled={off} onClick={() => setLocal((s) => ({ ...s, selected: [] }))}>Clear Selection</SapBtn>
          <SapBtn className="w-[122px]" disabled={off} onClick={() => setLocal((s) => ({ ...s, selected: names.map((x) => x.idx).filter((i) => !s.selected.includes(i)) }))}>Invert Selection</SapBtn>
          <SapBtn className="w-[122px]" disabled={off} onClick={() => setLocal((s) => ({ ...s, selected: names.map((x) => x.idx) }))}>Select All</SapBtn>
        </div>
      </div>
      <div className="flex gap-2 mt-3 shrink-0">
        <SapBtn primary onClick={() => { setSel(kind, sel); close(); }}>OK</SapBtn>
        <SapBtn onClick={close}>Cancel</SapBtn>
      </div>
    </div>
  );
};
