import React, { useRef, useState } from 'react';
import { create } from 'zustand';
import { ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight, Search, FilePlus2, List } from 'lucide-react';
import {
  YInput, GInput, YSelect, Row, Check, Radio, SapBtn, DotsBtn, SapTabs, SapGrid, SubHead, propertyNames,
} from '../ui';
import { ToolBtn } from '../../ui/ClassicWindow';
import { cn } from '../../ui/ClassicERPUI';

/*
 * Inventory → Item Master Data, as on slides 3–5 of INVENTORY GUIDELINES.pptx:
 * the header block, then the General, Purchasing Data, Sales Data, Inventory
 * Data, Planning Data, Production Data, Properties, Remarks and Attachments
 * tabs. The backend has no item master yet, so items added here are kept for
 * this session only.
 */

const TABS = [
  'General', 'Purchasing Data', 'Sales Data', 'Inventory Data', 'Planning Data',
  'Production Data', 'Properties', 'Remarks', 'Attachments',
] as const;
type Tab = (typeof TABS)[number];

type Mode = 'find' | 'add' | 'ok' | 'update';

interface Attachment { path: string; name: string; url?: string }
interface Warehouse { code: string; name: string; locked: boolean; inStock: string; committed: string; ordered: string }

interface ItemForm {
  // header
  series: string; itemNo: string; description: string; foreignName: string; itemType: string;
  itemGroup: string; uomGroup: string; barCode: string; priceList: string; currency: string; unitPrice: string;
  inventoryItem: boolean; salesItem: boolean; purchasingItem: boolean;
  // General
  withholdingTax: boolean; noDiscountGroups: boolean; manufacturer: string; additionalId: string;
  shippingType: string; manageBy: string; status: '' | 'active' | 'inactive' | 'advanced';
  linkedResource: string; standardItemId: string; commodityClass: string;
  // Purchasing Data
  preferredVendor: string; mfrCatalogNo: string; purchUom: string; itemsPerPurchUnit: string;
  purchPackUom: string; purchQtyPerPackage: string;
  pLength: string; pWidth: string; pHeight: string; pVolume: string; pVolumeUnit: string; pWeight: string;
  pFactor1: string; pFactor2: string; pFactor3: string; pFactor4: string;
  customsGroup: string; customsPct: string; purchTaxGroup: string; purchTaxPct: string;
  // Sales Data
  salesTaxGroup: string; salesTaxPct: string; salesUom: string; itemsPerSalesUnit: string;
  salesPackUom: string; salesQtyPerPackage: string;
  sLength: string; sWidth: string; sHeight: string; sVolume: string; sVolumeUnit: string; sWeight: string;
  sFactor1: string; sFactor2: string; sFactor3: string; sFactor4: string; qrCodeFrom: string;
  // Inventory Data
  glAccountsBy: string; uomName: string; invWeight: string; manageByWarehouse: boolean;
  invRequired: string; invMinimum: string; invMaximum: string; valuationMethod: string; itemCost: string;
  warehouses: Warehouse[];
  // Planning Data
  planningMethod: string; procurementMethod: string; orderInterval: string; orderMultiple: string;
  minOrderQty: string; checkingRule: string; leadTime: string; toleranceDays: string;
  // Production Data
  phantom: boolean; issueMethod: string; bomType: string; itemComponents: string; resourceComponents: string;
  routeStages: string; productionStdCost: string; includeInRollup: boolean;
  // Properties / Remarks / Attachments
  properties: number[]; remarks: string; attachments: Attachment[];
}

const blankWarehouses = (): Warehouse[] => [];

const emptyForm = (): ItemForm => ({
  series: 'Manual', itemNo: '', description: '', foreignName: '', itemType: '',
  itemGroup: '', uomGroup: '', barCode: '', priceList: 'Price List 01', currency: 'Primary Currency', unitPrice: '',
  inventoryItem: false, salesItem: false, purchasingItem: false,
  withholdingTax: false, noDiscountGroups: false, manufacturer: '', additionalId: '',
  shippingType: '', manageBy: 'None', status: '',
  linkedResource: '', standardItemId: '', commodityClass: '',
  preferredVendor: '', mfrCatalogNo: '', purchUom: '', itemsPerPurchUnit: '1',
  purchPackUom: '', purchQtyPerPackage: '1',
  pLength: '', pWidth: '', pHeight: '', pVolume: '', pVolumeUnit: 'cm', pWeight: '',
  pFactor1: '1', pFactor2: '1', pFactor3: '1', pFactor4: '1',
  customsGroup: '', customsPct: '', purchTaxGroup: '', purchTaxPct: '',
  salesTaxGroup: '', salesTaxPct: '', salesUom: '', itemsPerSalesUnit: '1',
  salesPackUom: '', salesQtyPerPackage: '1',
  sLength: '', sWidth: '', sHeight: '', sVolume: '', sVolumeUnit: 'cm', sWeight: '',
  sFactor1: '1', sFactor2: '1', sFactor3: '1', sFactor4: '1', qrCodeFrom: '',
  glAccountsBy: 'Item Group', uomName: '', invWeight: '', manageByWarehouse: true,
  invRequired: '', invMinimum: '', invMaximum: '', valuationMethod: '', itemCost: '',
  warehouses: blankWarehouses(),
  planningMethod: 'None', procurementMethod: 'Buy', orderInterval: '', orderMultiple: '',
  minOrderQty: '0.00', checkingRule: '', leadTime: '', toleranceDays: '',
  phantom: false, issueMethod: 'Backflush', bomType: '', itemComponents: '0', resourceComponents: '0',
  routeStages: '0', productionStdCost: 'PKR 0.00', includeInRollup: false,
  properties: [], remarks: '', attachments: [],
});

/** What a new item starts with in Add mode. */
const addDefaults = (): ItemForm => ({
  ...emptyForm(),
  itemType: 'Items', itemGroup: 'Items', uomGroup: 'Manual',
  inventoryItem: true, salesItem: true, purchasingItem: true,
  status: 'active', valuationMethod: 'Moving Average', itemCost: '0.00',
  warehouses: [{ code: '01', name: 'General Warehouse', locked: false, inStock: '0', committed: '0', ordered: '0' }],
});

// Items added in this window, kept for the session (no backend item master yet).
const useItems = create<{ items: ItemForm[]; save: (f: ItemForm) => void }>((set) => ({
  items: [],
  save: (f) =>
    set((s) => {
      const i = s.items.findIndex((x) => x.itemNo === f.itemNo);
      const items = [...s.items];
      if (i >= 0) items[i] = f; else items.push(f);
      return { items };
    }),
}));

const ITEM_GROUPS = ['Items', 'Raw Materials', 'Finished Goods', 'Spare Parts', 'Consumables', 'Services'];
const UOM_GROUPS = ['Manual', 'Each', 'Box', 'Kg', 'Litre', 'Metre'];
const MANUFACTURERS = ['- No Manufacturer -'];
const SHIPPING_TYPES = ['', 'By Air', 'By Road', 'By Sea', 'Courier', 'Pickup'];
const MANAGE_BY = ['None', 'Serial Numbers', 'Batches'];
const TAX_GROUPS = ['', 'GST 17%', 'GST 18%', 'Exempt', 'Zero Rated'];
const TAX_PCT: Record<string, string> = { 'GST 17%': '17.00', 'GST 18%': '18.00', Exempt: '0.00', 'Zero Rated': '0.00' };
const CUSTOMS_GROUPS = ['', 'Not Liable to Customs', 'General Customs'];
const GL_BY = ['Item Group', 'Warehouse', 'Item Level'];
const VALUATION = ['', 'Moving Average', 'Standard', 'FIFO', 'Serial/Batch'];
const PLANNING = ['None', 'MRP'];
const PROCUREMENT = ['Buy', 'Make'];
const ORDER_INTERVAL = ['', 'Daily', 'Weekly', 'Monthly', 'Quarterly'];
const ISSUE_METHOD = ['Backflush', 'Manual'];
const ITEM_PROPERTIES = propertyNames('Items Property');

export const ItemMasterDataScreen: React.FC<{ close: () => void }> = ({ close }) => {
  const [form, setForm] = useState<ItemForm>(emptyForm);
  const [mode, setMode] = useState<Mode>('find');
  const [tab, setTab] = useState<Tab>('General');
  const [note, setNote] = useState('');
  const [selAttachment, setSelAttachment] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { items, save } = useItems();

  const find = mode === 'find';
  const set = <K extends keyof ItemForm>(k: K, v: ItemForm[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (mode === 'ok') setMode('update');
  };
  const txt = (k: keyof ItemForm) => ({
    value: String(form[k] ?? ''),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => set(k, e.target.value as never),
  });

  const loadItem = (it: ItemForm) => { setForm(it); setMode('ok'); setNote(''); };
  const idx = items.findIndex((x) => x.itemNo === form.itemNo);

  const toFind = () => { setForm(emptyForm()); setMode('find'); setNote(''); };
  const toAdd = () => { setForm(addDefaults()); setMode('add'); setNote(''); };

  const onPrimary = () => {
    if (mode === 'find') {
      const no = form.itemNo.trim().toLowerCase();
      const desc = form.description.trim().toLowerCase();
      const hits = items.filter(
        (x) => (!no || x.itemNo.toLowerCase().includes(no)) && (!desc || x.description.toLowerCase().includes(desc)),
      );
      if (hits.length === 0) { setNote('No matching records found'); return; }
      loadItem(hits[0]);
      return;
    }
    if (mode === 'ok') { close(); return; }
    if (!form.itemNo.trim()) { setNote('Enter the Item No.'); return; }
    if (mode === 'add' && items.some((x) => x.itemNo === form.itemNo.trim())) {
      setNote(`Item No. ${form.itemNo} already exists`); return;
    }
    save({ ...form, itemNo: form.itemNo.trim() });
    if (mode === 'add') { setNote('Item added (kept for this session; not saved to the server).'); setForm(addDefaults()); }
    else { setNote('Item updated (kept for this session; not saved to the server).'); setMode('ok'); }
  };

  const primaryLabel = { find: 'Find', add: 'Add', ok: 'OK', update: 'Update' }[mode];

  const onBrowse = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    const added = files.map((f) => {
      const full = (f as File & { path?: string }).path ?? '';
      const dir = full ? full.slice(0, Math.max(full.lastIndexOf('\\'), full.lastIndexOf('/'))) : '';
      return { path: dir, name: f.name, url: URL.createObjectURL(f) };
    });
    set('attachments', [...form.attachments, ...added]);
    e.target.value = '';
  };

  const toolbar = (
    <>
      <ToolBtn onClick={toFind} title="Find mode"><Search className="w-3 h-3" /> Find</ToolBtn>
      <ToolBtn onClick={toAdd} title="Add mode"><FilePlus2 className="w-3 h-3" /> Add</ToolBtn>
      <span className="w-px h-4 bg-[#c8c8c8] mx-1" />
      <ToolBtn disabled={!items.length} onClick={() => loadItem(items[0])} title="First record"><ChevronsLeft className="w-3 h-3" /></ToolBtn>
      <ToolBtn disabled={!items.length} onClick={() => loadItem(items[Math.max(0, idx - 1)])} title="Previous record"><ChevronLeft className="w-3 h-3" /></ToolBtn>
      <ToolBtn disabled={!items.length} onClick={() => loadItem(items[Math.min(items.length - 1, idx + 1)])} title="Next record"><ChevronRight className="w-3 h-3" /></ToolBtn>
      <ToolBtn disabled={!items.length} onClick={() => loadItem(items[items.length - 1])} title="Last record"><ChevronsRight className="w-3 h-3" /></ToolBtn>
      <span className="ml-2 text-[10px] text-gray-500 flex items-center gap-1"><List className="w-3 h-3" />{items.length} item(s) this session</span>
    </>
  );

  const dims = (p: 'p' | 's') => (
    <div className="flex flex-col gap-0.5">
      <Row label="Length" labelWidth={110}><GInput className="w-[112px]" value={form[`${p}Length`]} /></Row>
      <Row label="Width" labelWidth={110}><GInput className="w-[112px]" value={form[`${p}Width`]} /></Row>
      <Row label="Height" labelWidth={110}><GInput className="w-[112px]" value={form[`${p}Height`]} /></Row>
      <Row label="Volume" labelWidth={110}>
        <GInput className="w-[112px]" value={form[`${p}Volume`]} />
        <GInput className="w-[50px] ml-1" value={form[`${p}VolumeUnit`]} />
      </Row>
      <Row label="Weight" labelWidth={110}><GInput className="w-[112px]" value={form[`${p}Weight`]} /></Row>
    </div>
  );

  const factors = (p: 'p' | 's') => (
    <div className="flex flex-col gap-0.5">
      {[1, 2, 3, 4].map((n) => {
        const k = `${p}Factor${n}` as keyof ItemForm;
        return (
          <Row key={n} label={`Factor ${n}`} labelWidth={110}>
            <YInput className="w-[112px] text-right" {...txt(k)} />
          </Row>
        );
      })}
    </div>
  );

  const taxGroup = (k: 'purchTaxGroup' | 'salesTaxGroup', pk: 'purchTaxPct' | 'salesTaxPct', w = 170) => (
    <Row label="Tax Group" labelWidth={w}>
      <YSelect
        className="w-[118px]"
        value={form[k]}
        onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value, [pk]: TAX_PCT[e.target.value] ?? '' }))}
      >
        {TAX_GROUPS.map((t) => <option key={t} value={t}>{t}</option>)}
      </YSelect>
      <GInput className="w-[50px] ml-1 text-right" value={form[pk]} />
      <span className="text-[11px] ml-1">%</span>
    </Row>
  );

  const body = tab;

  return (
    <div className="flex flex-col h-full bg-[#f7f7f7]">
      <div className="flex items-center gap-1 px-2 py-1 bg-[#f0f0f0] border-b border-[#d4d0c8] shrink-0 flex-wrap">{toolbar}</div>

      <div className="flex-1 min-h-0 overflow-auto p-2 flex flex-col">
        {/* ── Header ── */}
        <div className="flex justify-between shrink-0">
          <div className="flex flex-col gap-0">
            <Row label="Item No." labelWidth={110}>
              <YSelect className="w-[66px]" {...txt('series')}>
                <option>Manual</option>
                <option>Primary</option>
              </YSelect>
              <YInput className="w-[180px]" autoFocus {...txt('itemNo')} />
            </Row>
            <Row label="Description" labelWidth={180}><YInput className="w-[380px]" {...txt('description')} /></Row>
            <Row label="Foreign Name" labelWidth={180}><YInput className="w-[380px]" {...txt('foreignName')} /></Row>
            <Row label="Item Type" labelWidth={180}>
              {find ? <GInput className="w-[180px]" value="" /> : (
                <YSelect className="w-[180px]" {...txt('itemType')}>
                  <option>Items</option><option>Labor</option><option>Travel</option><option>Fixed Assets</option>
                </YSelect>
              )}
            </Row>
            <Row label="Item Group" labelWidth={180}>
              <YSelect className="w-[180px]" {...txt('itemGroup')}>
                <option value="" />
                {ITEM_GROUPS.map((g) => <option key={g}>{g}</option>)}
              </YSelect>
            </Row>
            <div className="flex items-center">
              <Row label="UoM Group" labelWidth={180}>
                <YSelect className="w-[180px]" {...txt('uomGroup')}>
                  <option value="" />
                  {UOM_GROUPS.map((g) => <option key={g}>{g}</option>)}
                </YSelect>
                <span className="w-[13px] h-[13px] rounded-full border border-[#8aa] text-[8px] leading-[11px] text-center text-[#567] ml-0.5" title="UoM Group details">≡</span>
              </Row>
              <Row label="Bar Code" labelWidth={100} className="ml-4">
                <YInput className="w-[92px]" {...txt('barCode')} />
                <DotsBtn className="ml-[74px]" title="Bar codes" />
              </Row>
            </div>
            <div className="flex items-center">
              <Row label="Price List" labelWidth={180}>
                <GInput className="w-[180px]" value={form.priceList} />
              </Row>
              <Row label="Unit Price" labelWidth={100} className="ml-[18px]">
                <GInput className="w-[92px]" value={form.currency} />
                <GInput className="w-[92px]" {...txt('unitPrice')} readOnly={false} />
                <DotsBtn className="ml-[74px]" title="Prices" />
              </Row>
            </div>
          </div>
          <div className="flex flex-col gap-1 pr-4 pt-1 w-[190px]">
            <Check label="Inventory Item" checked={form.inventoryItem} disabled={find} onChange={(v) => set('inventoryItem', v)} />
            <Check label="Sales Item" checked={form.salesItem} disabled={find} onChange={(v) => set('salesItem', v)} />
            <Check label="Purchasing Item" checked={form.purchasingItem} disabled={find} onChange={(v) => set('purchasingItem', v)} />
          </div>
        </div>

        {/* ── Tabs ── */}
        <div className="mt-4 flex-1 min-h-[420px] flex flex-col">
          <SapTabs tabs={TABS} active={tab} onChange={setTab} stretch />
          <div className="flex-1 bg-[#f7f7f7] border border-t-0 border-[#a8a8a8] p-3 flex flex-col">
            {body === 'General' && (
              <div className="flex-1 flex flex-col">
                <Check label="Withholding Tax Liable" checked={form.withholdingTax} disabled={find} onChange={(v) => set('withholdingTax', v)} className="ml-5" />
                <div className="h-8" />
                <Check label="Do Not Apply Discount Groups" checked={form.noDiscountGroups} onChange={(v) => set('noDiscountGroups', v)} />
                <div className="flex flex-col mt-0.5">
                  <Row label="Manufacturer" labelWidth={155}>
                    <YSelect className="w-[192px]" {...txt('manufacturer')}>
                      <option value="" />
                      {MANUFACTURERS.map((m) => <option key={m}>{m}</option>)}
                    </YSelect>
                  </Row>
                  <Row label="Additional Identifier" labelWidth={155}><YInput className="w-[192px]" {...txt('additionalId')} /></Row>
                  <Row label="Shipping Type" labelWidth={155}>
                    <YSelect className="w-[192px]" {...txt('shippingType')}>
                      {SHIPPING_TYPES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </YSelect>
                  </Row>
                  <div className="text-[11px] underline mt-0.5 leading-[19px]">Serial and Batch Numbers</div>
                  <Row label="Manage Item by" labelWidth={155}>
                    <YSelect className="w-[192px]" {...txt('manageBy')}>
                      {MANAGE_BY.map((m) => <option key={m}>{m}</option>)}
                    </YSelect>
                  </Row>
                </div>
                <div className="flex-1 min-h-[60px]" />
                <div className="flex justify-between items-end">
                  <div className="flex flex-col gap-1">
                    <Radio name="imd-status" label="Active" checked={form.status === 'active'} onChange={() => set('status', 'active')} />
                    <Radio name="imd-status" label="Inactive" checked={form.status === 'inactive'} onChange={() => set('status', 'inactive')} />
                    <Radio name="imd-status" label="Advanced" checked={form.status === 'advanced'} onChange={() => set('status', 'advanced')} />
                  </div>
                  <div className="flex flex-col gap-0.5 mr-8">
                    <Row label="Linked to Resource" labelWidth={200}><YInput className="w-[200px]" {...txt('linkedResource')} /></Row>
                    <div className="h-4" />
                    <Row label="Standard Item Identification" labelWidth={200}><GInput className="w-[200px]" value={form.standardItemId} /></Row>
                    <Row label="Commodity Classification" labelWidth={200}><GInput className="w-[200px]" value={form.commodityClass} /></Row>
                  </div>
                </div>
              </div>
            )}

            {body === 'Purchasing Data' && (
              <div className="flex flex-col flex-1">
                <div className="flex gap-16">
                  <div className="flex flex-col w-[380px]">
                    <div className="h-3" />
                    <Row label="Preferred Vendor" labelWidth={255}><YInput className="w-[118px]" {...txt('preferredVendor')} /></Row>
                    <div className="h-4" />
                    <Row label="Mfr Catalog No." labelWidth={255}><YInput className="w-[118px]" {...txt('mfrCatalogNo')} /></Row>
                    <div className="h-5" />
                    <Row label="Purchasing UoM Name" labelWidth={255}><YInput className="w-[118px]" {...txt('purchUom')} /></Row>
                    <Row label="Items per Purchasing Unit" labelWidth={255}><YInput className="w-[118px]" {...txt('itemsPerPurchUnit')} /></Row>
                    <div className="h-4" />
                    <Row label="Packaging UoM Name" labelWidth={255}><YInput className="w-[118px]" {...txt('purchPackUom')} /></Row>
                    <Row label="Quantity per Package" labelWidth={255}><YInput className="w-[118px]" {...txt('purchQtyPerPackage')} /></Row>
                  </div>
                  <div className="flex flex-col">
                    <div className="flex justify-end mb-8"><DotsBtn title="Preferred vendors" className="bg-gradient-to-b from-[#fff4bf] to-[#f6cd4f] border-[#c9a227]" /></div>
                    {dims('p')}
                    <div className="h-8" />
                    {factors('p')}
                  </div>
                </div>
                <div className="flex-1 min-h-[30px]" />
                <div className="flex flex-col w-[460px]">
                  <Row label="Customs Group" labelWidth={255}>
                    <YSelect className="w-[118px]" {...txt('customsGroup')}>
                      {CUSTOMS_GROUPS.map((c) => <option key={c} value={c}>{c}</option>)}
                    </YSelect>
                    <GInput className="w-[50px] ml-1 text-right" value={form.customsPct} />
                    <span className="text-[11px] ml-1">%</span>
                  </Row>
                  {taxGroup('purchTaxGroup', 'purchTaxPct', 255)}
                </div>
              </div>
            )}

            {body === 'Sales Data' && (
              <div className="flex gap-16">
                <div className="flex flex-col w-[340px]">
                  <div className="h-3" />
                  {taxGroup('salesTaxGroup', 'salesTaxPct', 210)}
                  <div className="h-14" />
                  <Row label="Sales UoM Name" labelWidth={210}><YInput className="w-[124px]" {...txt('salesUom')} /></Row>
                  <Row label="Items per Sales Unit" labelWidth={210}><YInput className="w-[124px]" {...txt('itemsPerSalesUnit')} /></Row>
                  <div className="h-4" />
                  <Row label="Packaging UoM Name" labelWidth={210}><YInput className="w-[124px]" {...txt('salesPackUom')} /></Row>
                  <Row label="Quantity per Package" labelWidth={210}><YInput className="w-[124px]" {...txt('salesQtyPerPackage')} /></Row>
                </div>
                <div className="flex flex-col">
                  <div className="h-14" />
                  {dims('s')}
                  <div className="h-8" />
                  {factors('s')}
                  <div className="h-6" />
                  <Row label="Create QR Code From" labelWidth={186} className="items-start -ml-[76px]">
                    <textarea className="w-[162px] h-[34px] text-[11px] bg-[#fbf3b5] border border-[#dcd49a] outline-none focus:bg-[#fde88a] resize-none px-1" {...txt('qrCodeFrom')} />
                  </Row>
                </div>
              </div>
            )}

            {body === 'Inventory Data' && (
              <div className="flex flex-col flex-1">
                <div className="flex gap-12">
                  <div className="flex flex-col w-[350px]">
                    <Row label="Set G/L Accounts By" labelWidth={200}>
                      <YSelect className="w-[150px]" {...txt('glAccountsBy')}>
                        {GL_BY.map((g) => <option key={g}>{g}</option>)}
                      </YSelect>
                    </Row>
                    <div className="h-3" />
                    <Row label="UoM Name" labelWidth={200}><YInput className="w-[150px]" {...txt('uomName')} /></Row>
                    <Row label="Weight" labelWidth={200}><GInput className="w-[150px]" value={form.invWeight} /></Row>
                    <div className="h-12" />
                    <Row label="Valuation Method" labelWidth={200}>
                      <YSelect className="w-[150px]" {...txt('valuationMethod')}>
                        {VALUATION.map((v) => <option key={v} value={v}>{v}</option>)}
                      </YSelect>
                    </Row>
                    <Row label="Item Cost" labelWidth={200}><YInput className="w-[150px] text-right" {...txt('itemCost')} /></Row>
                  </div>
                  <div className="flex flex-col">
                    <Check label="Manage Inventory by Warehouse" checked={form.manageByWarehouse} onChange={(v) => set('manageByWarehouse', v)} />
                    <SubHead className="mt-0.5">Inventory Level</SubHead>
                    <Row label="Required (Purchasing UoM)" labelWidth={185}><GInput className="w-[145px]" value={form.invRequired} /></Row>
                    <Row label="Minimum" labelWidth={185}><GInput className="w-[145px]" value={form.invMinimum} /></Row>
                    <Row label="Maximum" labelWidth={185}><GInput className="w-[145px]" value={form.invMaximum} /></Row>
                  </div>
                </div>
                <div className="mt-4 flex flex-col w-[730px] max-w-full">
                  <SapGrid
                    className="h-[178px]"
                    cols={[
                      { key: 'code', label: 'Whse Code', width: 76 },
                      { key: 'name', label: 'Whse Name', width: 146 },
                      { key: 'locked', label: 'Locked', width: 54, checkbox: true },
                      { key: 'inStock', label: 'In Stock', width: 146, shaded: true, align: 'right' },
                      { key: 'committed', label: 'Committed', width: 166, shaded: true, align: 'right' },
                      { key: 'ordered', label: 'Ordered', width: 120, shaded: true, align: 'right' },
                    ]}
                    rows={form.warehouses as unknown as Record<string, string | boolean>[]}
                    minRows={6}
                    onCell={(r, k, v) => {
                      const ws = form.warehouses.map((w, i) => (i === r ? { ...w, [k]: v } : w));
                      set('warehouses', ws);
                    }}
                  />
                  <div className="flex justify-end mt-2">
                    <SapBtn
                      className="w-[176px]"
                      onClick={() => setNote(form.warehouses.length ? `Default warehouse set to ${form.warehouses[0].code}` : 'Add a warehouse row first')}
                    >
                      Set Default Whse
                    </SapBtn>
                  </div>
                </div>
              </div>
            )}

            {body === 'Planning Data' && (
              <div className="flex flex-col w-[600px] max-w-full">
                <div className="h-2" />
                <Row label="Planning Method" labelWidth={205}>
                  <YSelect className="w-[362px]" {...txt('planningMethod')}>{PLANNING.map((p) => <option key={p}>{p}</option>)}</YSelect>
                </Row>
                <Row label="Procurement Method" labelWidth={205}>
                  <YSelect className="w-[362px]" {...txt('procurementMethod')}>{PROCUREMENT.map((p) => <option key={p}>{p}</option>)}</YSelect>
                </Row>
                <div className="h-4" />
                <Row label="Order Interval" labelWidth={205}>
                  <YSelect className="w-[362px]" {...txt('orderInterval')}>{ORDER_INTERVAL.map((p) => <option key={p} value={p}>{p}</option>)}</YSelect>
                </Row>
                <Row label="Order Multiple" labelWidth={205}><YInput className="w-[362px]" {...txt('orderMultiple')} /></Row>
                <Row label="Minimum Order Qty" labelWidth={205}><YInput className="w-[362px]" {...txt('minOrderQty')} /></Row>
                <Row label="Checking Rule" labelWidth={205}><YInput className="w-[362px]" {...txt('checkingRule')} /></Row>
                <div className="h-3" />
                <Row label="Lead Time" labelWidth={205}><YInput className="w-[362px]" {...txt('leadTime')} /><span className="text-[11px] ml-1">Days</span></Row>
                <Row label="Tolerance Days" labelWidth={205}><YInput className="w-[362px]" {...txt('toleranceDays')} /><span className="text-[11px] ml-1">Days</span></Row>
              </div>
            )}

            {body === 'Production Data' && (
              <div className="flex flex-col w-[380px]">
                <div className="h-2" />
                <Check label="Phantom Item" checked={form.phantom} onChange={(v) => set('phantom', v)} />
                <Row label="Issue Method" labelWidth={215}>
                  <YSelect className="w-[162px]" {...txt('issueMethod')}>{ISSUE_METHOD.map((m) => <option key={m}>{m}</option>)}</YSelect>
                </Row>
                <div className="h-20" />
                <Row label="BOM Type" labelWidth={215}><GInput className="w-[162px]" value={form.bomType} /></Row>
                <Row label="No. of Item Components" labelWidth={215}><GInput className="w-[162px] text-right" value={form.itemComponents} /></Row>
                <Row label="No. of Resource Components" labelWidth={215}><GInput className="w-[162px] text-right" value={form.resourceComponents} /></Row>
                <div className="h-3" />
                <Row label="No. of Route Stages" labelWidth={215}><GInput className="w-[162px] text-right" value={form.routeStages} /></Row>
                <Row label="Production Std Cost" labelWidth={215}><GInput className="w-[162px] text-right" value={form.productionStdCost} /></Row>
                <Check label="Include in Production Std Cost Rollup" checked={form.includeInRollup} disabled className="ml-5" />
              </div>
            )}

            {body === 'Properties' && (
              <div className="flex gap-7">
                <div className="w-[470px] h-[290px] border border-[#b8b8b8] bg-[#e9e9e9] overflow-auto">
                  <table className="border-collapse text-[11px] w-full table-fixed">
                    <colgroup><col style={{ width: 26 }} /><col /></colgroup>
                    <thead className="sticky top-0">
                      <tr className="bg-gradient-to-b from-[#f3f3f3] to-[#dedede]">
                        <th className="border border-[#c4c4c4] font-normal text-left px-1 h-[22px]">#</th>
                        <th className="border border-[#c4c4c4] font-normal text-left px-1">Property Name</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ITEM_PROPERTIES.map((p, i) => {
                        const on = form.properties.includes(i);
                        return (
                          <tr
                            key={p}
                            onClick={() => set('properties', on ? form.properties.filter((x) => x !== i) : [...form.properties, i])}
                            className={cn('h-[20px] cursor-default', on ? 'bg-[#fde88a]' : 'bg-[#e4e4e4]')}
                          >
                            <td className="border border-[#d0d0d0] px-1">{i + 1}</td>
                            <td className="border border-[#d0d0d0] px-1">{p}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-col gap-1.5">
                  <SapBtn className="w-[162px]" onClick={() => set('properties', ITEM_PROPERTIES.map((_, i) => i))}>Select All</SapBtn>
                  <SapBtn className="w-[162px]" onClick={() => set('properties', [])}>Clear Selection</SapBtn>
                </div>
              </div>
            )}

            {body === 'Remarks' && (
              <div className="flex-1 flex justify-end">
                <textarea
                  className="w-1/2 min-h-[280px] h-full text-[11px] bg-[#fdee9e] border border-[#c8c8c8] outline-none p-1 resize-none"
                  {...txt('remarks')}
                />
              </div>
            )}

            {body === 'Attachments' && (
              <div className="flex gap-10 pl-8">
                <SapGrid
                  className="w-[565px] h-[318px]"
                  cols={[
                    { key: 'path', label: 'Target Path', width: 360, shaded: true },
                    { key: 'name', label: 'File Name', shaded: true },
                  ]}
                  rows={form.attachments.map((a) => ({ path: a.path, name: a.name }))}
                  minRows={14}
                  selected={selAttachment}
                  onSelect={setSelAttachment}
                />
                <div className="flex flex-col pt-10">
                  <input ref={fileRef} type="file" multiple className="hidden" onChange={onBrowse} />
                  <SapBtn className="w-[88px]" disabled={find} onClick={() => fileRef.current?.click()}>Browse</SapBtn>
                  <SapBtn
                    className="w-[88px] mt-4"
                    disabled={selAttachment === null || !form.attachments[selAttachment]}
                    onClick={() => { const a = selAttachment !== null ? form.attachments[selAttachment] : undefined; if (a?.url) window.open(a.url, '_blank'); }}
                  >
                    Display
                  </SapBtn>
                  <div className="h-[110px]" />
                  <SapBtn
                    className="w-[88px]"
                    disabled={selAttachment === null || !form.attachments[selAttachment]}
                    onClick={() => { set('attachments', form.attachments.filter((_, i) => i !== selAttachment)); setSelAttachment(null); }}
                  >
                    Delete
                  </SapBtn>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── Footer ── */}
        <div className="flex items-center gap-2 mt-3 shrink-0">
          <SapBtn primary onClick={onPrimary}>{primaryLabel}</SapBtn>
          <SapBtn onClick={close}>Cancel</SapBtn>
          {note && <span className="text-[10.5px] text-[#7a4b00] ml-2">{note}</span>}
        </div>
      </div>
    </div>
  );
};
