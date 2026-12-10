import React, { useState } from 'react';
import { SquareArrowOutUpRight } from 'lucide-react';
import { WInput, GInput, YSelect, Row, Check, Radio, SapBtn, SapTabs, SapGrid, SubHead, type GridCol } from '../ui';
import { LookupInput, Note, PropertiesPicker } from './SelectionScreens';

/*
 * Slide 9 of INVENTORY GUIDELINES.pptx: Alternative Items, Business Partner
 * Catalog Numbers and Global Update to BP Catalog Numbers. Rows typed here are
 * kept while the window is open; there is no backend for them yet.
 */

type GridRow = Record<string, string | boolean>;

/** Keeps one blank row at the end so typing in it starts a new row, as in SAP. */
const withTrailingBlank = (rows: GridRow[], keys: string[]): GridRow[] => {
  const last = rows[rows.length - 1];
  const lastBlank = last && keys.every((k) => !last[k]);
  return lastBlank ? rows : [...rows, Object.fromEntries(keys.map((k) => [k, '']))];
};

const ExpandIcon = () => <SquareArrowOutUpRight className="w-3.5 h-3.5 text-[#3a7bd5]" />;

// ─── Alternative Items ────────────────────────────────────────────────────────

export const AlternativeItemsScreen: React.FC<{ close: () => void }> = ({ close }) => {
  const keys = ['item', 'desc', 'remarks'];
  const [itemNo, setItemNo] = useState('');
  const [find, setFind] = useState('');
  const [rows, setRows] = useState<GridRow[]>([{ item: '', desc: '', remarks: '' }]);
  const [note, setNote] = useState('');

  const cols: GridCol[] = [
    { key: 'item', label: 'Item No.', width: 106 },
    { key: 'desc', label: 'Item Description', width: 106, shaded: true },
    { key: 'remarks', label: 'Remarks' },
  ];
  const shown = find ? rows.filter((r) => String(r.item).toLowerCase().includes(find.toLowerCase())) : rows;

  return (
    <div className="flex flex-col h-full bg-[#f7f7f7] px-3 py-2">
      <div className="flex items-center gap-2">
        <Row label="Item No." labelWidth={122}><LookupInput className="w-[88px]" value={itemNo} onChange={(e) => setItemNo(e.target.value)} autoFocus /></Row>
        <Row label="Item Description" labelWidth={136} className="ml-2"><GInput className="w-[116px]" /></Row>
      </div>
      <Row label="Find" labelWidth={122} className="mt-2"><WInput className="w-[92px]" value={find} onChange={(e) => setFind(e.target.value)} /></Row>
      <div className="relative mt-1 flex-1 min-h-0">
        <SapGrid
          className="h-full"
          cols={cols}
          rows={shown}
          minRows={12}
          onCell={(r, k, v) => setRows((s) => withTrailingBlank(s.map((x, i) => (i === r ? { ...x, [k]: v } : x)), keys))}
        />
        <span className="absolute right-1 top-1"><ExpandIcon /></span>
      </div>
      <div className="flex items-center gap-2 mt-3">
        <SapBtn
          primary
          onClick={() => {
            if (!itemNo.trim()) { setNote('Enter the Item No. first'); return; }
            const n = rows.filter((r) => r.item).length;
            setNote(n ? `${n} alternative item(s) linked to ${itemNo} for this session` : 'Add at least one alternative item');
          }}
        >
          Add
        </SapBtn>
        <SapBtn onClick={close}>Cancel</SapBtn>
        <Note text={note} />
        <div className="flex-1" />
        <SapBtn className="w-[132px]" disabled><u>R</u>everse Link</SapBtn>
      </div>
    </div>
  );
};

// ─── Business Partner Catalog Numbers ─────────────────────────────────────────

const BP_TABS = ['BP', 'Items'] as const;
type BpTab = (typeof BP_TABS)[number];

export const BpCatalogNumbersScreen: React.FC<{ close: () => void }> = ({ close }) => {
  const [tab, setTab] = useState<BpTab>('BP');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [find, setFind] = useState('');
  const [printInDocs, setPrintInDocs] = useState(false);
  const [bpRows, setBpRows] = useState<GridRow[]>([{ item: '', desc: '', cat: '', catDesc: '' }]);
  const [itemRows, setItemRows] = useState<GridRow[]>([{ bp: '', bpName: '', cat: '', catDesc: '' }]);
  const [sel, setSel] = useState<number | null>(null);
  const [note, setNote] = useState('');

  const isBp = tab === 'BP';
  const rows = isBp ? bpRows : itemRows;
  const setRows = isBp ? setBpRows : setItemRows;
  const keys = isBp ? ['item', 'desc', 'cat', 'catDesc'] : ['bp', 'bpName', 'cat', 'catDesc'];
  const cols: GridCol[] = isBp
    ? [
        { key: 'item', label: 'Item No.', width: 100 },
        { key: 'desc', label: 'Item Description', width: 137 },
        { key: 'cat', label: 'BP Catalog No.', width: 113 },
        { key: 'catDesc', label: 'BP Catalog Description' },
      ]
    : [
        { key: 'bp', label: 'BP Code', width: 100 },
        { key: 'bpName', label: 'BP Name', width: 137 },
        { key: 'cat', label: 'BP Catalog No.', width: 113 },
        { key: 'catDesc', label: 'BP Catalog Description' },
      ];

  return (
    <div className="flex flex-col h-full bg-[#f7f7f7] px-3 py-2">
      <div className="ml-4 mr-1 flex flex-col flex-1 min-h-0">
        <SapTabs tabs={BP_TABS} active={tab} onChange={(t) => { setTab(t); setSel(null); }} />
        <div className="flex-1 min-h-0 border border-t-0 border-[#a8a8a8] bg-[#f7f7f7] p-1 flex flex-col">
          <Row label={isBp ? 'Code' : 'Item No.'} labelWidth={136}><LookupInput className="w-[162px]" value={code} onChange={(e) => setCode(e.target.value)} /></Row>
          <Row label={isBp ? 'Name' : 'Description'} labelWidth={136}><WInput className="w-[162px]" value={name} onChange={(e) => setName(e.target.value)} /></Row>
          <Row label="Find" labelWidth={136}><WInput className="w-[162px]" value={find} onChange={(e) => setFind(e.target.value)} /></Row>
          <div className="relative mt-2 flex-1 min-h-[150px]">
            <SapGrid
              className="h-full"
              cols={cols}
              rows={rows}
              minRows={9}
              selected={sel}
              onSelect={setSel}
              onCell={(r, k, v) => setRows((s) => withTrailingBlank(s.map((x, i) => (i === r ? { ...x, [k]: v } : x)), keys))}
            />
            <span className="absolute right-1 top-1"><ExpandIcon /></span>
          </div>
          <Check className="mt-3" label="Print BP Catalog Number in Documents" checked={printInDocs} onChange={setPrintInDocs} />
          <SapBtn className="w-[178px] mt-1.5 mb-1" onClick={() => setNote('Set as the default for this business partner')}><u>S</u>et as Default</SapBtn>
        </div>
      </div>
      <div className="flex items-center gap-2 mt-3">
        <SapBtn
          primary
          onClick={() => {
            if (!code.trim()) { setNote(isBp ? 'Enter the business partner code' : 'Enter the Item No.'); return; }
            setNote(`${rows.filter((r) => r[keys[0]]).length} catalog number(s) kept for this session`);
          }}
        >
          Add
        </SapBtn>
        <SapBtn onClick={close}>Cancel</SapBtn>
        <Note text={note} />
        <div className="flex-1" />
        <SapBtn
          className="w-[140px]"
          disabled={sel === null || sel >= rows.length - 1}
          onClick={() => { setRows((s) => withTrailingBlank(s.filter((_, i) => i !== sel), keys)); setSel(null); }}
        >
          Delete Rows
        </SapBtn>
      </div>
    </div>
  );
};

// ─── Global Update to BP Catalog Numbers ──────────────────────────────────────

export const GlobalUpdateBpCatalogScreen: React.FC<{ close: () => void }> = ({ close }) => {
  const [f, setF] = useState({
    bpCode: '', bpName: '', codeFrom: '', codeTo: '', custGroup: 'All', vendGroup: 'All',
    itemFrom: '', itemTo: '', vendFrom: '', vendTo: '', itemGroup: 'All',
  });
  const [replace, setReplace] = useState<'all' | 'existing' | 'none'>('none');
  const [note, setNote] = useState('');
  const t = (k: keyof typeof f) => ({
    value: f[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((s) => ({ ...s, [k]: e.target.value })),
  });

  return (
    <div className="flex flex-col h-full bg-[#f7f7f7] px-4 py-2">
      <div className="flex gap-6 ml-[22px]">
        <div className="flex flex-col gap-1">
          <span className="text-[11px]">BP Code</span>
          <LookupInput className="w-[124px]" {...t('bpCode')} />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[11px]">BP Name</span>
          <WInput className="w-[158px]" {...t('bpName')} />
        </div>
      </div>

      <div className="flex gap-6 mt-4">
        <div className="flex flex-col gap-1.5 w-[330px]">
          <SubHead>Business Partner</SubHead>
          <div className="flex items-center text-[11px] gap-1">
            <span className="w-[46px]">Code</span><span className="w-[48px]">From</span>
            <WInput className="w-[86px]" {...t('codeFrom')} />
            <span className="w-[50px] pl-1.5">To</span>
            <WInput className="w-[86px]" {...t('codeTo')} />
          </div>
          <Row label="Cust. Group" labelWidth={138} className="border-0">
            <YSelect white className="w-[184px]" {...t('custGroup')}><option>All</option></YSelect>
          </Row>
          <Row label="Vendor Group" labelWidth={138}>
            <YSelect white className="w-[184px]" {...t('vendGroup')}><option>All</option></YSelect>
          </Row>
          <PropertiesPicker kind="bp" btnWidth={98} fieldWidth={218} />
        </div>

        <div className="flex flex-col gap-1.5 w-[350px]">
          <SubHead>Items</SubHead>
          <div className="flex items-center text-[11px] gap-1">
            <span className="w-[70px]">Code</span><span className="w-[48px]">From</span>
            <WInput className="w-[86px]" {...t('itemFrom')} />
            <span className="w-[50px] pl-1.5">To</span>
            <WInput className="w-[86px]" {...t('itemTo')} />
          </div>
          <div className="flex items-center text-[11px] gap-1">
            <span className="w-[70px]">Vendor</span><span className="w-[48px]">From</span>
            <WInput className="w-[86px]" {...t('vendFrom')} />
            <span className="w-[50px] pl-1.5">To</span>
            <WInput className="w-[86px]" {...t('vendTo')} />
          </div>
          <Row label="Item Group" labelWidth={122}>
            <YSelect white className="w-[226px]" {...t('itemGroup')}><option>All</option></YSelect>
          </Row>
          <PropertiesPicker kind="item" btnWidth={98} fieldWidth={226} />
        </div>
      </div>

      <div className="flex flex-col gap-1 mt-4">
        <Radio name="gu-replace" label={<span>Rep<u>l</u>ace All Items</span>} checked={replace === 'all'} onChange={() => setReplace('all')} />
        <Radio name="gu-replace" label={<span>Replace Only Existing Items</span>} checked={replace === 'existing'} onChange={() => setReplace('existing')} />
        <Radio name="gu-replace" label={<span>D<u>o</u> Not Replace Items</span>} checked={replace === 'none'} onChange={() => setReplace('none')} />
      </div>

      <div className="flex-1" />
      <div className="flex gap-2 mt-3">
        <SapBtn primary onClick={() => setNote('No business partner catalog numbers match the selection criteria')}>OK</SapBtn>
        <SapBtn onClick={close}>Cancel</SapBtn>
        <Note text={note} />
      </div>
    </div>
  );
};
