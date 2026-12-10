import React, { useState } from 'react';
import { YInput, WInput, GInput, YSelect, Row, Check, SapBtn, SapTabs, shortDate } from '../ui';
import { openInventoryWindow } from '../inventoryStore';
import { usePropertySelection, propertySummary, type PropertyKind } from './PropertiesDialog';
import { cn } from '../../ui/ClassicERPUI';

/*
 * The selection-criteria windows of INVENTORY GUIDELINES.pptx: Document
 * Printing (slide 6), Serial Numbers / Batch Management and their Details
 * windows (slides 7–8) and Inventory Valuation Method (slide 10). There are no
 * inventory documents, serials or batches on the server yet, so a search
 * reports that nothing matched rather than inventing results.
 */

const NOTHING = 'No matching records found';

/** Grey round "choose from list" marker inside SAP lookup fields. */
export const LookupInput: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({ className, ...p }) => (
  <div className={cn('relative', className)}>
    <YInput {...p} className="w-full pr-4" />
    <span className="absolute right-1 top-1/2 -translate-y-1/2 w-[11px] h-[11px] rounded-full border border-[#9aa] bg-[#eef] text-[7px] leading-[9px] text-center text-[#567] pointer-events-none">≡</span>
  </div>
);

export const Note: React.FC<{ text: string }> = ({ text }) =>
  text ? <span className="text-[10.5px] text-[#7a4b00] ml-2 self-center">{text}</span> : null;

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

const DOCUMENT_TYPES = [
  'Outgoing Payments', 'Goods Receipt', 'Goods Issue', 'Inventory Transfer Request', 'Inventory Transfer',
  'Inventory Counting', 'Inventory Posting', 'Inventory Opening Balance', 'Inventory Revaluation', 'Pick List',
];
const GROUPS = ['All'];

export const DocumentPrintingScreen: React.FC<{ close: () => void }> = ({ close }) => {
  const now = new Date();
  const [f, setF] = useState({
    docType: 'Outgoing Payments',
    from: shortDate(new Date(now.getFullYear(), now.getMonth(), 1)),
    to: shortDate(now),
    series: 'All', accFrom: '', accTo: '', bpFrom: '', bpTo: '', custGroup: 'All', vendGroup: 'All',
    onlyPrint: false, onlyMail: false, printerDefaults: false, numFrom: '', numTo: '', copies: '1',
  });
  const [note, setNote] = useState('');
  const t = (k: keyof typeof f) => ({
    value: String(f[k]),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((s) => ({ ...s, [k]: e.target.value })),
  });

  return (
    <div className="flex flex-col h-full bg-[#f7f7f7] px-5 py-3 overflow-auto">
      <Row label="Document Type" labelWidth={258}>
        <YSelect className="w-[232px]" {...t('docType')}>{DOCUMENT_TYPES.map((d) => <option key={d}>{d}</option>)}</YSelect>
      </Row>
      <Row label="Posting Date From" labelWidth={258}>
        <WInput className="w-[92px]" {...t('from')} />
        <span className="text-[11px] w-[40px] text-center">To</span>
        <WInput className="w-[92px]" {...t('to')} />
      </Row>
      <Row label="Series" labelWidth={258}>
        <YSelect white className="w-[232px]" {...t('series')}><option>All</option></YSelect>
      </Row>

      <div className="h-[118px] shrink-0" />

      <Row label="Account From" labelWidth={200}>
        <WInput className="w-[114px]" {...t('accFrom')} />
        <span className="text-[11px] w-[46px] pl-4">To</span>
        <WInput className="w-[112px]" {...t('accTo')} />
      </Row>
      <Row label="BP Code From" labelWidth={200}>
        <WInput className="w-[114px]" {...t('bpFrom')} />
        <span className="text-[11px] w-[46px] pl-4">To</span>
        <WInput className="w-[112px]" {...t('bpTo')} />
      </Row>
      <Row label="Customer Group" labelWidth={258}>
        <YSelect white className="w-[232px]" {...t('custGroup')}>{GROUPS.map((g) => <option key={g}>{g}</option>)}</YSelect>
      </Row>
      <Row label="Vendor Group" labelWidth={258}>
        <YSelect white className="w-[232px]" {...t('vendGroup')}>{GROUPS.map((g) => <option key={g}>{g}</option>)}</YSelect>
      </Row>
      <div className="mt-0.5"><PropertiesPicker kind="bp" btnWidth={148} fieldWidth={232} /></div>

      <div className="flex flex-col gap-1.5 mt-3">
        <Check label="Only Documents Still to Be Printed" checked={f.onlyPrint} onChange={(v) => setF((s) => ({ ...s, onlyPrint: v }))} />
        <Check label={<span>Onl<u>y</u> Documents Still to Be E-Mailed</span>} checked={f.onlyMail} onChange={(v) => setF((s) => ({ ...s, onlyMail: v }))} />
      </div>
      <Check
        className="mt-5"
        label={<span>O<u>b</u>tain printer settings from default printing layout</span>}
        checked={f.printerDefaults}
        onChange={(v) => setF((s) => ({ ...s, printerDefaults: v }))}
      />

      <div className="flex-1 min-h-[100px]" />

      <Row label="Internal Number From" labelWidth={200}>
        <WInput className="w-[114px]" {...t('numFrom')} />
        <span className="text-[11px] w-[46px] pl-4">To</span>
        <WInput className="w-[112px]" {...t('numTo')} />
      </Row>
      <div className="h-6 shrink-0" />
      <Row label="No. of Copies" labelWidth={200}>
        <WInput className="w-[114px]" {...t('copies')} />
      </Row>

      <div className="flex gap-2 mt-3 shrink-0">
        <SapBtn primary onClick={() => setNote(`No ${f.docType} documents match the selection criteria`)}>OK</SapBtn>
        <SapBtn onClick={close}>Cancel</SapBtn>
        <Note text={note} />
      </div>
    </div>
  );
};

// ─── Serial Numbers / Batch Management – Selection Criteria ───────────────────

const DOC_TABS = ['Purchasing - A/P', 'Sales - A/R', 'Inventory Posting'] as const;
type DocTab = (typeof DOC_TABS)[number];
const DOCS_BY_TAB: Record<DocTab, string[]> = {
  'Purchasing - A/P': ['Goods Receipt PO', 'Goods Return Request', 'Goods Return', 'A/P Invoices', 'A/P Credit Memos'],
  'Sales - A/R': ['Delivery', 'Return Request', 'Return', 'A/R Invoices', 'A/R Credit Memos'],
  'Inventory Posting': ['Goods Receipt', 'Goods Issue', 'Inventory Transfer', 'Inventory Posting'],
};

export const SerialBatchManagementScreen: React.FC<{ kind: 'serial' | 'batch'; close: () => void }> = ({ kind, close }) => {
  const noun = kind === 'serial' ? 'serial numbers' : 'batches';
  const OPS: Record<string, string> = {
    Update: `Update existing ${noun}`,
    Complete: `Complete missing ${noun}`,
    Delete: `Delete ${noun}`,
  };
  const [op, setOp] = useState('Update');
  const [itemFrom, setItemFrom] = useState('');
  const [itemTo, setItemTo] = useState('');
  const [group, setGroup] = useState('All');
  const [tab, setTab] = useState<DocTab>('Purchasing - A/P');
  const [docs, setDocs] = useState<Record<string, boolean>>({});
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [note, setNote] = useState('');

  const reset = () => { setOp('Update'); setItemFrom(''); setItemTo(''); setGroup('All'); setDocs({}); setDateFrom(''); setDateTo(''); setNote(''); };

  return (
    <div className="flex flex-col h-full bg-[#f7f7f7] px-3 py-2">
      <Row label="Operation" labelWidth={140}>
        <YSelect white className="w-[138px]" value={op} onChange={(e) => setOp(e.target.value)}>
          {Object.keys(OPS).map((o) => <option key={o}>{o}</option>)}
        </YSelect>
        <span className="text-[11px] ml-1">{OPS[op]}</span>
      </Row>
      <Row label="Item No. From" labelWidth={140}>
        <LookupInput className="w-[138px]" value={itemFrom} onChange={(e) => setItemFrom(e.target.value)} />
        <span className="text-[11px] w-[110px] pl-12">To</span>
        <WInput className="w-[136px]" value={itemTo} onChange={(e) => setItemTo(e.target.value)} />
      </Row>
      <Row label="Group" labelWidth={140}>
        <YSelect white className="w-[386px]" value={group} onChange={(e) => setGroup(e.target.value)}><option>All</option></YSelect>
      </Row>
      <PropertiesPicker kind="item" btnWidth={130} fieldWidth={386} />

      <div className="mt-4 mx-2">
        <SapTabs tabs={DOC_TABS} active={tab} onChange={setTab} />
        <div className="border border-t-0 border-[#a8a8a8] bg-[#f7f7f7] h-[132px] px-3 py-2 flex flex-col gap-1">
          {DOCS_BY_TAB[tab].map((d) => (
            <Check key={d} label={d} checked={!!docs[d]} onChange={(v) => setDocs((s) => ({ ...s, [d]: v }))} />
          ))}
        </div>
      </div>

      <Row label="Date From" labelWidth={140} className="mt-1">
        <WInput className="w-[138px]" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
        <span className="text-[11px] w-[110px] pl-12">To</span>
        <WInput className="w-[136px]" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
      </Row>

      <div className="flex-1" />
      <div className="flex items-center gap-2 mt-3">
        <SapBtn primary onClick={() => setNote(NOTHING)}>OK</SapBtn>
        <SapBtn onClick={close}>Cancel</SapBtn>
        <Note text={note} />
        <div className="flex-1" />
        <SapBtn className="w-[176px]" onClick={reset}>De<u>f</u>ault Settings</SapBtn>
      </div>
    </div>
  );
};

// ─── Serial Number Details / Batch Details ────────────────────────────────────

const STATUSES = ['', 'Released', 'Not Accessible', 'Locked'];

/** The white two-column list under the yellow fields (dates, location, details). */
const DetailList: React.FC<{ rows: { label: string; grey?: boolean }[]; values: Record<string, string>; onChange: (k: string, v: string) => void }> = ({
  rows, values, onChange,
}) => (
  <div className="flex border border-[#c8c8c8] bg-white mr-2">
    <div className="flex-1">
      {rows.map((r) => (
        <div key={r.label} className="flex h-[20px] border-b border-[#e0e0e0] last:border-b-0">
          <div className="w-[176px] shrink-0 text-[11px] px-1 leading-[20px] bg-[#f7f7f7] border-r border-[#e0e0e0]">{r.label}</div>
          {r.grey ? (
            <div className="flex-1 bg-[#e4e4e4]" />
          ) : (
            <input className="flex-1 min-w-0 text-[11px] px-1 outline-none focus:bg-[#fde88a]" value={values[r.label] ?? ''} onChange={(e) => onChange(r.label, e.target.value)} />
          )}
        </div>
      ))}
    </div>
    <div className="w-[16px] bg-[#f0f0f0] border-l border-[#d0d0d0] flex flex-col justify-between items-center text-[8px] text-[#999] py-0.5">
      <span>▲</span><span>▼</span>
    </div>
  </div>
);

export const SerialNumberDetailsScreen: React.FC<{ close: () => void }> = ({ close }) => {
  const [v, setV] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const t = (k: string) => ({ value: v[k] ?? '', onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((s) => ({ ...s, [k]: e.target.value })) });

  return (
    <div className="flex flex-col h-full bg-[#f7f7f7] px-3 py-2">
      <Row label="Item Number" labelWidth={170}><YInput className="w-[260px]" {...t('item')} /></Row>
      <Row label="Item Description" labelWidth={170}><YInput className="w-[260px]" {...t('desc')} /></Row>
      <Row label="Warehouse" labelWidth={170}>
        <YInput className="w-[88px]" {...t('whse')} />
        <span className="text-[11px] w-[88px] pl-5">Status</span>
        <YSelect className="w-[84px]" {...t('status')}>{STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</YSelect>
      </Row>
      <div className="h-[52px] shrink-0" />
      <Row label="Mfr Serial No." labelWidth={170}><YInput className="w-[260px]" {...t('mfrSerial')} /></Row>
      <Row label="Serial Number" labelWidth={170}><YInput className="w-[260px]" {...t('serial')} /></Row>
      <Row label="Lot Number" labelWidth={170}><YInput className="w-[260px]" {...t('lot')} /></Row>
      <div className="mt-2">
        <DetailList
          rows={[
            { label: 'System No.', grey: true }, { label: 'Admission Date' }, { label: 'Manufacturing Date' },
            { label: 'Expiration Date' }, { label: 'Mfr Warranty Start' }, { label: 'Mfr Warranty End' },
            { label: 'Location' }, { label: 'Details' },
          ]}
          values={v}
          onChange={(k, val) => setV((s) => ({ ...s, [k]: val }))}
        />
      </div>
      <div className="flex-1" />
      <div className="flex gap-2 mt-3">
        <SapBtn primary onClick={() => setNote(NOTHING)}>Find</SapBtn>
        <SapBtn onClick={close}>Cancel</SapBtn>
        <Note text={note} />
      </div>
    </div>
  );
};

export const BatchDetailsScreen: React.FC<{ close: () => void }> = ({ close }) => {
  const [v, setV] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const t = (k: string) => ({ value: v[k] ?? '', onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((s) => ({ ...s, [k]: e.target.value })) });

  return (
    <div className="flex flex-col h-full bg-[#f7f7f7] px-3 py-2">
      <Row label="Item Number" labelWidth={160}><YInput className="w-[300px]" {...t('item')} /></Row>
      <Row label="Item Description" labelWidth={160}><YInput className="w-[300px]" {...t('desc')} /></Row>
      <Row label="Status" labelWidth={160}>
        <YSelect className="w-[116px]" {...t('status')}>{STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</YSelect>
      </Row>
      <div className="h-[56px] shrink-0" />
      <Row label="Batch" labelWidth={160}><YInput className="w-[266px]" autoFocus {...t('batch')} /></Row>
      <Row label="Batch Attribute 1" labelWidth={160}><YInput className="w-[266px]" {...t('attr1')} /></Row>
      <Row label="Batch Attribute 2" labelWidth={160}><YInput className="w-[266px]" {...t('attr2')} /></Row>
      <div className="mt-0.5 w-[446px]">
        <DetailList
          rows={[
            { label: 'Admission Date' }, { label: 'Manufacturing Date' }, { label: 'Expiration Date' },
            { label: 'Details' }, { label: 'System Number', grey: true },
          ]}
          values={v}
          onChange={(k, val) => setV((s) => ({ ...s, [k]: val }))}
        />
      </div>
      <div className="flex-1" />
      <div className="flex items-center gap-2 mt-3">
        <SapBtn primary onClick={() => setNote(NOTHING)}>Find</SapBtn>
        <SapBtn onClick={close}>Cancel</SapBtn>
        <Note text={note} />
        <div className="flex-1" />
        <SapBtn className="w-[124px]" onClick={() => setNote('Find a batch first to see its quantities')}><u>Q</u>uantities...</SapBtn>
      </div>
    </div>
  );
};

// ─── Inventory Valuation Method ───────────────────────────────────────────────

const VALUATION_METHODS = ['Moving Average', 'Standard', 'FIFO', 'Serial/Batch'];

export const InventoryValuationMethodScreen: React.FC<{ close: () => void }> = ({ close }) => {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [group, setGroup] = useState('All');
  const [method, setMethod] = useState('Moving Average');
  const [expanded, setExpanded] = useState(false);
  const [cells, setCells] = useState<string[]>(Array(15).fill(''));
  const [note, setNote] = useState('');

  return (
    <div className="flex flex-col h-full bg-[#f7f7f7] px-3 py-2">
      <Row label="Item No." labelWidth={192}>
        <span className="text-[11px] w-[54px]">From</span>
        <LookupInput className="w-[86px]" value={from} onChange={(e) => setFrom(e.target.value)} />
        <span className="text-[11px] w-[40px] pl-1">To</span>
        <WInput className="w-[86px]" value={to} onChange={(e) => setTo(e.target.value)} />
      </Row>
      <div className="h-2 shrink-0" />
      <Row label="Group" labelWidth={240}>
        <YSelect white className="w-[224px]" value={group} onChange={(e) => setGroup(e.target.value)}><option>All</option></YSelect>
      </Row>
      <div className="mt-1.5"><PropertiesPicker kind="item" label="Item Properties" btnWidth={140} fieldWidth={224} /></div>
      <Row label="Default Valuation Method" labelWidth={240} className="mt-1.5">
        <YSelect white className="w-[224px]" value={method} onChange={(e) => setMethod(e.target.value)}>
          {VALUATION_METHODS.map((m) => <option key={m}>{m}</option>)}
        </YSelect>
      </Row>
      <Check className="mt-0.5" label={<span>E<u>x</u>panded Selection Criteria</span>} checked={expanded} onChange={setExpanded} />
      <div className="grid grid-cols-[208px_122px_122px] gap-x-[6px] gap-y-[3px] mt-1.5">
        {cells.map((c, i) => (
          <input
            key={i}
            value={c}
            disabled={!expanded}
            onChange={(e) => setCells((s) => s.map((x, j) => (j === i ? e.target.value : x)))}
            className="h-[17px] text-[11px] px-1 rounded-[2px] border border-[#c8c8c8] outline-none bg-white disabled:bg-[#e4e4e4] focus:bg-[#fde88a]"
          />
        ))}
      </div>
      <div className="flex-1" />
      <div className="flex gap-2 mt-3">
        <SapBtn primary onClick={() => setNote(NOTHING)}>OK</SapBtn>
        <SapBtn onClick={close}>Cancel</SapBtn>
        <Note text={note} />
      </div>
    </div>
  );
};
