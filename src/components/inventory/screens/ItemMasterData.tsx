import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight, Search, FilePlus2, Trash2 } from 'lucide-react';
import {
  YInput, GInput, YSelect, Row, Check, Radio, SapBtn, DotsBtn, SapTabs, SubHead,
} from '../ui';
import { ToolBtn } from '../../ui/ClassicWindow';
import { cn } from '../../ui/ClassicERPUI';
import { useAuth } from '../../../context/AuthContext';
import { useUnsavedChangesGuard } from '../../../lib/unsavedChanges';
import {
  itemsApi, itemManagementApi, type Item, type ItemListRow, type ItemPayload,
} from '../../../api/inventory-items.api';
import { businessPartnersApi } from '../../../api/crm.api';
import {
  choosableRefs, refLabel, refOptionText, useAccountsRef, useAssetClassesRef, useCurrenciesRef, usePriceListsRef, useSetupRef, useTaxCodesRef,
  type RefOption,
} from '../useInventoryRefs';

const TABS = [
  'General', 'Purchasing Data', 'Sales Data', 'Inventory Data', 'Planning Data',
  'Production Data', 'Properties', 'Remarks', 'Attachments',
] as const;
type Tab = (typeof TABS)[number];

type Mode = 'find' | 'add' | 'ok' | 'update';

const STRING_FIELDS = [
  'itemCode', 'name', 'foreignName', 'itemType', 'itemGroupId', 'uomGroupId', 'inventoryUomId', 'purchaseUomId',
  'salesUomId', 'status', 'activeFrom', 'activeTo', 'manufacturerId', 'additionalIdentifier', 'shippingTypeId',
  'manageBy', 'linkedResource', 'standardItemId', 'commodityClass', 'preferredVendorId', 'mfrCatalogNo',
  'purchasePackUomId', 'purchaseLengthUnitId', 'purchaseVolumeUnit', 'purchaseWeightUnitId', 'customsGroupId',
  'purchaseTaxCodeId', 'salesTaxCodeId', 'salesPackUomId', 'salesLengthUnitId', 'salesVolumeUnit',
  'salesWeightUnitId', 'qrCodeSource', 'glMethod', 'inventoryAccountId', 'cogsAccountId', 'adjustmentAccountId',
  'priceDifferenceAccountId', 'valuationMethod', 'defaultWarehouseId', 'planningMethod', 'procurementMethod',
  'orderInterval', 'checkingRule', 'issueMethod', 'remarks', 'fixedAssetClassId',
] as const;
const REQUIRED_STRINGS = new Set<string>([
  'itemCode', 'name', 'itemType', 'status', 'manageBy', 'glMethod', 'valuationMethod', 'planningMethod',
  'procurementMethod', 'issueMethod',
]);
const NULLABLE_NUMBERS = [
  'purchaseLength', 'purchaseWidth', 'purchaseHeight', 'purchaseVolume', 'purchaseWeight',
  'salesLength', 'salesWidth', 'salesHeight', 'salesVolume', 'salesWeight', 'inventoryWeight',
] as const;
const NUMBERS = [
  'itemsPerPurchaseUnit', 'purchaseQtyPerPackage', 'purchaseFactor1', 'purchaseFactor2', 'purchaseFactor3',
  'purchaseFactor4', 'itemsPerSalesUnit', 'salesQtyPerPackage', 'salesFactor1', 'salesFactor2', 'salesFactor3',
  'salesFactor4', 'minStock', 'maxStock', 'requiredStock', 'standardCost', 'orderMultiple', 'minOrderQty',
] as const;
const INTS = ['leadTimeDays', 'toleranceDays'] as const;
const BOOLS = [
  'isInventoryItem', 'isSalesItem', 'isPurchaseItem', 'withholdingTaxLiable', 'noDiscountGroups',
  'manageByWarehouse', 'isPhantom',
] as const;

type StrKey = (typeof STRING_FIELDS)[number] | (typeof NULLABLE_NUMBERS)[number] | (typeof NUMBERS)[number] | (typeof INTS)[number];
type BoolKey = (typeof BOOLS)[number];

interface WhRow {
  warehouseId: string;
  code: string;
  name: string;
  isLocked: boolean;
  onHand: string;
  committed: string;
  ordered: string;
  saved: boolean;
  inventoryAccountId: string;
  cogsAccountId: string;
  adjustmentAccountId: string;
  priceDifferenceAccountId: string;
  minStock: string;
  maxStock: string;
  requiredStock: string;
}

interface ItemForm {
  s: Record<StrKey, string>;
  b: Record<BoolKey, boolean>;
  properties: number[];
  warehouses: WhRow[];
  priceListId: string;
  unitPrice: string;
  barcode: string;
}

const ITEM_TYPES = [['ITEM', 'Items'], ['LABOR', 'Labor'], ['TRAVEL', 'Travel'], ['FIXED_ASSET', 'Fixed Assets']] as const;
const MANAGE_BY = [['NONE', 'None'], ['SERIAL', 'Serial Numbers'], ['BATCH', 'Batches']] as const;
const GL_BY = [['ITEM_GROUP', 'Item Group'], ['WAREHOUSE', 'Warehouse'], ['ITEM_LEVEL', 'Item Level']] as const;
const VALUATION = [['MOVING_AVERAGE', 'Moving Average'], ['STANDARD', 'Standard'], ['FIFO', 'FIFO']] as const;
const PLANNING = [['NONE', 'None'], ['MRP', 'MRP']] as const;
const PROCUREMENT = [['BUY', 'Buy'], ['MAKE', 'Make']] as const;
const ORDER_INTERVAL = [['', ''], ['DAILY', 'Daily'], ['WEEKLY', 'Weekly'], ['MONTHLY', 'Monthly'], ['QUARTERLY', 'Quarterly']] as const;
const ISSUE_METHOD = [['BACKFLUSH', 'Backflush'], ['MANUAL', 'Manual']] as const;
const GL_ACCOUNTS = [
  ['inventoryAccountId', 'Inventory Account'],
  ['cogsAccountId', 'Cost of Goods Sold Account'],
  ['adjustmentAccountId', 'Inventory Adjustment Account'],
  ['priceDifferenceAccountId', 'Price Difference Account'],
] as const;
const UOM_FIELDS = ['inventoryUomId', 'purchaseUomId', 'salesUomId', 'purchasePackUomId', 'salesPackUomId'] as const;
const WH_QTY = [['minStock', 'Min'], ['maxStock', 'Max'], ['requiredStock', 'Required']] as const;

const newWhRow = (w: RefOption): WhRow => ({
  warehouseId: w.id, code: w.code, name: w.name, isLocked: false, onHand: '0', committed: '0', ordered: '0', saved: false,
  inventoryAccountId: '', cogsAccountId: '', adjustmentAccountId: '', priceDifferenceAccountId: '',
  minStock: '0', maxStock: '0', requiredStock: '0',
});

const blankStrings = (): Record<StrKey, string> => {
  const s = {} as Record<StrKey, string>;
  for (const k of [...STRING_FIELDS, ...NULLABLE_NUMBERS, ...NUMBERS, ...INTS]) s[k] = '';
  return s;
};

const blankBools = (): Record<BoolKey, boolean> => {
  const b = {} as Record<BoolKey, boolean>;
  for (const k of BOOLS) b[k] = false;
  return b;
};

const emptyForm = (): ItemForm => ({
  s: blankStrings(), b: blankBools(), properties: [], warehouses: [], priceListId: '', unitPrice: '', barcode: '',
});

const num = (v: unknown) => (v === null || v === undefined ? '' : String(v as string | number));
const dateOnly = (v: unknown) => (typeof v === 'string' && v ? v.slice(0, 10) : '');

const fromItem = (it: Item, priceListId: string): ItemForm => {
  const s = blankStrings();
  const src = it as unknown as Record<string, unknown>;
  for (const k of Object.keys(s) as StrKey[]) s[k] = num(src[k]);
  s.activeFrom = dateOnly(it.activeFrom);
  s.activeTo = dateOnly(it.activeTo);
  const b = blankBools();
  for (const k of BOOLS) b[k] = !!src[k];
  const list = it.prices.find((p) => p.priceListId === priceListId) ?? it.prices.find((p) => p.code === '01');
  return {
    s,
    b,
    properties: [...(it.properties ?? [])],
    warehouses: it.itemWarehouses.map((w) => ({
      warehouseId: w.warehouseId,
      code: w.warehouse.code,
      name: w.warehouse.name,
      isLocked: w.isLocked,
      onHand: num(w.onHand),
      committed: num(w.committed),
      ordered: num(w.ordered),
      saved: true,
      inventoryAccountId: w.inventoryAccountId ?? '',
      cogsAccountId: w.cogsAccountId ?? '',
      adjustmentAccountId: w.adjustmentAccountId ?? '',
      priceDifferenceAccountId: w.priceDifferenceAccountId ?? '',
      minStock: num(w.minStock),
      maxStock: num(w.maxStock),
      requiredStock: num(w.requiredStock),
    })),
    priceListId: list?.priceListId ?? '',
    unitPrice: num(list?.price),
    barcode: it.barcodes[0]?.barcode ?? '',
  };
};

const volumeOf = (l: string, w: string, h: string) => {
  const [a, b, c] = [Number(l), Number(w), Number(h)];
  if (!l || !w || !h || ![a, b, c].every(Number.isFinite)) return '';
  return String(Number((a * b * c).toFixed(6)));
};

const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'The server rejected the request.');

const Dialog: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; width?: number }> = ({
  title, onClose, children, width = 520,
}) => (
  <div className="absolute inset-0 z-40 bg-black/20 flex items-center justify-center" onMouseDown={(e) => e.stopPropagation()}>
    <div style={{ width }} className="bg-[#f7f7f7] border border-[#8a8a8a] shadow-lg flex flex-col max-h-[90%]">
      <div className="h-[22px] px-2 flex items-center justify-between bg-gradient-to-b from-[#f3f3f3] to-[#d8d8d8] border-b border-[#a8a8a8] text-[11px]">
        <span>{title}</span>
        <button type="button" className="text-[12px] leading-none px-1" onClick={onClose} title="Close">×</button>
      </div>
      <div className="p-2 flex flex-col gap-2 min-h-0 overflow-auto">{children}</div>
    </div>
  </div>
);

const Th: React.FC<{ children?: React.ReactNode; w?: number }> = ({ children, w }) => (
  <th style={w ? { width: w } : undefined} className="border border-[#c4c4c4] font-normal text-left px-1 h-[22px] bg-gradient-to-b from-[#f3f3f3] to-[#dedede]">
    {children}
  </th>
);

const Td: React.FC<{ children?: React.ReactNode; shaded?: boolean; right?: boolean; className?: string }> = ({ children, shaded, right, className }) => (
  <td className={cn('border border-[#d0d0d0] px-1 h-[20px]', shaded ? 'bg-[#e4e4e4]' : 'bg-white', right && 'text-right', className)}>{children}</td>
);

const RefSelect: React.FC<{
  value: string;
  onChange: (v: string) => void;
  rows: RefOption[] | undefined;
  className?: string;
  disabled?: boolean;
  blank?: string;
  activeOnly?: boolean;
  only?: string[];
}> = ({ value, onChange, rows, className, disabled, blank = '', activeOnly, only }) => {
  const known = !value || rows?.some((r) => r.id === value);
  const shown = (activeOnly ? choosableRefs(rows, value) : rows)?.filter((r) => !only || r.id === value || only.includes(r.id));
  return (
    <YSelect className={className} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
      <option value="">{blank}</option>
      {!known && <option value={value}>{value}</option>}
      {shown?.map((r) => (
        <option key={r.id} value={r.id}>{refOptionText(r)}</option>
      ))}
    </YSelect>
  );
};

const VendorPicker: React.FC<{
  value: string;
  label: string;
  onPick: (id: string, label: string) => void;
  disabled?: boolean;
}> = ({ value, label, onPick, disabled }) => {
  const { activeCompanyId } = useAuth();
  const [text, setText] = useState(label);
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState('');
  useEffect(() => { setText(label); }, [label, value]);
  useEffect(() => {
    const t = setTimeout(() => setTerm(text), 250);
    return () => clearTimeout(t);
  }, [text]);
  const q = useQuery({
    queryKey: ['inventory-ref', 'vendors', activeCompanyId, term],
    queryFn: () => businessPartnersApi.lookup({ search: term || undefined, cardType: 'VENDOR', take: 20 }),
    enabled: open && !!activeCompanyId,
  });
  return (
    <div className="relative">
      <YInput
        className="w-[118px]"
        value={text}
        disabled={disabled}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          if (!e.target.value) onPick('', '');
        }}
      />
      {open && (
        <div className="absolute left-0 top-[18px] z-30 w-[280px] max-h-[180px] overflow-auto bg-white border border-[#a8a8a8] shadow text-[11px]">
          {q.isLoading && <div className="px-1 py-0.5 text-[#777]">Loading…</div>}
          {q.error && <div className="px-1 py-0.5 text-[#b00020]">{errMsg(q.error)}</div>}
          {q.data?.length === 0 && <div className="px-1 py-0.5 text-[#777]">No vendors found</div>}
          {q.data?.map((v) => (
            <div
              key={v.id}
              className="px-1 py-0.5 hover:bg-[#fde88a] cursor-default"
              onMouseDown={(e) => {
                e.preventDefault();
                onPick(v.id, `${v.cardCode} - ${v.cardName}`);
                setOpen(false);
              }}
            >
              {v.cardCode} - {v.cardName}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ItemMasterDataScreen: React.FC<{ close: () => void }> = ({ close }) => {
  const { activeCompanyId } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState<ItemForm>(emptyForm);
  const [item, setItem] = useState<Item | null>(null);
  const [mode, setMode] = useState<Mode>('find');
  const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState<Tab>('General');
  const [note, setNote] = useState('');
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [selAttachment, setSelAttachment] = useState<number | null>(null);
  const [selWh, setSelWh] = useState<number | null>(null);
  const [addWhId, setAddWhId] = useState('');
  const [choices, setChoices] = useState<ItemListRow[] | null>(null);
  const [choice, setChoice] = useState(0);
  const [dialog, setDialog] = useState<'barcodes' | 'prices' | 'vendors' | null>(null);
  const [vendorLabel, setVendorLabel] = useState('');
  const [volEdited, setVolEdited] = useState({ p: false, s: false });
  const [invWeightEdited, setInvWeightEdited] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const find = mode === 'find';

  const itemGroupsQ = useSetupRef('item-groups');
  const uomGroupsQ = useSetupRef('uom-groups');
  const uomsQ = useSetupRef('uoms');
  const manufacturersQ = useSetupRef('manufacturers');
  const shippingQ = useSetupRef('shipping-types');
  const customsQ = useSetupRef('customs-groups');
  const lengthQ = useSetupRef('length-units');
  const weightQ = useSetupRef('weight-units');
  const warehousesQ = useSetupRef('warehouses');
  const propsQ = useSetupRef('item-properties', tab === 'Properties');
  const priceListsQ = usePriceListsRef();
  const taxQ = useTaxCodesRef();
  const currenciesQ = useCurrenciesRef();
  const accountsQ = useAccountsRef(tab === 'Inventory Data');
  const selectedGroup = itemGroupsQ.data?.find((g) => g.id === form.s.itemGroupId);
  const selectedUomGroup = uomGroupsQ.data?.find((g) => g.id === form.s.uomGroupId);
  const groupUoms = useMemo(() => {
    if (!selectedUomGroup) return undefined;
    const lines = (selectedUomGroup.lines as { altUomId: string }[] | undefined) ?? [];
    const base = typeof selectedUomGroup.baseUomId === 'string' ? [selectedUomGroup.baseUomId] : [];
    return [...base, ...lines.map((l) => l.altUomId)];
  }, [selectedUomGroup]);
  const assetClassesQ = useAssetClassesRef(form.s.itemType === 'FIXED_ASSET');

  const purchaseTax = useMemo(() => taxQ.data?.filter((t) => t.type === 'PURCHASE'), [taxQ.data]);
  const salesTax = useMemo(() => taxQ.data?.filter((t) => t.type === 'SALES'), [taxQ.data]);
  const list01 = priceListsQ.data?.find((l) => l.code === '01');
  const defaultWarehouse = warehousesQ.data?.find((w) => w.isDefault && w.isActive !== false);

  useUnsavedChangesGuard('Item Master Data', mode === 'update' || (mode === 'add' && dirty));

  const say = (msg: string, error = false) => { setNote(msg); setIsError(error); };

  const touch = () => {
    setDirty(true);
    if (mode === 'ok') setMode('update');
  };
  const setS = (k: StrKey, v: string) => { setForm((f) => ({ ...f, s: { ...f.s, [k]: v } })); touch(); };
  const setB = (k: BoolKey, v: boolean) => { setForm((f) => ({ ...f, b: { ...f.b, [k]: v } })); touch(); };
  const txt = (k: StrKey) => ({
    value: form.s[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setS(k, e.target.value),
  });

  const loadItem = useCallback((it: Item, keepList?: string) => {
    const f = fromItem(it, keepList ?? '');
    setItem(it);
    setForm(f);
    setMode('ok');
    setDirty(false);
    setSelWh(null);
    setSelAttachment(null);
    setVolEdited({ p: true, s: true });
    setInvWeightEdited(num(it.inventoryWeight) !== num(it.salesWeight));
    setVendorLabel('');
    qc.setQueryData(['inventory-item', activeCompanyId, it.id], it);
  }, [qc, activeCompanyId]);

  useEffect(() => {
    if (!form.s.preferredVendorId || vendorLabel) return;
    let live = true;
    businessPartnersApi.getOne(form.s.preferredVendorId)
      .then((bp) => { if (live) setVendorLabel(`${bp.cardCode} - ${bp.cardName}`); })
      .catch(() => { if (live) setVendorLabel(form.s.preferredVendorId); });
    return () => { live = false; };
  }, [form.s.preferredVendorId, vendorLabel]);

  const lastCompany = useRef(activeCompanyId);
  useEffect(() => {
    if (lastCompany.current === activeCompanyId) return;
    lastCompany.current = activeCompanyId;
    setItem(null);
    setForm(emptyForm());
    setMode('find');
    setDirty(false);
    say('');
  }, [activeCompanyId]);

  const fetchItem = (id: string) =>
    qc.fetchQuery({ queryKey: ['inventory-item', activeCompanyId, id], queryFn: () => itemsApi.get(id), staleTime: 0 });

  const canLeave = () =>
    !(mode === 'update' || (mode === 'add' && dirty)) || window.confirm('Discard the unsaved changes to this item?');

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); } catch (e) { say(errMsg(e), true); } finally { setBusy(false); }
  };

  const toFind = () => {
    if (!canLeave()) return;
    setItem(null); setForm(emptyForm()); setMode('find'); setDirty(false); say('');
  };

  const addDefaults = (): ItemForm => {
    const f = emptyForm();
    Object.assign(f.s, {
      itemType: 'ITEM', status: 'ACTIVE', manageBy: 'NONE', glMethod: 'WAREHOUSE', valuationMethod: 'MOVING_AVERAGE',
      planningMethod: 'NONE', procurementMethod: 'BUY', issueMethod: 'BACKFLUSH',
      itemsPerPurchaseUnit: '1', purchaseQtyPerPackage: '1', itemsPerSalesUnit: '1', salesQtyPerPackage: '1',
      purchaseFactor1: '1', purchaseFactor2: '1', purchaseFactor3: '1', purchaseFactor4: '1',
      salesFactor1: '1', salesFactor2: '1', salesFactor3: '1', salesFactor4: '1',
      minStock: '0', maxStock: '0', requiredStock: '0', standardCost: '0', orderMultiple: '0', minOrderQty: '0',
      leadTimeDays: '0', toleranceDays: '0', defaultWarehouseId: defaultWarehouse?.id ?? '',
    });
    Object.assign(f.b, { isInventoryItem: true, isSalesItem: true, isPurchaseItem: true, manageByWarehouse: true });
    if (defaultWarehouse) f.warehouses = [newWhRow(defaultWarehouse)];
    f.priceListId = list01?.id ?? '';
    return f;
  };

  const toAdd = () => {
    if (!canLeave()) return;
    setItem(null);
    setForm(addDefaults());
    setMode('add');
    setDirty(false);
    setVendorLabel('');
    setVolEdited({ p: false, s: false });
    setInvWeightEdited(false);
    say(defaultWarehouse ? '' : 'No active default warehouse is set up. Add one in Administration > Setup > Inventory > Warehouses.');
  };

  const navigate = (dir: 'first' | 'prev' | 'next' | 'last') => {
    if (!canLeave()) return;
    const effective = !item && dir === 'prev' ? 'last' : !item && dir === 'next' ? 'first' : dir;
    void run(async () => {
      const it = await itemsApi.navigate(item?.id ?? '-', effective);
      if (!it) { say(effective === 'first' || effective === 'last' ? 'No items yet.' : 'No more records in this direction.'); return; }
      loadItem(it, form.priceListId);
      say('');
    });
  };

  const buildPayload = (): ItemPayload | string => {
    const p: ItemPayload = {};
    const s = form.s;
    for (const k of STRING_FIELDS) {
      const v = s[k].trim();
      if (REQUIRED_STRINGS.has(k)) { if (v) p[k] = v; continue; }
      p[k] = v || null;
    }
    if (!s.itemCode.trim()) return 'Enter the Item No.';
    if (!s.name.trim()) return 'Enter the Description.';
    if (s.status !== 'ADVANCED') { p.activeFrom = null; p.activeTo = null; }
    for (const k of NULLABLE_NUMBERS) {
      const v = s[k].trim();
      if (!v) { p[k] = null; continue; }
      const n = Number(v);
      if (!Number.isFinite(n)) return `${k} must be a number.`;
      p[k] = n;
    }
    for (const k of [...NUMBERS, ...INTS]) {
      const v = s[k].trim();
      if (!v) continue;
      const n = Number(v);
      if (!Number.isFinite(n)) return 'Enter numbers only in the numeric fields.';
      if ((INTS as readonly string[]).includes(k) && !Number.isInteger(n)) return 'Lead Time and Tolerance Days must be whole numbers.';
      p[k] = n;
    }
    for (const k of BOOLS) p[k] = form.b[k];
    p.properties = [...form.properties].sort((a, b) => a - b);
    const whRows = [];
    for (const w of form.warehouses) {
      const qty: Record<string, number> = {};
      for (const [k] of WH_QTY) {
        const v = w[k].trim();
        const n = v ? Number(v) : 0;
        if (!Number.isFinite(n) || n < 0) return `Warehouse ${w.code}: Min, Max and Required must be numbers of 0 or more.`;
        qty[k] = n;
      }
      if (qty.maxStock > 0 && qty.minStock > qty.maxStock) return `Warehouse ${w.code}: Min cannot be greater than Max.`;
      whRows.push({
        warehouseId: w.warehouseId,
        isLocked: w.isLocked,
        minStock: qty.minStock,
        maxStock: qty.maxStock,
        requiredStock: qty.requiredStock,
        inventoryAccountId: w.inventoryAccountId || null,
        cogsAccountId: w.cogsAccountId || null,
        adjustmentAccountId: w.adjustmentAccountId || null,
        priceDifferenceAccountId: w.priceDifferenceAccountId || null,
      });
    }
    p.warehouses = whRows;
    if (item) {
      if (p.valuationMethod === item.valuationMethod) delete p.valuationMethod;
      if (p.manageBy === item.manageBy) delete p.manageBy;
    }
    const price = form.unitPrice.trim();
    if (price && form.priceListId) {
      const n = Number(price);
      if (!Number.isFinite(n) || n < 0) return 'Unit Price must be a number of 0 or more.';
      const before = item?.prices.find((x) => x.priceListId === form.priceListId);
      if (!item || before?.price === null || before?.price === undefined || Number(before.price) !== n || before.derived) {
        p.priceListId = form.priceListId;
        p.unitPrice = n;
      }
    }
    const bc = form.barcode.trim();
    if (!item && bc) p.barcode = bc;
    return p;
  };

  const onFind = () => {
    const text = (form.s.itemCode || form.s.name).trim();
    void run(async () => {
      const res = await itemsApi.list({ q: text || undefined, page: 1, pageSize: 100 });
      if (res.items.length === 0) { say('No matching records found', true); return; }
      if (res.items.length === 1) { loadItem(await fetchItem(res.items[0].id), list01?.id); say(''); return; }
      setChoice(0);
      setChoices(res.items);
      say(res.total > res.items.length ? `${res.total} matches; showing the first ${res.items.length}.` : '');
    });
  };

  const onPrimary = () => {
    if (mode === 'find') { onFind(); return; }
    if (mode === 'ok') { close(); return; }
    const payload = buildPayload();
    if (typeof payload === 'string') { say(payload, true); return; }
    void run(async () => {
      if (mode === 'add') {
        const created = await itemsApi.create(payload);
        void qc.invalidateQueries({ queryKey: ['inventory-items'] });
        toAddAfterCreate(created);
        return;
      }
      if (!item) return;
      const barcodes = headerBarcodeList(item);
      if (barcodes) await itemsApi.saveBarcodes(item.id, barcodes);
      const updated = await itemsApi.update(item.id, payload);
      void qc.invalidateQueries({ queryKey: ['inventory-items'] });
      loadItem(updated, form.priceListId);
      say('Item updated.');
    });
  };

  const headerBarcodeList = (it: Item) => {
    const bc = form.barcode.trim();
    const header = it.barcodes[0];
    if (bc === (header?.barcode ?? '')) return null;
    const rest = it.barcodes.slice(header ? 1 : 0);
    const reused = rest.find((x) => x.barcode === bc);
    const others = rest.filter((x) => x.barcode !== bc).map((x) => ({ barcode: x.barcode, uomId: x.uomId }));
    if (!bc) return others;
    const uomId = reused?.uomId ?? header?.uomId ?? (form.s.inventoryUomId || null);
    return [{ barcode: bc, uomId }, ...others];
  };

  const onRemove = () => {
    if (mode !== 'ok' || !item) return;
    if (!window.confirm(`Remove item ${item.itemCode ?? ''}? This cannot be undone.`)) return;
    void run(async () => {
      const res = await itemsApi.remove(item.id);
      void qc.invalidateQueries({ queryKey: ['inventory-items'] });
      qc.removeQueries({ queryKey: ['inventory-item', activeCompanyId, item.id] });
      setItem(null);
      setForm(emptyForm());
      setMode('find');
      setDirty(false);
      say(res.message || 'Item removed.');
    });
  };

  const toAddAfterCreate = (created: Item) => {
    setItem(null);
    setForm(addDefaults());
    setMode('add');
    setDirty(false);
    setVendorLabel('');
    setVolEdited({ p: false, s: false });
    setInvWeightEdited(false);
    say(`Item ${created.itemCode ?? ''} added.`);
  };

  const chooseItem = (row: ItemListRow | undefined) => {
    if (!row) return;
    setChoices(null);
    void run(async () => { loadItem(await fetchItem(row.id), list01?.id); say(''); });
  };

  const onPriceList = (id: string) => {
    const p = item?.prices.find((x) => x.priceListId === id);
    setForm((f) => ({ ...f, priceListId: id, unitPrice: num(p?.price) }));
  };

  const priceCurrency = useMemo(() => {
    const pl = priceListsQ.data?.find((l) => l.id === form.priceListId);
    const cur = pl?.currencyId ? currenciesQ.data?.find((c) => c.id === pl.currencyId || c.code === pl.currencyId) : undefined;
    return cur?.code ?? 'Primary Currency';
  }, [priceListsQ.data, currenciesQ.data, form.priceListId]);

  const onUomGroup = (id: string) => {
    const g = uomGroupsQ.data?.find((x) => x.id === id);
    const base = g && typeof g.baseUomId === 'string' ? g.baseUomId : '';
    setForm((f) => {
      const s = { ...f.s, uomGroupId: id };
      if (base) for (const k of UOM_FIELDS) s[k] = base;
      return { ...f, s };
    });
    touch();
  };

  const onItemGroup = (id: string) => {
    const g = itemGroupsQ.data?.find((x) => x.id === id);
    setForm((f) => {
      const s = { ...f.s, itemGroupId: id };
      if (g && (mode === 'add' || !item?.hasTransactions)) {
        if (mode === 'add' && typeof g.defaultValuationMethod === 'string') s.valuationMethod = g.defaultValuationMethod;
        if (mode === 'add' && typeof g.glMethod === 'string') s.glMethod = g.glMethod;
      }
      return { ...f, s };
    });
    touch();
  };

  const setDim = (p: 'purchase' | 'sales', k: 'Length' | 'Width' | 'Height' | 'Volume' | 'Weight', v: string) => {
    const short = p === 'purchase' ? 'p' : 's';
    setForm((f) => {
      const s = { ...f.s, [`${p}${k}`]: v } as Record<StrKey, string>;
      if (k === 'Length' || k === 'Width' || k === 'Height') {
        if (!volEdited[short]) s[`${p}Volume`] = volumeOf(s[`${p}Length`], s[`${p}Width`], s[`${p}Height`]);
      }
      if (p === 'sales' && k === 'Weight' && !invWeightEdited) s.inventoryWeight = v;
      return { ...f, s };
    });
    if (k === 'Volume') setVolEdited((x) => ({ ...x, [short]: v !== '' }));
    touch();
  };

  const updateWh = (i: number, patch: Partial<WhRow>) => {
    setForm((f) => ({ ...f, warehouses: f.warehouses.map((w, j) => (j === i ? { ...w, ...patch } : w)) }));
    touch();
  };

  const addWarehouseRow = () => {
    const w = warehousesQ.data?.find((x) => x.id === addWhId);
    if (!w) return;
    if (form.warehouses.some((x) => x.warehouseId === w.id)) { say(`Warehouse ${w.code} is already on this item.`, true); return; }
    if (w.isActive === false) { say(`Warehouse ${w.code} is inactive.`, true); return; }
    setForm((f) => ({
      ...f,
      warehouses: [...f.warehouses, newWhRow(w)],
      s: f.s.defaultWarehouseId ? f.s : { ...f.s, defaultWarehouseId: w.id },
    }));
    setAddWhId('');
    touch();
  };

  const removeWarehouseRow = () => {
    if (selWh === null) return;
    const w = form.warehouses[selWh];
    if (!w) return;
    if (Number(w.onHand) !== 0) { say(`Warehouse ${w.code} holds stock and cannot be removed.`, true); return; }
    if (w.warehouseId === form.s.defaultWarehouseId) { say(`Warehouse ${w.code} is the default warehouse. Set another warehouse as the default first.`, true); return; }
    setForm((f) => ({ ...f, warehouses: f.warehouses.filter((_, j) => j !== selWh) }));
    setSelWh(null);
    touch();
  };

  const setDefaultWhse = () => {
    if (selWh === null || !form.warehouses[selWh]) { say('Select a warehouse row first.', true); return; }
    const w = form.warehouses[selWh];
    if (mode === 'add' || !item) {
      setForm((f) => ({ ...f, s: { ...f.s, defaultWarehouseId: w.warehouseId } }));
      say(`Default warehouse set to ${w.code}.`);
      return;
    }
    if (!w.saved) { say('Press Update to save the new warehouse row before making it the default.', true); return; }
    if (mode === 'update') { say('Press Update to save your changes before setting the default warehouse.', true); return; }
    void run(async () => {
      const it = await itemsApi.setDefaultWarehouse(item.id, w.warehouseId);
      loadItem(it, form.priceListId);
      say(`Default warehouse set to ${w.code}.`);
    });
  };

  const onBrowse = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length || !item) return;
    void run(async () => {
      for (const f of files) await itemsApi.uploadAttachment(item.id, f);
      const it = await fetchItem(item.id);
      setItem(it);
      say(`${files.length} file(s) attached.`);
    });
  };

  const onDisplay = () => {
    const a = selAttachment !== null ? item?.attachments[selAttachment] : undefined;
    if (!a) return;
    void run(async () => {
      const blob = await itemsApi.downloadAttachment(a.id);
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    });
  };

  const onDeleteAttachment = () => {
    const a = selAttachment !== null ? item?.attachments[selAttachment] : undefined;
    if (!a || !item) return;
    if (!window.confirm(`Delete the attachment "${a.fileName}"?`)) return;
    void run(async () => {
      await itemsApi.deleteAttachment(a.id);
      const it = await fetchItem(item.id);
      setItem(it);
      setSelAttachment(null);
      say('Attachment deleted.');
    });
  };

  const primaryLabel = { find: 'Find', add: 'Add', ok: 'OK', update: 'Update' }[mode];
  const locked = !!item?.hasTransactions;
  const lockNote = 'Locked: the item has inventory transactions.';

  const toolbar = (
    <>
      <ToolBtn onClick={toFind} title="Find mode"><Search className="w-3 h-3" /> Find</ToolBtn>
      <ToolBtn onClick={toAdd} title="Add mode"><FilePlus2 className="w-3 h-3" /> Add</ToolBtn>
      <span className="w-px h-4 bg-[#c8c8c8] mx-1" />
      <ToolBtn disabled={busy} onClick={() => navigate('first')} title="First record"><ChevronsLeft className="w-3 h-3" /></ToolBtn>
      <ToolBtn disabled={busy} onClick={() => navigate('prev')} title="Previous record"><ChevronLeft className="w-3 h-3" /></ToolBtn>
      <ToolBtn disabled={busy} onClick={() => navigate('next')} title="Next record"><ChevronRight className="w-3 h-3" /></ToolBtn>
      <ToolBtn disabled={busy} onClick={() => navigate('last')} title="Last record"><ChevronsRight className="w-3 h-3" /></ToolBtn>
      <span className="w-px h-4 bg-[#c8c8c8] mx-1" />
      <ToolBtn disabled={busy || mode !== 'ok' || !item} onClick={onRemove} title="Remove this item"><Trash2 className="w-3 h-3" /> Remove</ToolBtn>
    </>
  );

  const dims = (p: 'purchase' | 'sales') => (
    <div className="flex flex-col gap-0.5">
      {(['Length', 'Width', 'Height'] as const).map((k) => (
        <Row key={k} label={k} labelWidth={110}>
          <YInput className="w-[112px] text-right" value={form.s[`${p}${k}`]} onChange={(e) => setDim(p, k, e.target.value)} />
          {k === 'Length' && (
            <RefSelect className="w-[60px] ml-1" rows={lengthQ.data} value={form.s[`${p}LengthUnitId`]} onChange={(v) => setS(`${p}LengthUnitId`, v)} />
          )}
        </Row>
      ))}
      <Row label="Volume" labelWidth={110}>
        <YInput className="w-[112px] text-right" value={form.s[`${p}Volume`]} onChange={(e) => setDim(p, 'Volume', e.target.value)} />
        <YInput className="w-[60px] ml-1" placeholder="cm3" {...txt(`${p}VolumeUnit`)} />
      </Row>
      <Row label="Weight" labelWidth={110}>
        <YInput className="w-[112px] text-right" value={form.s[`${p}Weight`]} onChange={(e) => setDim(p, 'Weight', e.target.value)} />
        <RefSelect className="w-[60px] ml-1" rows={weightQ.data} value={form.s[`${p}WeightUnitId`]} onChange={(v) => setS(`${p}WeightUnitId`, v)} />
      </Row>
    </div>
  );

  const factors = (p: 'purchase' | 'sales') => (
    <div className="flex flex-col gap-0.5">
      {([1, 2, 3, 4] as const).map((n) => (
        <Row key={n} label={`Factor ${n}`} labelWidth={110}>
          <YInput className="w-[112px] text-right" {...txt(`${p}Factor${n}`)} />
        </Row>
      ))}
    </div>
  );

  const taxGroup = (k: 'purchaseTaxCodeId' | 'salesTaxCodeId', rows: RefOption[] | undefined, w = 170) => {
    const t = rows?.find((x) => x.id === form.s[k]);
    return (
      <Row label="Tax Group" labelWidth={w}>
        <RefSelect className="w-[118px]" rows={rows} value={form.s[k]} onChange={(v) => setS(k, v)} />
        <GInput className="w-[50px] ml-1 text-right" value={t ? num(t.rate) : ''} />
        <span className="text-[11px] ml-1">%</span>
      </Row>
    );
  };

  const opts = (list: readonly (readonly [string, string])[]) =>
    list.map(([v, l]) => <option key={v} value={v}>{l}</option>);

  const customs = customsQ.data?.find((c) => c.id === form.s.customsGroupId);
  const selectedWhRow = selWh !== null ? form.warehouses[selWh] : undefined;
  const glBy = form.s.glMethod;

  return (
    <div className="relative flex flex-col h-full bg-[#f7f7f7]">
      <div className="flex items-center gap-1 px-2 py-1 bg-[#f0f0f0] border-b border-[#d4d0c8] shrink-0 flex-wrap">{toolbar}</div>

      <div className="flex-1 min-h-0 overflow-auto p-2 flex flex-col">
        <div className="flex justify-between shrink-0">
          <div className="flex flex-col gap-0">
            <Row label="Item No." labelWidth={110}>
              <YSelect className="w-[66px]" value="Manual" onChange={() => undefined}>
                <option>Manual</option>
              </YSelect>
              <YInput className="w-[180px]" autoFocus {...txt('itemCode')} />
            </Row>
            <Row label="Description" labelWidth={180}><YInput className="w-[380px]" {...txt('name')} /></Row>
            <Row label="Foreign Name" labelWidth={180}><YInput className="w-[380px]" {...txt('foreignName')} /></Row>
            <Row label="Item Type" labelWidth={180}>
              <YSelect className="w-[180px]" {...txt('itemType')}>
                {find && <option value="" />}
                {opts(ITEM_TYPES)}
              </YSelect>
              {form.s.itemType === 'FIXED_ASSET' && (
                <>
                  <span className="text-[11px] ml-3 mr-1">Asset Class</span>
                  <RefSelect className="w-[150px]" rows={assetClassesQ.data} value={form.s.fixedAssetClassId} onChange={(v) => setS('fixedAssetClassId', v)} />
                </>
              )}
            </Row>
            <Row label="Item Group" labelWidth={180}>
              <RefSelect className="w-[180px]" rows={itemGroupsQ.data} activeOnly value={form.s.itemGroupId} onChange={onItemGroup} />
            </Row>
            <div className="flex items-center">
              <Row label="UoM Group" labelWidth={180}>
                <RefSelect className="w-[180px]" rows={uomGroupsQ.data} activeOnly value={form.s.uomGroupId} onChange={onUomGroup} blank="Manual" />
              </Row>
              <Row label="Bar Code" labelWidth={100} className="ml-4">
                <YInput className="w-[92px]" value={form.barcode} onChange={(e) => { setForm((f) => ({ ...f, barcode: e.target.value })); touch(); }} />
                <DotsBtn
                  className="ml-[74px]"
                  title="Bar codes"
                  onClick={() => (item ? setDialog('barcodes') : say('Add the item first, then manage its bar codes.', true))}
                />
              </Row>
            </div>
            <div className="flex items-center">
              <Row label="Price List" labelWidth={180}>
                <RefSelect className="w-[180px]" rows={priceListsQ.data} value={form.priceListId} onChange={onPriceList} />
              </Row>
              <Row label="Unit Price" labelWidth={100} className="ml-[18px]">
                <GInput className="w-[92px]" value={priceCurrency} />
                <YInput
                  className="w-[92px] text-right"
                  value={form.unitPrice}
                  disabled={find}
                  onChange={(e) => { setForm((f) => ({ ...f, unitPrice: e.target.value })); touch(); }}
                />
                <DotsBtn
                  className="ml-[74px]"
                  title="Prices"
                  onClick={() => (item ? setDialog('prices') : say('Add the item first, then view its prices.', true))}
                />
              </Row>
            </div>
          </div>
          <div className="flex flex-col gap-1 pr-4 pt-1 w-[190px]">
            <Check label="Inventory Item" checked={form.b.isInventoryItem} disabled={find} onChange={(v) => setB('isInventoryItem', v)} />
            <Check label="Sales Item" checked={form.b.isSalesItem} disabled={find} onChange={(v) => setB('isSalesItem', v)} />
            <Check label="Purchasing Item" checked={form.b.isPurchaseItem} disabled={find} onChange={(v) => setB('isPurchaseItem', v)} />
          </div>
        </div>

        <div className="mt-4 flex-1 min-h-[420px] flex flex-col">
          <SapTabs tabs={TABS} active={tab} onChange={setTab} stretch />
          <div className="flex-1 bg-[#f7f7f7] border border-t-0 border-[#a8a8a8] p-3 flex flex-col">
            {tab === 'General' && (
              <div className="flex-1 flex flex-col">
                <Check label="Withholding Tax Liable" checked={form.b.withholdingTaxLiable} disabled={find} onChange={(v) => setB('withholdingTaxLiable', v)} className="ml-5" />
                <div className="h-8" />
                <Check label="Do Not Apply Discount Groups" checked={form.b.noDiscountGroups} disabled={find} onChange={(v) => setB('noDiscountGroups', v)} />
                <div className="flex flex-col mt-0.5">
                  <Row label="Manufacturer" labelWidth={155}>
                    <RefSelect className="w-[192px]" rows={manufacturersQ.data} activeOnly value={form.s.manufacturerId} onChange={(v) => setS('manufacturerId', v)} blank="- No Manufacturer -" />
                  </Row>
                  <Row label="Additional Identifier" labelWidth={155}><YInput className="w-[192px]" {...txt('additionalIdentifier')} /></Row>
                  <Row label="Shipping Type" labelWidth={155}>
                    <RefSelect className="w-[192px]" rows={shippingQ.data} activeOnly value={form.s.shippingTypeId} onChange={(v) => setS('shippingTypeId', v)} />
                  </Row>
                  <div className="text-[11px] underline mt-0.5 leading-[19px]">Serial and Batch Numbers</div>
                  <Row label="Manage Item by" labelWidth={155}>
                    <YSelect className="w-[192px]" disabled={locked} {...txt('manageBy')}>
                      {find && <option value="" />}
                      {opts(MANAGE_BY)}
                    </YSelect>
                    {locked && <span className="text-[10px] text-[#7a4b00] ml-2">{lockNote}</span>}
                  </Row>
                </div>
                <div className="flex-1 min-h-[60px]" />
                <div className="flex justify-between items-end">
                  <div className="flex flex-col gap-1">
                    <Radio name="imd-status" label="Active" checked={form.s.status === 'ACTIVE'} disabled={find} onChange={() => setS('status', 'ACTIVE')} />
                    <Radio name="imd-status" label="Inactive" checked={form.s.status === 'INACTIVE'} disabled={find} onChange={() => setS('status', 'INACTIVE')} />
                    <Radio name="imd-status" label="Advanced" checked={form.s.status === 'ADVANCED'} disabled={find} onChange={() => setS('status', 'ADVANCED')} />
                    {form.s.status === 'ADVANCED' && (
                      <div className="flex items-center gap-1 ml-5">
                        <span className="text-[11px]">From</span>
                        <YInput type="date" className="w-[110px]" {...txt('activeFrom')} />
                        <span className="text-[11px] ml-1">To</span>
                        <YInput type="date" className="w-[110px]" {...txt('activeTo')} />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col gap-0.5 mr-8">
                    <Row label="Linked to Resource" labelWidth={200}><YInput className="w-[200px]" {...txt('linkedResource')} /></Row>
                    <div className="h-4" />
                    <Row label="Standard Item Identification" labelWidth={200}><YInput className="w-[200px]" {...txt('standardItemId')} /></Row>
                    <Row label="Commodity Classification" labelWidth={200}><YInput className="w-[200px]" {...txt('commodityClass')} /></Row>
                  </div>
                </div>
              </div>
            )}

            {tab === 'Purchasing Data' && (
              <div className="flex flex-col flex-1">
                <div className="flex gap-16">
                  <div className="flex flex-col w-[380px]">
                    <div className="h-3" />
                    <Row label="Preferred Vendor" labelWidth={255}>
                      <VendorPicker
                        value={form.s.preferredVendorId}
                        label={vendorLabel}
                        disabled={find}
                        onPick={(id, l) => { setS('preferredVendorId', id); setVendorLabel(l); }}
                      />
                    </Row>
                    <div className="h-4" />
                    <Row label="Mfr Catalog No." labelWidth={255}><YInput className="w-[118px]" {...txt('mfrCatalogNo')} /></Row>
                    <div className="h-5" />
                    <Row label="Purchasing UoM Name" labelWidth={255}>
                      <RefSelect className="w-[118px]" rows={uomsQ.data} activeOnly only={groupUoms} value={form.s.purchaseUomId} onChange={(v) => setS('purchaseUomId', v)} />
                    </Row>
                    <Row label="Items per Purchasing Unit" labelWidth={255}><YInput className="w-[118px] text-right" {...txt('itemsPerPurchaseUnit')} /></Row>
                    <div className="h-4" />
                    <Row label="Packaging UoM Name" labelWidth={255}>
                      <RefSelect className="w-[118px]" rows={uomsQ.data} activeOnly only={groupUoms} value={form.s.purchasePackUomId} onChange={(v) => setS('purchasePackUomId', v)} />
                    </Row>
                    <Row label="Quantity per Package" labelWidth={255}><YInput className="w-[118px] text-right" {...txt('purchaseQtyPerPackage')} /></Row>
                  </div>
                  <div className="flex flex-col">
                    <div className="flex justify-end mb-8">
                      <DotsBtn
                        title="Vendors of this item"
                        className="bg-gradient-to-b from-[#fff4bf] to-[#f6cd4f] border-[#c9a227]"
                        onClick={() => (item ? setDialog('vendors') : say('Add the item first, then view its vendors.', true))}
                      />
                    </div>
                    {dims('purchase')}
                    <div className="h-8" />
                    {factors('purchase')}
                  </div>
                </div>
                <div className="flex-1 min-h-[30px]" />
                <div className="flex flex-col w-[460px]">
                  <Row label="Customs Group" labelWidth={255}>
                    <RefSelect className="w-[118px]" rows={customsQ.data} activeOnly value={form.s.customsGroupId} onChange={(v) => setS('customsGroupId', v)} />
                    <GInput className="w-[50px] ml-1 text-right" value={customs ? num(customs.percent) : ''} />
                    <span className="text-[11px] ml-1">%</span>
                  </Row>
                  {taxGroup('purchaseTaxCodeId', purchaseTax, 255)}
                </div>
              </div>
            )}

            {tab === 'Sales Data' && (
              <div className="flex gap-16">
                <div className="flex flex-col w-[340px]">
                  <div className="h-3" />
                  {taxGroup('salesTaxCodeId', salesTax, 210)}
                  <div className="h-14" />
                  <Row label="Sales UoM Name" labelWidth={210}>
                    <RefSelect className="w-[124px]" rows={uomsQ.data} activeOnly only={groupUoms} value={form.s.salesUomId} onChange={(v) => setS('salesUomId', v)} />
                  </Row>
                  <Row label="Items per Sales Unit" labelWidth={210}><YInput className="w-[124px] text-right" {...txt('itemsPerSalesUnit')} /></Row>
                  <div className="h-4" />
                  <Row label="Packaging UoM Name" labelWidth={210}>
                    <RefSelect className="w-[124px]" rows={uomsQ.data} activeOnly only={groupUoms} value={form.s.salesPackUomId} onChange={(v) => setS('salesPackUomId', v)} />
                  </Row>
                  <Row label="Quantity per Package" labelWidth={210}><YInput className="w-[124px] text-right" {...txt('salesQtyPerPackage')} /></Row>
                </div>
                <div className="flex flex-col">
                  <div className="h-14" />
                  {dims('sales')}
                  <div className="h-8" />
                  {factors('sales')}
                  <div className="h-6" />
                  <Row label="Create QR Code From" labelWidth={186} className="items-start -ml-[76px]">
                    <textarea className="w-[162px] h-[34px] text-[11px] bg-[#fbf3b5] border border-[#dcd49a] outline-none focus:bg-[#fde88a] resize-none px-1" {...txt('qrCodeSource')} />
                  </Row>
                </div>
              </div>
            )}

            {tab === 'Inventory Data' && (
              <div className="flex flex-col flex-1">
                <div className="flex gap-12">
                  <div className="flex flex-col w-[350px]">
                    <Row label="Set G/L Accounts By" labelWidth={200}>
                      <YSelect className="w-[150px]" {...txt('glMethod')}>
                        {find && <option value="" />}
                        {opts(GL_BY)}
                      </YSelect>
                    </Row>
                    <div className="h-3" />
                    <Row label="UoM Name" labelWidth={200}>
                      <RefSelect className="w-[150px]" rows={uomsQ.data} activeOnly only={groupUoms} value={form.s.inventoryUomId} onChange={(v) => setS('inventoryUomId', v)} />
                    </Row>
                    <Row label="Weight" labelWidth={200}>
                      <YInput
                        className="w-[150px] text-right"
                        value={form.s.inventoryWeight}
                        onChange={(e) => { setInvWeightEdited(true); setS('inventoryWeight', e.target.value); }}
                      />
                    </Row>
                    <div className="h-12" />
                    <Row label="Valuation Method" labelWidth={200}>
                      <YSelect className="w-[150px]" disabled={locked} {...txt('valuationMethod')}>
                        {find && <option value="" />}
                        {opts(VALUATION)}
                      </YSelect>
                    </Row>
                    {locked && <div className="text-[10px] text-[#7a4b00] ml-[204px]">{lockNote} Use Inventory Valuation Method when its stock is 0.</div>}
                    <Row label="Item Cost" labelWidth={200}>
                      {form.s.valuationMethod === 'STANDARD'
                        ? <YInput className="w-[150px] text-right" {...txt('standardCost')} />
                        : <GInput className="w-[150px] text-right" value={form.s.standardCost} title="Item Cost can be entered only for the Standard valuation method." />}
                    </Row>
                  </div>
                  <div className="flex flex-col">
                    <Check label="Manage Inventory by Warehouse" checked={form.b.manageByWarehouse} disabled={find} onChange={(v) => setB('manageByWarehouse', v)} />
                    <SubHead className="mt-0.5">Inventory Level</SubHead>
                    <Row label="Required (Purchasing UoM)" labelWidth={185}><YInput className="w-[145px] text-right" {...txt('requiredStock')} /></Row>
                    <Row label="Minimum" labelWidth={185}><YInput className="w-[145px] text-right" {...txt('minStock')} /></Row>
                    <Row label="Maximum" labelWidth={185}><YInput className="w-[145px] text-right" {...txt('maxStock')} /></Row>
                  </div>
                </div>

                {glBy === 'ITEM_LEVEL' && (
                  <div className="mt-3 flex flex-col w-[560px]">
                    <SubHead>G/L Accounts (Item Level)</SubHead>
                    {GL_ACCOUNTS.map(([k, l]) => (
                      <Row key={k} label={l} labelWidth={200}>
                        <RefSelect className="w-[300px]" rows={accountsQ.data} activeOnly value={form.s[k]} onChange={(v) => setS(k, v)} />
                      </Row>
                    ))}
                  </div>
                )}

                {glBy === 'ITEM_GROUP' && (
                  <div className="mt-3 flex flex-col w-[560px]">
                    <SubHead>G/L Accounts (Item Group{selectedGroup ? ` ${selectedGroup.code}` : ''})</SubHead>
                    {!selectedGroup && <div className="text-[10px] text-[#666]">Select an Item Group to see its G/L accounts.</div>}
                    {selectedGroup && GL_ACCOUNTS.map(([k, l]) => (
                      <Row key={k} label={l} labelWidth={200}>
                        <GInput className="w-[300px]" value={refLabel(accountsQ.data, selectedGroup[k]) || num(selectedGroup[k])} />
                      </Row>
                    ))}
                  </div>
                )}

                <div className="mt-4 flex flex-col w-[730px] max-w-full">
                  <div className="h-[178px] border border-[#b8b8b8] bg-[#e9e9e9] overflow-auto">
                    <table className="border-collapse text-[11px] w-full table-fixed">
                      <thead className="sticky top-0 z-10">
                        <tr>
                          <Th w={26}>#</Th><Th w={66}>Whse Code</Th><Th w={120}>Whse Name</Th><Th w={46}>Locked</Th>
                          <Th w={78}>In Stock</Th><Th w={78}>Committed</Th><Th w={78}>Ordered</Th>
                          <Th w={62}>Min</Th><Th w={62}>Max</Th><Th w={66}>Required</Th><Th w={50}>Default</Th>
                        </tr>
                      </thead>
                      <tbody>
                        {form.warehouses.map((w, i) => (
                          <tr key={w.warehouseId} onClick={() => setSelWh(i)} className={cn(selWh === i && 'outline outline-1 outline-[#e0a800]')}>
                            <Td shaded className={selWh === i ? 'bg-[#fde88a]' : undefined}>{i + 1}</Td>
                            <Td>{w.code}</Td>
                            <Td>{w.name}</Td>
                            <Td className="text-center">
                              <input
                                type="checkbox"
                                className="w-[12px] h-[12px] accent-[#e0a800] align-middle"
                                checked={w.isLocked}
                                disabled={find}
                                onChange={(e) => updateWh(i, { isLocked: e.target.checked })}
                              />
                            </Td>
                            <Td shaded right>{w.onHand}</Td>
                            <Td shaded right>{w.committed}</Td>
                            <Td shaded right>{w.ordered}</Td>
                            {WH_QTY.map(([k, l]) => (
                              <td key={k} className="border border-[#d0d0d0] h-[20px] bg-white p-0">
                                <input
                                  className="w-full h-full px-1 text-right outline-none bg-transparent focus:bg-[#fde88a]"
                                  aria-label={`${l} for warehouse ${w.code}`}
                                  value={w[k]}
                                  disabled={find}
                                  onChange={(e) => updateWh(i, { [k]: e.target.value })}
                                />
                              </td>
                            ))}
                            <Td shaded className="text-center">{w.warehouseId === form.s.defaultWarehouseId ? 'Yes' : ''}</Td>
                          </tr>
                        ))}
                        {Array.from({ length: Math.max(0, 6 - form.warehouses.length) }).map((_, i) => (
                          <tr key={`f${i}`} style={{ height: 20 }}>
                            <Td shaded /><Td /><Td /><Td /><Td shaded /><Td shaded /><Td shaded /><Td /><Td /><Td /><Td shaded />
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {glBy === 'WAREHOUSE' && selectedWhRow && (
                    <div className="mt-2 flex flex-col">
                      <SubHead>G/L Accounts for warehouse {selectedWhRow.code}</SubHead>
                      {GL_ACCOUNTS.map(([k, l]) => (
                        <Row key={k} label={l} labelWidth={200}>
                          <RefSelect className="w-[300px]" rows={accountsQ.data} activeOnly value={selectedWhRow[k]} onChange={(v) => selWh !== null && updateWh(selWh, { [k]: v })} />
                        </Row>
                      ))}
                    </div>
                  )}
                  {glBy === 'WAREHOUSE' && !selectedWhRow && form.warehouses.length > 0 && (
                    <div className="mt-1 text-[10px] text-[#666]">Select a warehouse row to set its G/L accounts.</div>
                  )}
                  <div className="flex justify-between mt-2">
                    <div className="flex items-center gap-1">
                      <RefSelect className="w-[200px]" rows={warehousesQ.data} activeOnly value={addWhId} onChange={setAddWhId} disabled={find} blank="Add warehouse…" />
                      <SapBtn disabled={find || !addWhId} onClick={addWarehouseRow}>Add Row</SapBtn>
                      <SapBtn disabled={find || selWh === null} onClick={removeWarehouseRow}>Remove Row</SapBtn>
                    </div>
                    <SapBtn className="w-[176px]" disabled={find || busy} onClick={setDefaultWhse}>Set Default Whse</SapBtn>
                  </div>
                </div>
              </div>
            )}

            {tab === 'Planning Data' && (
              <div className="flex flex-col w-[600px] max-w-full">
                <div className="h-2" />
                <Row label="Planning Method" labelWidth={205}>
                  <YSelect className="w-[362px]" {...txt('planningMethod')}>{find && <option value="" />}{opts(PLANNING)}</YSelect>
                </Row>
                <Row label="Procurement Method" labelWidth={205}>
                  <YSelect className="w-[362px]" {...txt('procurementMethod')}>{find && <option value="" />}{opts(PROCUREMENT)}</YSelect>
                </Row>
                <div className="h-4" />
                <Row label="Order Interval" labelWidth={205}>
                  <YSelect className="w-[362px]" {...txt('orderInterval')}>{opts(ORDER_INTERVAL)}</YSelect>
                </Row>
                <Row label="Order Multiple" labelWidth={205}><YInput className="w-[362px] text-right" {...txt('orderMultiple')} /></Row>
                <Row label="Minimum Order Qty" labelWidth={205}><YInput className="w-[362px] text-right" {...txt('minOrderQty')} /></Row>
                <Row label="Checking Rule" labelWidth={205}><YInput className="w-[362px]" {...txt('checkingRule')} /></Row>
                <div className="h-3" />
                <Row label="Lead Time" labelWidth={205}><YInput className="w-[362px] text-right" {...txt('leadTimeDays')} /><span className="text-[11px] ml-1">Days</span></Row>
                <Row label="Tolerance Days" labelWidth={205}><YInput className="w-[362px] text-right" {...txt('toleranceDays')} /><span className="text-[11px] ml-1">Days</span></Row>
              </div>
            )}

            {tab === 'Production Data' && (
              <div className="flex flex-col w-[380px]">
                <div className="h-2" />
                <Check label="Phantom Item" checked={form.b.isPhantom} disabled={find} onChange={(v) => setB('isPhantom', v)} />
                <Row label="Issue Method" labelWidth={215}>
                  <YSelect className="w-[162px]" {...txt('issueMethod')}>{find && <option value="" />}{opts(ISSUE_METHOD)}</YSelect>
                </Row>
                <div className="h-20" />
                <Row label="BOM Type" labelWidth={215}><GInput className="w-[162px]" value="" /></Row>
                <Row label="No. of Item Components" labelWidth={215}><GInput className="w-[162px] text-right" value="0" /></Row>
                <Row label="No. of Resource Components" labelWidth={215}><GInput className="w-[162px] text-right" value="0" /></Row>
                <div className="h-3" />
                <Row label="No. of Route Stages" labelWidth={215}><GInput className="w-[162px] text-right" value="0" /></Row>
                <Row label="Production Std Cost" labelWidth={215}><GInput className="w-[162px] text-right" value="0.00" /></Row>
                <Check label="Include in Production Std Cost Rollup" checked={false} disabled className="ml-5" />
              </div>
            )}

            {tab === 'Properties' && (
              <div className="flex gap-7">
                <div className="w-[470px] h-[290px] border border-[#b8b8b8] bg-[#e9e9e9] overflow-auto">
                  <table className="border-collapse text-[11px] w-full table-fixed">
                    <colgroup><col style={{ width: 26 }} /><col /></colgroup>
                    <thead className="sticky top-0">
                      <tr><Th>#</Th><Th>Property Name</Th></tr>
                    </thead>
                    <tbody>
                      {propsQ.isLoading && <tr><td colSpan={2} className="px-1 text-[#777]">Loading…</td></tr>}
                      {propsQ.error && <tr><td colSpan={2} className="px-1 text-[#b00020]">{errMsg(propsQ.error)}</td></tr>}
                      {propsQ.data?.map((p) => {
                        const n = Number(p.number);
                        const on = form.properties.includes(n);
                        return (
                          <tr
                            key={p.id}
                            onClick={() => {
                              if (find) return;
                              setForm((f) => ({ ...f, properties: on ? f.properties.filter((x) => x !== n) : [...f.properties, n] }));
                              touch();
                            }}
                            className={cn('h-[20px] cursor-default', on ? 'bg-[#fde88a]' : 'bg-[#e4e4e4]')}
                          >
                            <td className="border border-[#d0d0d0] px-1">{n}</td>
                            <td className="border border-[#d0d0d0] px-1">{p.name}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-col gap-1.5">
                  <SapBtn
                    className="w-[162px]"
                    disabled={find || !propsQ.data}
                    onClick={() => { setForm((f) => ({ ...f, properties: (propsQ.data ?? []).map((p) => Number(p.number)) })); touch(); }}
                  >
                    Select All
                  </SapBtn>
                  <SapBtn className="w-[162px]" disabled={find} onClick={() => { setForm((f) => ({ ...f, properties: [] })); touch(); }}>Clear Selection</SapBtn>
                </div>
              </div>
            )}

            {tab === 'Remarks' && (
              <div className="flex-1 flex justify-end">
                <textarea
                  className="w-1/2 min-h-[280px] h-full text-[11px] bg-[#fdee9e] border border-[#c8c8c8] outline-none p-1 resize-none"
                  {...txt('remarks')}
                />
              </div>
            )}

            {tab === 'Attachments' && (
              <div className="flex gap-10 pl-8">
                <div className="w-[565px] h-[318px] border border-[#b8b8b8] bg-[#e9e9e9] overflow-auto">
                  <table className="border-collapse text-[11px] w-full table-fixed">
                    <thead className="sticky top-0 z-10">
                      <tr><Th w={26}>#</Th><Th>File Name</Th><Th w={140}>Attachment Date</Th><Th w={80}>Size</Th></tr>
                    </thead>
                    <tbody>
                      {(item?.attachments ?? []).map((a, i) => (
                        <tr key={a.id} onClick={() => setSelAttachment(i)} onDoubleClick={onDisplay} className={cn(selAttachment === i && 'outline outline-1 outline-[#e0a800]')}>
                          <Td shaded className={selAttachment === i ? 'bg-[#fde88a]' : undefined}>{i + 1}</Td>
                          <Td shaded>{a.fileName}</Td>
                          <Td shaded>{new Date(a.uploadedAt).toLocaleString()}</Td>
                          <Td shaded right>{`${Math.max(1, Math.round(a.sizeBytes / 1024))} KB`}</Td>
                        </tr>
                      ))}
                      {Array.from({ length: Math.max(0, 14 - (item?.attachments.length ?? 0)) }).map((_, i) => (
                        <tr key={`f${i}`} style={{ height: 20 }}><Td shaded /><Td shaded /><Td shaded /><Td shaded /></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-col pt-10">
                  <input ref={fileRef} type="file" multiple className="hidden" onChange={onBrowse} />
                  <SapBtn
                    className="w-[88px]"
                    disabled={find || busy}
                    onClick={() => (item ? fileRef.current?.click() : say('Add the item first, then attach files.', true))}
                  >
                    Browse
                  </SapBtn>
                  <SapBtn className="w-[88px] mt-4" disabled={busy || selAttachment === null || !item?.attachments[selAttachment]} onClick={onDisplay}>
                    Display
                  </SapBtn>
                  <div className="h-[110px]" />
                  <SapBtn className="w-[88px]" disabled={busy || selAttachment === null || !item?.attachments[selAttachment]} onClick={onDeleteAttachment}>
                    Delete
                  </SapBtn>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 mt-3 shrink-0">
          <SapBtn primary disabled={busy || !activeCompanyId} onClick={onPrimary}>{primaryLabel}</SapBtn>
          <SapBtn onClick={() => { if (canLeave()) close(); }}>Cancel</SapBtn>
          {busy && <span className="text-[10.5px] text-[#666] ml-2">Working…</span>}
          {!busy && note && <span className={cn('text-[10.5px] ml-2', isError ? 'text-[#b00020]' : 'text-[#7a4b00]')}>{note}</span>}
          {!activeCompanyId && <span className="text-[10.5px] text-[#b00020] ml-2">Select a company first.</span>}
        </div>
      </div>

      {choices && (
        <Dialog title="List of Items" onClose={() => setChoices(null)} width={620}>
          <div className="h-[300px] border border-[#b8b8b8] bg-[#e9e9e9] overflow-auto">
            <table className="border-collapse text-[11px] w-full table-fixed">
              <thead className="sticky top-0"><tr><Th w={26}>#</Th><Th w={130}>Item No.</Th><Th>Item Description</Th><Th w={130}>Item Group</Th></tr></thead>
              <tbody>
                {choices.map((r, i) => (
                  <tr key={r.id} onClick={() => setChoice(i)} onDoubleClick={() => chooseItem(r)} className={cn('cursor-default', choice === i && 'outline outline-1 outline-[#e0a800]')}>
                    <Td shaded className={choice === i ? 'bg-[#fde88a]' : undefined}>{i + 1}</Td>
                    <Td>{r.itemCode}</Td>
                    <Td>{r.name}</Td>
                    <Td>{r.itemGroup?.name ?? ''}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-2">
            <SapBtn primary onClick={() => chooseItem(choices[choice])}>Choose</SapBtn>
            <SapBtn onClick={() => setChoices(null)}>Cancel</SapBtn>
          </div>
        </Dialog>
      )}

      {dialog === 'barcodes' && item && (
        <BarcodesDialog
          item={item}
          uoms={uomsQ.data}
          onClose={() => setDialog(null)}
          onSaved={async () => {
            const it = await fetchItem(item.id);
            setItem(it);
            setForm((f) => ({ ...f, barcode: it.barcodes[0]?.barcode ?? '' }));
            say('Bar codes saved.');
          }}
        />
      )}

      {dialog === 'prices' && item && (
        <Dialog title={`Prices - ${item.itemCode ?? ''}`} onClose={() => setDialog(null)} width={560}>
          <div className="max-h-[300px] border border-[#b8b8b8] bg-[#e9e9e9] overflow-auto">
            <table className="border-collapse text-[11px] w-full table-fixed">
              <thead className="sticky top-0"><tr><Th w={26}>#</Th><Th>Price List</Th><Th w={110}>Price</Th><Th w={90}>Currency</Th><Th w={90}>Source</Th></tr></thead>
              <tbody>
                {item.prices.map((p, i) => (
                  <tr key={p.priceListId}>
                    <Td shaded>{i + 1}</Td>
                    <Td>{`${p.code} - ${p.name}`}</Td>
                    <Td right>{p.price ?? ''}</Td>
                    <Td>{p.currencyId ? refLabel(currenciesQ.data, p.currencyId) || p.currencyId : 'Primary'}</Td>
                    <Td>{p.price === null ? '' : p.derived ? 'Factor' : 'Manual'}</Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div><SapBtn primary onClick={() => setDialog(null)}>OK</SapBtn></div>
        </Dialog>
      )}

      {dialog === 'vendors' && item && (
        <VendorsDialog
          item={item}
          preferredLabel={vendorLabel}
          onClose={() => setDialog(null)}
          onPick={(id, l) => { setS('preferredVendorId', id); setVendorLabel(l); setDialog(null); }}
        />
      )}
    </div>
  );
};

const BarcodesDialog: React.FC<{
  item: Item;
  uoms: RefOption[] | undefined;
  onClose: () => void;
  onSaved: () => Promise<void>;
}> = ({ item, uoms, onClose, onSaved }) => {
  const [rows, setRows] = useState(item.barcodes.map((b) => ({ barcode: b.barcode, uomId: b.uomId ?? '' })));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const clean = rows.map((r) => ({ barcode: r.barcode.trim(), uomId: r.uomId || null })).filter((r) => r.barcode);
    setBusy(true);
    try {
      await itemsApi.saveBarcodes(item.id, clean);
      await onSaved();
      onClose();
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog title={`Bar Codes - ${item.itemCode ?? ''}`} onClose={onClose}>
      <div className="max-h-[260px] border border-[#b8b8b8] bg-[#e9e9e9] overflow-auto">
        <table className="border-collapse text-[11px] w-full table-fixed">
          <thead className="sticky top-0"><tr><Th w={26}>#</Th><Th>Bar Code</Th><Th w={170}>UoM</Th><Th w={26} /></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                <Td shaded>{i + 1}</Td>
                <td className="border border-[#d0d0d0] bg-white">
                  <input className="w-full px-1 outline-none focus:bg-[#fde88a]" value={r.barcode} onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, barcode: e.target.value } : x)))} />
                </td>
                <td className="border border-[#d0d0d0] bg-white">
                  <select className="w-full text-[11px] outline-none bg-transparent" value={r.uomId} onChange={(e) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, uomId: e.target.value } : x)))}>
                    <option value="" />
                    {choosableRefs(uoms, r.uomId)?.map((u) => <option key={u.id} value={u.id}>{refOptionText(u)}</option>)}
                  </select>
                </td>
                <td className="border border-[#d0d0d0] bg-white text-center">
                  <button type="button" className="text-[#a33]" title="Remove" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}>×</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div><SapBtn onClick={() => setRows((rs) => [...rs, { barcode: '', uomId: '' }])}>Add Bar Code</SapBtn></div>
      {err && <div className="text-[10.5px] text-[#b00020]">{err}</div>}
      <div className="flex gap-2">
        <SapBtn primary disabled={busy} onClick={() => void save()}>OK</SapBtn>
        <SapBtn onClick={onClose}>Cancel</SapBtn>
      </div>
    </Dialog>
  );
};

const VendorsDialog: React.FC<{
  item: Item;
  preferredLabel: string;
  onClose: () => void;
  onPick: (id: string, label: string) => void;
}> = ({ item, preferredLabel, onClose, onPick }) => {
  const { activeCompanyId } = useAuth();
  const q = useQuery({
    queryKey: ['inventory-bp-catalog', activeCompanyId, 'item', item.id],
    queryFn: () => itemManagementApi.catalog({ itemId: item.id }),
    enabled: !!activeCompanyId,
  });
  const vendors = useMemo(() => {
    const map = new Map<string, { id: string; label: string; catalogNo: string; preferred: boolean }>();
    if (item.preferredVendorId) {
      map.set(item.preferredVendorId, { id: item.preferredVendorId, label: preferredLabel || item.preferredVendorId, catalogNo: item.mfrCatalogNo ?? '', preferred: true });
    }
    for (const r of q.data ?? []) {
      if (!r.bp) continue;
      const prev = map.get(r.bpId);
      map.set(r.bpId, {
        id: r.bpId,
        label: `${r.bp.cardCode} - ${r.bp.cardName}`,
        catalogNo: prev?.catalogNo || r.catalogNo,
        preferred: !!prev?.preferred,
      });
    }
    return [...map.values()];
  }, [q.data, item, preferredLabel]);
  const [sel, setSel] = useState<number | null>(null);
  return (
    <Dialog title={`Vendors - ${item.itemCode ?? ''}`} onClose={onClose}>
      <div className="h-[220px] border border-[#b8b8b8] bg-[#e9e9e9] overflow-auto">
        <table className="border-collapse text-[11px] w-full table-fixed">
          <thead className="sticky top-0"><tr><Th w={26}>#</Th><Th>Vendor</Th><Th w={130}>Catalog No.</Th><Th w={70}>Preferred</Th></tr></thead>
          <tbody>
            {q.isLoading && <tr><td colSpan={4} className="px-1 text-[#777]">Loading…</td></tr>}
            {q.error && <tr><td colSpan={4} className="px-1 text-[#b00020]">{errMsg(q.error)}</td></tr>}
            {!q.isLoading && vendors.length === 0 && <tr><td colSpan={4} className="px-1 text-[#777]">No vendors are linked to this item yet.</td></tr>}
            {vendors.map((v, i) => (
              <tr key={v.id} onClick={() => setSel(i)} className={cn('cursor-default', sel === i && 'outline outline-1 outline-[#e0a800]')}>
                <Td shaded className={sel === i ? 'bg-[#fde88a]' : undefined}>{i + 1}</Td>
                <Td>{v.label}</Td>
                <Td>{v.catalogNo}</Td>
                <Td className="text-center">{v.preferred ? 'Yes' : ''}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-2">
        <SapBtn primary disabled={sel === null} onClick={() => { const v = sel !== null ? vendors[sel] : undefined; if (v) onPick(v.id, v.label); }}>
          Set as Preferred
        </SapBtn>
        <SapBtn onClick={onClose}>Close</SapBtn>
      </div>
    </Dialog>
  );
};
