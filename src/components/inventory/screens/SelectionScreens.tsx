import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { YInput, WInput, GInput, YSelect, Row, Check, SapBtn, SapTabs, SapGrid } from '../ui';
import { parseShortDate, shortDateFromIso } from '../format';
import { openInventoryWindow, useInventoryWindows } from '../inventoryStore';
import { usePropertySelection, propertySummary, selectedPropertyNumbers, type PropertyKind } from '../propertySelection';
import { cn } from '../../ui/ClassicERPUI';
import { useAuth } from '../../../context/AuthContext';
import {
  batchesApi,
  itemManagementApi,
  serialBatchManagementApi,
  serialsApi,
  type BatchQuantityRow,
  type ItemBatchRow,
  type ItemSerialRow,
  type SerialBatchDocumentTypeRow,
  type SerialBatchManagementRow,
  type SerialBatchStatus,
  type ValuationRow,
} from '../../../api/inventory-items.api';
import { inventoryDocumentPrintingApi } from '../../../api/financials.api';
import type { ValuationMethod } from '../../../api/inventory-setup.api';
import { useSetupRef } from '../useInventoryRefs';
import { ItemPicker } from './Pickers';
import type { PickedRef } from '../pickerSearch';
import { DocumentPrintingSelection, type PrintTypeGroup } from '../../financials/Documents/DocumentPrintingSelection';

const errMsg = (e: unknown, fallback = 'The server rejected the request.') => (e instanceof Error ? e.message : fallback);

const compareCode = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

export const Note: React.FC<{ text: string }> = ({ text }) =>
  text ? <span className="text-[10.5px] text-[#7a4b00] ml-2 self-center">{text}</span> : null;

const StatusText: React.FC<{ text: string; error?: boolean }> = ({ text, error }) =>
  text ? <span className={cn('text-[10.5px] ml-2 self-center', error ? 'text-[#b00020]' : 'text-[#7a4b00]')}>{text}</span> : null;

/** Properties button + the grey field that shows the current choice. */
export const PropertiesPicker: React.FC<{ kind: PropertyKind; label?: string; fieldWidth?: number; btnWidth?: number }> = ({
  kind, label = 'Properties', fieldWidth = 230, btnWidth = 134,
}) => {
  const sel = usePropertySelection((s) => s[kind]);
  return (
    <div className="flex items-center gap-[10px]">
      <SapBtn style={{ width: btnWidth }} onClick={() => openInventoryWindow(kind === 'bp' ? 'bpProperties' : 'itemProperties')}>
        <u>{label.charAt(0)}</u>{label.slice(1)}
      </SapBtn>
      <GInput style={{ width: fieldWidth }} value={propertySummary(sel)} />
    </div>
  );
};

// ─── Document Printing ────────────────────────────────────────────────────────

const INVENTORY_PRINT_TYPES: PrintTypeGroup[] = [
  {
    group: 'Inventory',
    items: [
      { label: 'Goods Receipt', key: 'goods_receipt' },
      { label: 'Goods Issue', key: 'goods_issue' },
      { label: 'Inventory Transfer Request', key: 'inventory_transfer_request' },
      { label: 'Inventory Transfer', key: 'inventory_transfer' },
      { label: 'Inventory Counting', key: 'inventory_counting' },
      { label: 'Inventory Posting', key: 'inventory_posting' },
      { label: 'Inventory Opening Balance', key: 'inventory_opening_balance' },
      { label: 'Inventory Revaluation', key: 'inventory_revaluation' },
      { label: 'Pick List', key: 'pick_list' },
    ],
  },
];

export const DocumentPrintingScreen: React.FC<{ close: () => void }> = ({ close }) => {
  const anchor = useInventoryWindows((s) => s.windows.documentPrinting?.state);
  const zOrder = useMemo(
    () => ({
      anchor: anchor ?? { x: 160, y: 20, width: 600, height: 700, isMinimized: false, isMaximized: false, zIndex: 0 },
      next: () => useInventoryWindows.getState().nextZ(),
    }),
    [anchor],
  );
  return (
    <div className="flex flex-col h-full bg-white">
      <DocumentPrintingSelection
        typeOptions={INVENTORY_PRINT_TYPES}
        defaultType="goods_receipt"
        printingApi={inventoryDocumentPrintingApi}
        lookupsKey="inventory-document-printing-lookups"
        zOrder={zOrder}
        onClose={close}
        emptyMessage="Inventory documents are added in Stage 2."
      />
    </div>
  );
};

// ─── Serial Numbers / Batch Management – Selection Criteria ───────────────────

const DOC_TABS = ['Purchasing - A/P', 'Sales - A/R', 'Inventory Posting'] as const;
type DocTab = (typeof DOC_TABS)[number];
const OPERATIONS = ['update', 'complete', 'delete'] as const;
type Operation = (typeof OPERATIONS)[number];
const OP_LABEL: Record<Operation, string> = { update: 'Update', complete: 'Complete', delete: 'Delete' };

export const SerialBatchManagementScreen: React.FC<{ kind: 'serial' | 'batch'; close: () => void }> = ({ kind, close }) => {
  const { activeCompanyId } = useAuth();
  const noun = kind === 'serial' ? 'serial numbers' : 'batches';
  const OPS: Record<Operation, string> = {
    update: `Update existing ${noun}`,
    complete: `Complete missing ${noun}`,
    delete: `Delete ${noun}`,
  };
  const [op, setOp] = useState<Operation>('update');
  const [itemFrom, setItemFrom] = useState<PickedRef | null>(null);
  const [itemTo, setItemTo] = useState<PickedRef | null>(null);
  const [group, setGroup] = useState('');
  const [tab, setTab] = useState<DocTab>('Purchasing - A/P');
  const [docs, setDocs] = useState<Record<string, boolean>>({});
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [note, setNote] = useState('');
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<SerialBatchManagementRow[] | null>(null);
  const props = usePropertySelection((s) => s.item);
  const groupsQ = useSetupRef('item-groups');
  const typesQ = useQuery({
    queryKey: ['inventory-serial-batch-document-types', activeCompanyId],
    queryFn: serialBatchManagementApi.documentTypes,
    enabled: !!activeCompanyId,
  });
  const say = (t: string, e = false) => { setNote(t); setIsError(e); };

  const byTab = useMemo(() => {
    const out: Record<DocTab, SerialBatchDocumentTypeRow[]> = { 'Purchasing - A/P': [], 'Sales - A/R': [], 'Inventory Posting': [] };
    for (const t of typesQ.data ?? []) out[t.tab]?.push(t);
    return out;
  }, [typesQ.data]);

  const reset = () => {
    setOp('update'); setItemFrom(null); setItemTo(null); setGroup(''); setDocs({}); setDateFrom(''); setDateTo('');
    setTab('Purchasing - A/P'); setRows(null); say('');
    usePropertySelection.getState().setSel('item', { ignore: true, link: 'and', exactlyMatch: false, selected: [] });
  };

  const ok = async () => {
    if (itemFrom?.code && itemTo?.code && compareCode(itemFrom.code, itemTo.code) > 0) { say('Item No. "From" must not be after "To".', true); return; }
    const from = parseShortDate(dateFrom);
    const to = parseShortDate(dateTo);
    if (from === undefined || to === undefined) { say('Enter the dates as DD.MM.YY.', true); return; }
    if (from && to && from > to) { say('Date "From" must not be after "To".', true); return; }
    const documentTypes = Object.keys(docs).filter((k) => docs[k]);
    if (!documentTypes.length) { say('Tick at least one document type.', true); return; }
    const n = selectedPropertyNumbers(props);
    setBusy(true);
    try {
      const res = await serialBatchManagementApi.search({
        kind,
        operation: op,
        itemFrom: itemFrom?.code || undefined,
        itemTo: itemTo?.code || undefined,
        itemGroupId: group || undefined,
        properties: n.length ? n : undefined,
        propertyLink: n.length ? props.link : undefined,
        documentTypes,
        dateFrom: from ?? undefined,
        dateTo: to ?? undefined,
      });
      setRows(res.rows.length ? res.rows : null);
      if (res.message) say(res.message, true);
      else if (!res.rows.length) say('No matching records found', true);
      else say(`${res.rows.length} line(s) found${res.truncated ? ' (first 1000 shown)' : ''}.`);
    } catch (e) {
      say(errMsg(e), true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#f7f7f7] px-3 py-2 overflow-auto">
      <Row label="Operation" labelWidth={140}>
        <YSelect white className="w-[138px]" value={op} onChange={(e) => { setOp(e.target.value as Operation); setRows(null); }}>
          {OPERATIONS.map((o) => <option key={o} value={o}>{OP_LABEL[o]}</option>)}
        </YSelect>
        <span className="text-[11px] ml-1">{OPS[op]}</span>
      </Row>
      <Row label="Item No. From" labelWidth={140}>
        <ItemPicker className="w-[138px]" value={itemFrom} onPick={setItemFrom} />
        <span className="text-[11px] w-[110px] pl-12">To</span>
        <ItemPicker className="w-[136px]" value={itemTo} onPick={setItemTo} />
      </Row>
      <Row label="Group" labelWidth={140}>
        <YSelect white className="w-[386px]" value={group} onChange={(e) => setGroup(e.target.value)}>
          <option value="">All</option>
          {groupsQ.data?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </YSelect>
      </Row>
      <PropertiesPicker kind="item" btnWidth={130} fieldWidth={386} />

      <div className="mt-4 mx-2">
        <SapTabs tabs={DOC_TABS} active={tab} onChange={setTab} />
        <div className="border border-t-0 border-[#a8a8a8] bg-[#f7f7f7] h-[132px] px-3 py-2 flex flex-col gap-1">
          {typesQ.isLoading && <span className="text-[11px] text-[#777]">Loading…</span>}
          {typesQ.error && <StatusText text={errMsg(typesQ.error)} error />}
          {byTab[tab].map((d) => (
            <span key={d.key} title={d.available ? '' : 'available in Stage 2'}>
              <Check
                label={d.available ? d.label : `${d.label} (available in Stage 2)`}
                checked={!!docs[d.key]}
                disabled={!d.available}
                onChange={(v) => setDocs((s) => ({ ...s, [d.key]: v }))}
              />
            </span>
          ))}
        </div>
      </div>

      <Row label="Date From" labelWidth={140} className="mt-1">
        <WInput className="w-[138px]" placeholder="DD.MM.YY" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        <span className="text-[11px] w-[110px] pl-12">To</span>
        <WInput className="w-[136px]" placeholder="DD.MM.YY" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
      </Row>

      {rows && (
        <div className="mt-2 h-[140px] shrink-0">
          <SapGrid
            className="h-full"
            cols={[
              { key: 'doc', label: 'Document', width: 120 },
              { key: 'no', label: 'No.', width: 70 },
              { key: 'item', label: 'Item No.', width: 90 },
              { key: 'whs', label: 'Whse', width: 60 },
              { key: 'sb', label: kind === 'serial' ? 'Serial No.' : 'Batch', width: 100 },
              { key: 'qty', label: 'Quantity', align: 'right' },
            ]}
            rows={rows.map((r) => ({
              doc: r.documentLabel, no: r.documentNumber ?? '', item: r.itemCode ?? '', whs: r.warehouseCode ?? '',
              sb: r.serialOrBatch ?? '', qty: r.allocated !== null ? `${r.allocated} / ${r.quantity}` : r.quantity,
            }))}
            minRows={4}
          />
        </div>
      )}

      <div className="flex-1" />
      <div className="flex items-center gap-2 mt-3">
        <SapBtn primary disabled={busy || !activeCompanyId} onClick={() => void ok()}>OK</SapBtn>
        <SapBtn onClick={close}>Cancel</SapBtn>
        <StatusText text={note} error={isError} />
        <div className="flex-1" />
        <SapBtn className="w-[176px]" onClick={reset}>De<u>f</u>ault Settings</SapBtn>
      </div>
    </div>
  );
};

// ─── Serial Number Details / Batch Details ────────────────────────────────────

const STATUS_OPTIONS: [SerialBatchStatus | '', string][] = [
  ['', ''], ['RELEASED', 'Released'], ['NOT_ACCESSIBLE', 'Not Accessible'], ['LOCKED', 'Locked'],
];

interface DetailRow { key: string; label: string; grey?: boolean }

const DetailList: React.FC<{ rows: DetailRow[]; values: Record<string, string>; onChange: (k: string, v: string) => void }> = ({
  rows, values, onChange,
}) => (
  <div className="flex border border-[#c8c8c8] bg-white mr-2">
    <div className="flex-1">
      {rows.map((r) => (
        <div key={r.key} className="flex h-[20px] border-b border-[#e0e0e0] last:border-b-0">
          <div className="w-[176px] shrink-0 text-[11px] px-1 leading-[20px] bg-[#f7f7f7] border-r border-[#e0e0e0]">{r.label}</div>
          {r.grey ? (
            <div className="flex-1 bg-[#e4e4e4] text-[11px] px-1 leading-[20px] text-[#555]">{values[r.key] ?? ''}</div>
          ) : (
            <input className="flex-1 min-w-0 text-[11px] px-1 outline-none focus:bg-[#fde88a]" value={values[r.key] ?? ''} onChange={(e) => onChange(r.key, e.target.value)} />
          )}
        </div>
      ))}
    </div>
    <div className="w-[16px] bg-[#f0f0f0] border-l border-[#d0d0d0] flex flex-col justify-between items-center text-[8px] text-[#999] py-0.5">
      <span>▲</span><span>▼</span>
    </div>
  </div>
);

interface ChoiceCol<T> { label: string; width?: number; value: (r: T) => string }

function ChooseFromList<T extends { id: string }>({
  title, rows, cols, onChoose, onCancel,
}: {
  title: string;
  rows: T[];
  cols: ChoiceCol<T>[];
  onChoose: (r: T) => void;
  onCancel: () => void;
}) {
  const [choice, setChoice] = useState(0);
  return (
    <div className="absolute inset-0 bg-black/20 flex items-center justify-center z-40">
      <div className="bg-[#f7f7f7] border border-[#808080] shadow-lg w-[92%] max-h-[90%] flex flex-col">
        <div className="h-[22px] bg-gradient-to-b from-[#fefefe] to-[#d1d1d1] border-b border-gray-400 px-2 flex items-center text-[11px] font-medium">{title}</div>
        <div className="m-2 border border-[#b8b8b8] bg-white overflow-auto max-h-[260px]">
          <table className="border-collapse text-[11px] w-full table-fixed">
            <thead className="sticky top-0">
              <tr className="bg-gradient-to-b from-[#f3f3f3] to-[#dedede]">
                <th className="border border-[#c4c4c4] font-normal text-left px-1 h-[20px] w-[26px]">#</th>
                {cols.map((c) => (
                  <th key={c.label} style={c.width ? { width: c.width } : undefined} className="border border-[#c4c4c4] font-normal text-left px-1">{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr
                  key={r.id}
                  onClick={() => setChoice(i)}
                  onDoubleClick={() => onChoose(r)}
                  className={cn('h-[20px] cursor-default', choice === i && 'bg-[#fde88a]')}
                >
                  <td className="border border-[#d0d0d0] px-1">{i + 1}</td>
                  {cols.map((c) => <td key={c.label} className="border border-[#d0d0d0] px-1 truncate">{c.value(r)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex gap-2 px-2 pb-2">
          <SapBtn primary onClick={() => rows[choice] && onChoose(rows[choice])}>Choose</SapBtn>
          <SapBtn onClick={onCancel}>Cancel</SapBtn>
          <span className="text-[10.5px] text-[#555] self-center ml-2">{rows.length} record(s){rows.length >= 200 ? ' (first 200 shown; narrow the search)' : ''}</span>
        </div>
      </div>
    </div>
  );
}

const statusLabel = (s: string) => STATUS_OPTIONS.find((o) => o[0] === s)?.[1] ?? s;

const SERIAL_DATES = ['admissionDate', 'manufacturingDate', 'expirationDate', 'mfrWarrantyStart', 'mfrWarrantyEnd'] as const;
const SERIAL_TEXT = ['serialNo', 'mfrSerialNo', 'lotNo', 'location', 'details'] as const;
const BATCH_DATES = ['admissionDate', 'manufacturingDate', 'expirationDate'] as const;
const BATCH_TEXT = ['batchNo', 'attribute1', 'attribute2', 'details'] as const;

const DATE_LABEL: Record<string, string> = {
  admissionDate: 'Admission Date',
  manufacturingDate: 'Manufacturing Date',
  expirationDate: 'Expiration Date',
  mfrWarrantyStart: 'Mfr Warranty Start',
  mfrWarrantyEnd: 'Mfr Warranty End',
};

const serialValues = (r: ItemSerialRow): Record<string, string> => ({
  item: r.item.itemCode ?? '',
  desc: r.item.name,
  whse: r.warehouse?.code ?? '',
  status: r.status,
  systemNo: String(r.systemNo),
  ...Object.fromEntries(SERIAL_TEXT.map((k) => [k, r[k] ?? ''])),
  ...Object.fromEntries(SERIAL_DATES.map((k) => [k, shortDateFromIso(r[k])])),
});

const batchValues = (r: ItemBatchRow): Record<string, string> => ({
  item: r.item.itemCode ?? '',
  desc: r.item.name,
  status: r.status,
  systemNo: String(r.systemNo),
  ...Object.fromEntries(BATCH_TEXT.map((k) => [k, r[k] ?? ''])),
  ...Object.fromEntries(BATCH_DATES.map((k) => [k, shortDateFromIso(r[k])])),
});

function buildPatch(
  values: Record<string, string>,
  loaded: Record<string, string>,
  textKeys: readonly string[],
  dateKeys: readonly string[],
): { body: Record<string, unknown> } | { error: string } {
  const body: Record<string, unknown> = {};
  for (const k of textKeys) {
    if ((values[k] ?? '') !== (loaded[k] ?? '')) body[k] = (values[k] ?? '').trim() || null;
  }
  if ((values.status ?? '') !== (loaded.status ?? '')) {
    if (!values.status) return { error: 'Choose a Status.' };
    body.status = values.status;
  }
  for (const k of dateKeys) {
    if ((values[k] ?? '') === (loaded[k] ?? '')) continue;
    const parsed = parseShortDate(values[k] ?? '');
    if (parsed === undefined) return { error: `${DATE_LABEL[k]}: enter the date as DD.MM.YY.` };
    body[k] = parsed;
  }
  return { body };
}

function useDetailsScreen<T extends { id: string }>(opts: {
  toValues: (r: T) => Record<string, string>;
  textKeys: readonly string[];
  dateKeys: readonly string[];
  lockedKey: string;
  find: (v: Record<string, string>, warehouseId?: string) => Promise<T[]>;
  save: (id: string, body: Record<string, unknown>) => Promise<T>;
}) {
  const [v, setV] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState<{ row: T; values: Record<string, string> } | null>(null);
  const [choices, setChoices] = useState<T[] | null>(null);
  const [note, setNote] = useState('');
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  const warehousesQ = useSetupRef('warehouses');
  const say = (t: string, e = false) => { setNote(t); setIsError(e); };

  const load = (row: T) => {
    const values = opts.toValues(row);
    setLoaded({ row, values });
    setV(values);
    setChoices(null);
    say('');
  };

  const dirty = !!loaded && Object.keys({ ...v, ...loaded.values }).some((k) => (v[k] ?? '') !== (loaded.values[k] ?? ''));

  const find = async () => {
    let warehouseId: string | undefined;
    const whse = (v.whse ?? '').trim();
    if (whse) {
      const hit = warehousesQ.data?.find((w) => w.code.toLowerCase() === whse.toLowerCase());
      if (!hit) { say(`Warehouse ${whse} does not exist.`, true); return; }
      warehouseId = hit.id;
    }
    setBusy(true);
    try {
      const rows = await opts.find(v, warehouseId);
      if (!rows.length) say('No matching records found', true);
      else if (rows.length === 1) load(rows[0]);
      else { setChoices(rows); say(''); }
    } catch (e) {
      say(errMsg(e), true);
    } finally {
      setBusy(false);
    }
  };

  const update = async () => {
    if (!loaded) return;
    const patch = buildPatch(v, loaded.values, opts.textKeys, opts.dateKeys);
    if ('error' in patch) { say(patch.error, true); return; }
    if (opts.lockedKey in patch.body && !(v[opts.lockedKey] ?? '').trim()) {
      say('The number cannot be blank.', true);
      return;
    }
    setBusy(true);
    try {
      const saved = await opts.save(loaded.row.id, patch.body);
      const values = opts.toValues(saved);
      setLoaded({ row: saved, values });
      setV(values);
      say('Saved.');
    } catch (e) {
      say(errMsg(e), true);
    } finally {
      setBusy(false);
    }
  };

  const field = (k: string) => ({
    value: v[k] ?? '',
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((s) => ({ ...s, [k]: e.target.value })),
  });

  return { v, setV, loaded, choices, setChoices, note, isError, busy, dirty, find, update, field, load };
}

const ReadOnlyOr: React.FC<{ locked: boolean; className: string; value: string; onChange: (e: React.ChangeEvent<HTMLInputElement>) => void }> = ({
  locked, className, value, onChange,
}) => (locked ? <GInput className={className} value={value} /> : <YInput className={className} value={value} onChange={onChange} />);

export const SerialNumberDetailsScreen: React.FC<{ close: () => void }> = ({ close }) => {
  const { activeCompanyId } = useAuth();
  const d = useDetailsScreen<ItemSerialRow>({
    toValues: serialValues,
    textKeys: SERIAL_TEXT,
    dateKeys: SERIAL_DATES,
    lockedKey: 'serialNo',
    find: (v, warehouseId) => {
      const p: Record<string, string> = {};
      const put = (k: string, val?: string) => { if (val?.trim()) p[k] = val.trim(); };
      put('itemCode', v.item); put('itemName', v.desc); put('serialNo', v.serialNo);
      put('mfrSerialNo', v.mfrSerialNo); put('lotNo', v.lotNo); put('status', v.status);
      if (warehouseId) p.warehouseId = warehouseId;
      return serialsApi.list(p);
    },
    save: (id, body) => serialsApi.update(id, body),
  });
  const locked = !!d.loaded;

  return (
    <div className="relative flex flex-col h-full bg-[#f7f7f7] px-3 py-2">
      <Row label="Item Number" labelWidth={170}><ReadOnlyOr locked={locked} className="w-[260px]" {...d.field('item')} /></Row>
      <Row label="Item Description" labelWidth={170}><ReadOnlyOr locked={locked} className="w-[260px]" {...d.field('desc')} /></Row>
      <Row label="Warehouse" labelWidth={170}>
        <ReadOnlyOr locked={locked} className="w-[88px]" {...d.field('whse')} />
        <span className="text-[11px] w-[88px] pl-5">Status</span>
        <YSelect className="w-[104px]" {...d.field('status')}>
          {STATUS_OPTIONS.filter((o) => !locked || o[0]).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </YSelect>
      </Row>
      <div className="h-[52px] shrink-0" />
      <Row label="Mfr Serial No." labelWidth={170}><YInput className="w-[260px]" {...d.field('mfrSerialNo')} /></Row>
      <Row label="Serial Number" labelWidth={170}><YInput className="w-[260px]" {...d.field('serialNo')} /></Row>
      <Row label="Lot Number" labelWidth={170}><YInput className="w-[260px]" {...d.field('lotNo')} /></Row>
      <div className="mt-2">
        <DetailList
          rows={[
            { key: 'systemNo', label: 'System No.', grey: true },
            ...SERIAL_DATES.map((k) => ({ key: k, label: DATE_LABEL[k] })),
            { key: 'location', label: 'Location' },
            { key: 'details', label: 'Details' },
          ]}
          values={d.v}
          onChange={(k, val) => d.setV((s) => ({ ...s, [k]: val }))}
        />
      </div>
      <div className="flex-1" />
      <div className="flex gap-2 mt-3">
        {!locked ? (
          <SapBtn primary disabled={d.busy || !activeCompanyId} onClick={() => void d.find()}>Find</SapBtn>
        ) : d.dirty ? (
          <SapBtn primary disabled={d.busy} onClick={() => void d.update()}>Update</SapBtn>
        ) : (
          <SapBtn primary onClick={close}>OK</SapBtn>
        )}
        <SapBtn onClick={close}>Cancel</SapBtn>
        <StatusText text={d.note} error={d.isError} />
      </div>
      {d.choices && (
        <ChooseFromList
          title="List of Serial Numbers"
          rows={d.choices}
          cols={[
            { label: 'Item No.', width: 90, value: (r) => r.item.itemCode ?? '' },
            { label: 'Serial Number', width: 110, value: (r) => r.serialNo },
            { label: 'Mfr Serial No.', width: 100, value: (r) => r.mfrSerialNo ?? '' },
            { label: 'Whse', width: 60, value: (r) => r.warehouse?.code ?? '' },
            { label: 'Status', value: (r) => statusLabel(r.status) },
          ]}
          onChoose={d.load}
          onCancel={() => d.setChoices(null)}
        />
      )}
    </div>
  );
};

const BatchQuantitiesWindow: React.FC<{ batch: ItemBatchRow; onClose: () => void }> = ({ batch, onClose }) => {
  const { activeCompanyId } = useAuth();
  const q = useQuery({
    queryKey: ['inventory-batch-quantities', activeCompanyId, batch.id],
    queryFn: () => batchesApi.quantities(batch.id),
  });
  const rows: BatchQuantityRow[] = q.data ?? [];
  return (
    <div className="absolute inset-0 bg-black/20 flex items-center justify-center z-40">
      <div className="bg-[#f7f7f7] border border-[#808080] shadow-lg w-[94%] flex flex-col">
        <div className="h-[22px] bg-gradient-to-b from-[#fefefe] to-[#d1d1d1] border-b border-gray-400 px-2 flex items-center text-[11px] font-medium">
          Batch Quantities – {batch.batchNo} ({batch.item.itemCode ?? ''})
        </div>
        <div className="m-2 h-[180px]">
          <SapGrid
            className="h-full"
            cols={[
              { key: 'code', label: 'Whse', width: 70 },
              { key: 'name', label: 'Warehouse Name' },
              { key: 'quantity', label: 'Quantity', width: 80, align: 'right' },
              { key: 'committed', label: 'Committed', width: 80, align: 'right' },
              { key: 'available', label: 'Available', width: 80, align: 'right' },
            ]}
            rows={rows.map((r) => ({ code: r.code, name: r.name, quantity: String(r.quantity), committed: String(r.committed), available: String(r.available) }))}
            minRows={6}
          />
        </div>
        <div className="flex gap-2 px-2 pb-2">
          <SapBtn primary onClick={onClose}>OK</SapBtn>
          {q.isLoading && <Note text="Loading…" />}
          {q.error && <StatusText text={errMsg(q.error)} error />}
          {q.data && !rows.length && <Note text="This batch has no quantity in any warehouse." />}
        </div>
      </div>
    </div>
  );
};

export const BatchDetailsScreen: React.FC<{ close: () => void }> = ({ close }) => {
  const { activeCompanyId } = useAuth();
  const [showQty, setShowQty] = useState(false);
  const d = useDetailsScreen<ItemBatchRow>({
    toValues: batchValues,
    textKeys: BATCH_TEXT,
    dateKeys: BATCH_DATES,
    lockedKey: 'batchNo',
    find: (v) => {
      const p: Record<string, string> = {};
      const put = (k: string, val?: string) => { if (val?.trim()) p[k] = val.trim(); };
      put('itemCode', v.item); put('itemName', v.desc); put('batchNo', v.batchNo);
      put('attribute1', v.attribute1); put('attribute2', v.attribute2); put('status', v.status);
      return batchesApi.list(p);
    },
    save: (id, body) => batchesApi.update(id, body),
  });
  const locked = !!d.loaded;
  useEffect(() => { if (!d.loaded) setShowQty(false); }, [d.loaded]);

  return (
    <div className="relative flex flex-col h-full bg-[#f7f7f7] px-3 py-2">
      <Row label="Item Number" labelWidth={160}><ReadOnlyOr locked={locked} className="w-[300px]" {...d.field('item')} /></Row>
      <Row label="Item Description" labelWidth={160}><ReadOnlyOr locked={locked} className="w-[300px]" {...d.field('desc')} /></Row>
      <Row label="Status" labelWidth={160}>
        <YSelect className="w-[116px]" {...d.field('status')}>
          {STATUS_OPTIONS.filter((o) => !locked || o[0]).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </YSelect>
      </Row>
      <div className="h-[56px] shrink-0" />
      <Row label="Batch" labelWidth={160}><YInput className="w-[266px]" autoFocus {...d.field('batchNo')} /></Row>
      <Row label="Batch Attribute 1" labelWidth={160}><YInput className="w-[266px]" {...d.field('attribute1')} /></Row>
      <Row label="Batch Attribute 2" labelWidth={160}><YInput className="w-[266px]" {...d.field('attribute2')} /></Row>
      <div className="mt-0.5 w-[446px]">
        <DetailList
          rows={[
            ...BATCH_DATES.map((k) => ({ key: k, label: DATE_LABEL[k] })),
            { key: 'details', label: 'Details' },
            { key: 'systemNo', label: 'System Number', grey: true },
          ]}
          values={d.v}
          onChange={(k, val) => d.setV((s) => ({ ...s, [k]: val }))}
        />
      </div>
      <div className="flex-1" />
      <div className="flex items-center gap-2 mt-3">
        {!locked ? (
          <SapBtn primary disabled={d.busy || !activeCompanyId} onClick={() => void d.find()}>Find</SapBtn>
        ) : d.dirty ? (
          <SapBtn primary disabled={d.busy} onClick={() => void d.update()}>Update</SapBtn>
        ) : (
          <SapBtn primary onClick={close}>OK</SapBtn>
        )}
        <SapBtn onClick={close}>Cancel</SapBtn>
        <StatusText text={d.note} error={d.isError} />
        <div className="flex-1" />
        <SapBtn className="w-[124px]" disabled={!d.loaded} onClick={() => setShowQty(true)}><u>Q</u>uantities...</SapBtn>
      </div>
      {d.choices && (
        <ChooseFromList
          title="List of Batches"
          rows={d.choices}
          cols={[
            { label: 'Item No.', width: 90, value: (r) => r.item.itemCode ?? '' },
            { label: 'Batch', width: 110, value: (r) => r.batchNo },
            { label: 'Attribute 1', width: 90, value: (r) => r.attribute1 ?? '' },
            { label: 'Expiration', width: 80, value: (r) => shortDateFromIso(r.expirationDate) },
            { label: 'Status', value: (r) => statusLabel(r.status) },
          ]}
          onChoose={d.load}
          onCancel={() => d.setChoices(null)}
        />
      )}
      {showQty && d.loaded && <BatchQuantitiesWindow batch={d.loaded.row} onClose={() => setShowQty(false)} />}
    </div>
  );
};

// ─── Inventory Valuation Method ───────────────────────────────────────────────

const VALUATION_METHODS: [ValuationMethod, string][] = [['MOVING_AVERAGE', 'Moving Average'], ['STANDARD', 'Standard'], ['FIFO', 'FIFO']];
const methodName = (m: string) => VALUATION_METHODS.find((x) => x[0] === m)?.[1] ?? m;

export const InventoryValuationMethodScreen: React.FC<{ close: () => void }> = ({ close }) => {
  const { activeCompanyId } = useAuth();
  const qc = useQueryClient();
  const [from, setFrom] = useState<PickedRef | null>(null);
  const [to, setTo] = useState<PickedRef | null>(null);
  const [group, setGroup] = useState('');
  const [method, setMethod] = useState<ValuationMethod>('MOVING_AVERAGE');
  const [rows, setRows] = useState<ValuationRow[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [note, setNote] = useState('');
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  const props = usePropertySelection((s) => s.item);
  const groupsQ = useSetupRef('item-groups');
  const say = (t: string, e = false) => { setNote(t); setIsError(e); };

  const params = useMemo(() => {
    const p: { itemFrom?: string; itemTo?: string; groupId?: string; properties?: string; propertyLink?: string } = {};
    if (from?.code) p.itemFrom = from.code;
    if (to?.code) p.itemTo = to.code;
    if (group) p.groupId = group;
    const n = selectedPropertyNumbers(props);
    if (n.length) { p.properties = n.join(','); p.propertyLink = props.link; }
    return p;
  }, [from, to, group, props]);

  const load = async () => {
    if (from?.code && to?.code && compareCode(from.code, to.code) > 0) {
      say('Item No. "From" must not be after "To".', true);
      return;
    }
    setBusy(true);
    try {
      const res = await qc.fetchQuery({
        queryKey: ['inventory-valuation', activeCompanyId, params],
        queryFn: () => itemManagementApi.valuation(params),
        staleTime: 0,
      });
      setRows(res);
      setPicked(new Set(res.filter((r) => r.canChange && r.valuationMethod !== method).map((r) => r.id)));
      say(res.length ? `${res.length} item(s) found. Tick the items to change and press Change.` : 'No matching records found', !res.length);
    } catch (e) {
      say(e instanceof Error ? e.message : 'Could not load the items.', true);
    } finally {
      setBusy(false);
    }
  };

  const change = async () => {
    const ids = [...picked];
    if (!ids.length) { say('Tick at least one item.', true); return; }
    if (!window.confirm(`Change the valuation method of ${ids.length} item(s) to ${methodName(method)}?`)) return;
    setBusy(true);
    try {
      const res = await itemManagementApi.changeValuation(ids, method);
      void qc.invalidateQueries({ queryKey: ['inventory-item'] });
      await load();
      say(`${res.updated} item(s) changed to ${methodName(res.valuationMethod)}.`);
    } catch (e) {
      say(e instanceof Error ? e.message : 'The change was refused.', true);
    } finally {
      setBusy(false);
    }
  };

  const toggle = (id: string) =>
    setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div className="flex flex-col h-full bg-[#f7f7f7] px-3 py-2">
      <Row label="Item No." labelWidth={192}>
        <span className="text-[11px] w-[54px]">From</span>
        <ItemPicker className="w-[86px]" value={from} onPick={setFrom} />
        <span className="text-[11px] w-[40px] pl-1">To</span>
        <ItemPicker className="w-[86px]" value={to} onPick={setTo} />
      </Row>
      <div className="h-2 shrink-0" />
      <Row label="Group" labelWidth={240}>
        <YSelect white className="w-[224px]" value={group} onChange={(e) => setGroup(e.target.value)}>
          <option value="">All</option>
          {groupsQ.data?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </YSelect>
      </Row>
      <div className="mt-1.5"><PropertiesPicker kind="item" label="Item Properties" btnWidth={140} fieldWidth={224} /></div>
      <Row label="New Valuation Method" labelWidth={240} className="mt-1.5">
        <YSelect white className="w-[224px]" value={method} onChange={(e) => setMethod(e.target.value as ValuationMethod)}>
          {VALUATION_METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </YSelect>
      </Row>
      <div className="mt-2 flex-1 min-h-[140px] border border-[#b8b8b8] bg-[#e9e9e9] overflow-auto">
        <table className="border-collapse text-[11px] w-full table-fixed">
          <thead className="sticky top-0 z-10">
            <tr className="bg-gradient-to-b from-[#f3f3f3] to-[#dedede]">
              {['', 'Item No.', 'Item Description', 'Group', 'Current Method', 'In Stock'].map((h, i) => (
                <th key={i} style={i === 0 ? { width: 26 } : i === 2 ? undefined : { width: 90 }} className="border border-[#c4c4c4] font-normal text-left px-1 h-[22px]">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(rows ?? []).map((r) => (
              <tr key={r.id} className="h-[20px]" title={r.canChange ? '' : 'The item has stock. Clear the stock first, or use an Inventory Revaluation (Stage 2).'}>
                <td className="border border-[#d0d0d0] bg-white text-center">
                  <input
                    type="checkbox"
                    className="w-[12px] h-[12px] accent-[#e0a800] align-middle"
                    checked={picked.has(r.id)}
                    disabled={!r.canChange}
                    onChange={() => toggle(r.id)}
                  />
                </td>
                <td className="border border-[#d0d0d0] bg-[#e4e4e4] px-1 truncate">{r.itemCode}</td>
                <td className="border border-[#d0d0d0] bg-[#e4e4e4] px-1 truncate">{r.name}</td>
                <td className="border border-[#d0d0d0] bg-[#e4e4e4] px-1 truncate">{r.itemGroup?.name ?? ''}</td>
                <td className="border border-[#d0d0d0] bg-[#e4e4e4] px-1 truncate">{methodName(r.valuationMethod)}</td>
                <td className={cn('border border-[#d0d0d0] px-1 text-right', r.canChange ? 'bg-[#e4e4e4]' : 'bg-[#f6d5d5]')}>{r.onHand}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-2 mt-3 shrink-0">
        <SapBtn primary disabled={busy || !activeCompanyId} onClick={() => void load()}>Find</SapBtn>
        <SapBtn disabled={busy || !rows || picked.size === 0} onClick={() => void change()}>Change</SapBtn>
        <SapBtn onClick={close}>Cancel</SapBtn>
        {note && <span className={cn('text-[10.5px] ml-2 self-center', isError ? 'text-[#b00020]' : 'text-[#7a4b00]')}>{note}</span>}
      </div>
    </div>
  );
};
