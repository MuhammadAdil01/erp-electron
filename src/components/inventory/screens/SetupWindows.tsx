import React, { useEffect, useMemo, useState } from 'react';
import { inventorySetupApi, type SetupResource } from '../../../api/inventory-setup.api';
import { useCrudResource } from '../../../hooks/useCrudResource';
import { Check, Row, SapBtn, SapGrid, SubHead, YInput, YSelect, type GridCol } from '../ui';
import {
  choosableRefs, refLabel, refOptionText, setupQueryKey, useAccountsRef, useBranchesRef, useSetupRef, type RefOption,
} from '../useInventoryRefs';
import { SETUP_SCREENS, type Field, type FieldKind } from '../setupScreens';

type SetupRecord = Record<string, unknown> & { id: string };

interface LineDraft { altUomId: string; altQty: string; baseQty: string }

type Draft = Record<string, string | boolean>;

const emptyDraft = (fields: Field[]): Draft => {
  const d: Draft = {};
  for (const f of fields) {
    if (f.kind === 'check') d[f.key] = f.key === 'isActive';
    else if (f.kind === 'select') d[f.key] = f.options?.[0]?.[0] ?? '';
    else if (f.key === 'factor') d[f.key] = '1';
    else d[f.key] = '';
  }
  return d;
};

const toDraft = (fields: Field[], row: SetupRecord): Draft => {
  const d: Draft = {};
  for (const f of fields) {
    const v = row[f.key];
    if (f.kind === 'check') d[f.key] = !!v;
    else d[f.key] = v === null || v === undefined ? '' : String(v as string | number);
  }
  return d;
};

const toPayload = (fields: Field[], d: Draft, isUpdate: boolean): { payload?: Record<string, unknown>; error?: string } => {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    if (isUpdate && f.lockedOnUpdate) continue;
    const v = d[f.key];
    if (f.kind === 'check') { out[f.key] = !!v; continue; }
    const s = String(v ?? '').trim();
    if (f.required && !s) return { error: `${f.label} is required.` };
    if (f.kind === 'number' || f.kind === 'int') {
      if (!s) { if (f.key !== 'factor' && f.key !== 'percent') out[f.key] = null; continue; }
      const n = Number(s);
      if (!Number.isFinite(n)) return { error: `${f.label} must be a number.` };
      if (f.kind === 'int' && !Number.isInteger(n)) return { error: `${f.label} must be a whole number.` };
      out[f.key] = n;
      continue;
    }
    if (f.key === 'code' || f.key === 'name') out[f.key] = s;
    else out[f.key] = s || null;
  }
  return { payload: out };
};

export const SetupWindow: React.FC<{ resource: SetupResource; close: () => void }> = ({ resource, close }) => {
  const cfg = SETUP_SCREENS[resource];
  const [search, setSearch] = useState('');
  const params = useMemo(() => (search ? { search } : undefined), [search]);
  const crud = useCrudResource<SetupRecord>(setupQueryKey(resource), inventorySetupApi(resource), {
    params,
    label: (r) => String(r.code ?? r.name ?? r.number ?? r.id),
  });
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(cfg.fields));
  const [lines, setLines] = useState<LineDraft[]>([]);
  const [localNote, setLocalNote] = useState('');
  const [pending, setPending] = useState<Record<string, unknown> | null>(null);

  const fixedRows = resource === 'item-properties' || resource === 'bp-properties';
  const needs = (k: FieldKind) => cfg.fields.some((f) => f.kind === k);
  const accountsQ = useAccountsRef(needs('account'));
  const branchesQ = useBranchesRef(needs('branch'));
  const uomsQ = useSetupRef('uoms', resource === 'uom-groups');

  const selectedId = crud.selected?.id ?? null;
  useEffect(() => {
    if (crud.selected) {
      setDraft(toDraft(cfg.fields, crud.selected));
      const ls = (crud.selected.lines as { altUomId: string; altQty: string; baseQty: string }[] | undefined) ?? [];
      setLines(ls.map((l) => ({ altUomId: l.altUomId, altQty: String(l.altQty), baseQty: String(l.baseQty) })));
    }
  }, [crud.selected, cfg.fields]);

  const deleted = crud.status === 'Deleted.' && !crud.selected;
  useEffect(() => {
    if (!deleted) return;
    setDraft(emptyDraft(cfg.fields));
    setLines([]);
    setLocalNote('');
  }, [deleted, cfg.fields]);

  const refsFor = (f: Field): RefOption[] | undefined =>
    f.kind === 'account' ? accountsQ.data : f.kind === 'branch' ? branchesQ.data : f.kind === 'uom' ? uomsQ.data : undefined;

  const gridFields = cfg.fields.filter((f) => f.grid);
  const cols: GridCol[] = gridFields.map((f) => ({
    key: f.key, label: f.label, width: f.grid, checkbox: false, align: f.kind === 'number' || f.kind === 'int' ? 'right' : 'left',
  }));
  const gridRows = crud.rows.map((r) => {
    const out: Record<string, string> = {};
    for (const f of gridFields) {
      const v = r[f.key];
      if (f.kind === 'check') out[f.key] = v ? 'Yes' : 'No';
      else if (f.kind === 'select') out[f.key] = f.options?.find((o) => o[0] === v)?.[1] ?? String(v ?? '');
      else if (f.kind === 'account' || f.kind === 'branch' || f.kind === 'uom') out[f.key] = refLabel(refsFor(f), v);
      else out[f.key] = v === null || v === undefined ? '' : String(v as string | number);
    }
    return out;
  });
  const selectedIndex = selectedId ? crud.rows.findIndex((r) => r.id === selectedId) : null;

  const set = (k: string, v: string | boolean) => { setDraft((d) => ({ ...d, [k]: v })); setLocalNote(''); };

  const buildPayload = (isUpdate: boolean) => {
    const { payload, error } = toPayload(cfg.fields, draft, isUpdate);
    if (error || !payload) { setLocalNote(error ?? ''); return null; }
    if (resource === 'uom-groups') {
      const out = [];
      for (const l of lines) {
        if (!l.altUomId) continue;
        const altQty = Number(l.altQty);
        const baseQty = Number(l.baseQty);
        if (!(altQty > 0) || !(baseQty > 0)) { setLocalNote('Alt. Qty and Base Qty must be greater than 0.'); return null; }
        out.push({ altUomId: l.altUomId, altQty, baseQty });
      }
      payload.lines = out;
    }
    return payload;
  };

  const onAdd = () => {
    setLocalNote('');
    if (crud.mode !== 'new') {
      crud.openNew();
      setDraft(emptyDraft(cfg.fields));
      setLines([]);
      return;
    }
    const p = buildPayload(false);
    if (p) crud.save(p);
  };

  const { mode, save } = crud;
  useEffect(() => {
    if (pending && mode === 'edit') {
      save(pending);
      setPending(null);
    }
  }, [pending, mode, save]);

  const onUpdate = () => {
    if (!crud.selected) return;
    const p = buildPayload(true);
    if (!p) return;
    if (crud.mode === 'edit') { crud.save(p); return; }
    crud.openEdit(crud.selected);
    setPending(p);
  };

  const onFind = () => {
    const text = String(draft.name || draft.code || '').trim();
    crud.select(null);
    setSearch(text);
    setLocalNote(text ? '' : 'Showing all records.');
  };

  const onCancel = () => {
    if (crud.mode !== 'view' || crud.selected || search) {
      crud.cancel();
      crud.select(null);
      setSearch('');
      setDraft(emptyDraft(cfg.fields));
      setLines([]);
      setLocalNote('');
      return;
    }
    close();
  };

  const note = localNote || crud.error || crud.status || (crud.noCompany ? 'Select a company first.' : '');
  const isError = !!(localNote || crud.error);

  const renderField = (f: Field) => {
    const v = draft[f.key];
    const disabled = f.lockedOnUpdate && !!crud.selected && crud.mode !== 'new';
    if (f.kind === 'check') return <Check key={f.key} label={f.label} checked={!!v} onChange={(x) => set(f.key, x)} className="min-h-[19px]" />;
    let input: React.ReactNode;
    if (f.kind === 'select') {
      input = (
        <YSelect className="w-[200px]" value={String(v)} onChange={(e) => set(f.key, e.target.value)}>
          {f.options?.map(([val, lab]) => <option key={val} value={val}>{lab}</option>)}
        </YSelect>
      );
    } else if (f.kind === 'account' || f.kind === 'branch' || f.kind === 'uom') {
      input = (
        <YSelect className="w-[200px]" value={String(v)} onChange={(e) => set(f.key, e.target.value)}>
          <option value="" />
          {choosableRefs(refsFor(f), crud.selected?.[f.key])?.map((r) => <option key={r.id} value={r.id}>{refOptionText(r)}</option>)}
        </YSelect>
      );
    } else {
      input = (
        <YInput
          className={f.kind === 'number' || f.kind === 'int' ? 'w-[200px] text-right' : 'w-[200px]'}
          value={String(v)}
          disabled={disabled}
          placeholder={f.kind === 'time' ? 'HH:mm' : undefined}
          onChange={(e) => set(f.key, e.target.value)}
        />
      );
    }
    return <Row key={f.key} label={f.required ? `${f.label} *` : f.label} labelWidth={170}>{input}</Row>;
  };

  return (
    <div className="flex flex-col h-full bg-[#f7f7f7] p-2 gap-2">
      <SapGrid
        className="flex-1 min-h-[140px]"
        cols={cols}
        rows={gridRows}
        minRows={8}
        selected={selectedIndex !== null && selectedIndex >= 0 ? selectedIndex : null}
        onSelect={(i) => { const r = crud.rows[i]; if (r) { crud.openEdit(r); setLocalNote(''); } }}
      />
      <div className="text-[10.5px] text-[#666]">
        {crud.isLoading ? 'Loading…' : `${crud.rows.length} record(s)${search ? ` matching "${search}"` : ''}`}
        {crud.mode === 'new' && ' · Add mode: fill in the fields and press Add.'}
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-0.5 shrink-0">
        {cfg.fields.map(renderField)}
      </div>
      {resource === 'uom-groups' && (
        <div className="flex flex-col gap-1 shrink-0">
          <SubHead>Alternative Units</SubHead>
          <div className="border border-[#b8b8b8] bg-white max-h-[150px] overflow-auto">
            <table className="text-[11px] w-full border-collapse">
              <thead>
                <tr className="bg-gradient-to-b from-[#f3f3f3] to-[#dedede]">
                  <th className="border border-[#c4c4c4] font-normal text-left px-1 w-[26px]">#</th>
                  <th className="border border-[#c4c4c4] font-normal text-left px-1">Alt. UoM</th>
                  <th className="border border-[#c4c4c4] font-normal text-left px-1 w-[90px]">Alt. Qty</th>
                  <th className="border border-[#c4c4c4] font-normal text-left px-1 w-[90px]">Base Qty</th>
                  <th className="border border-[#c4c4c4] w-[26px]" />
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={i}>
                    <td className="border border-[#d0d0d0] px-1 bg-[#e4e4e4]">{i + 1}</td>
                    <td className="border border-[#d0d0d0]">
                      <select
                        className="w-full text-[11px] outline-none bg-transparent"
                        value={l.altUomId}
                        onChange={(e) => setLines((ls) => ls.map((x, j) => (j === i ? { ...x, altUomId: e.target.value } : x)))}
                      >
                        <option value="" />
                        {choosableRefs(uomsQ.data, l.altUomId)?.map((u) => <option key={u.id} value={u.id}>{refOptionText(u)}</option>)}
                      </select>
                    </td>
                    {(['altQty', 'baseQty'] as const).map((k) => (
                      <td key={k} className="border border-[#d0d0d0]">
                        <input
                          className="w-full px-1 text-right outline-none focus:bg-[#fde88a]"
                          value={l[k]}
                          onChange={(e) => setLines((ls) => ls.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))}
                        />
                      </td>
                    ))}
                    <td className="border border-[#d0d0d0] text-center">
                      <button type="button" className="text-[#a33]" title="Remove line" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>×</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div><SapBtn onClick={() => setLines((ls) => [...ls, { altUomId: '', altQty: '1', baseQty: '1' }])}>Add Line</SapBtn></div>
        </div>
      )}
      <div className="flex items-center gap-2 shrink-0 pt-1">
        {!fixedRows && <SapBtn primary disabled={crud.isBusy || crud.noCompany} onClick={onAdd}>Add</SapBtn>}
        <SapBtn disabled={crud.isBusy || !crud.selected || crud.mode === 'new'} onClick={onUpdate}>Update</SapBtn>
        {!fixedRows && <SapBtn disabled={crud.isBusy || !crud.selected || crud.mode === 'new'} onClick={() => crud.remove()}>Delete</SapBtn>}
        <SapBtn disabled={crud.isBusy} onClick={onFind}>Find</SapBtn>
        <SapBtn onClick={onCancel}>Cancel</SapBtn>
        {note && <span className={isError ? 'text-[10.5px] text-[#b00020] ml-2' : 'text-[10.5px] text-[#7a4b00] ml-2'}>{note}</span>}
      </div>
    </div>
  );
};
