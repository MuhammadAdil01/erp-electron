import React, { useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { SquareArrowOutUpRight } from 'lucide-react';
import { WInput, GInput, YSelect, Row, Check, Radio, SapBtn, SapTabs, SapGrid, SubHead, type GridCol } from '../ui';
import { Note, PropertiesPicker } from './SelectionScreens';
import { BpPicker, ItemPicker } from './Pickers';
import { resolveCode, searchBps, searchItems, type PickedRef } from '../pickerSearch';
import { usePropertySelection, selectedPropertyNumbers } from '../propertySelection';
import { useAuth } from '../../../context/AuthContext';
import { catalogSettingsApi, itemManagementApi, type BpCatalogRow, type GlobalUpdateResult } from '../../../api/inventory-items.api';
import { bpGroupsApi } from '../../../api/crm.api';
import { useSetupRef } from '../useInventoryRefs';

type GridRow = Record<string, string | boolean>;

const withTrailingBlank = (rows: GridRow[], keys: string[]): GridRow[] => {
  const last = rows[rows.length - 1];
  const lastBlank = last && keys.every((k) => !last[k]);
  return lastBlank ? rows : [...rows, Object.fromEntries(keys.map((k) => [k, '']))];
};

const ALT_KEYS = ['item', 'desc', 'factor', 'remarks'];
const BP_KEYS = ['item', 'desc', 'cat', 'catDesc'];
const ITEM_KEYS = ['bp', 'bpName', 'cat', 'catDesc'];

const ExpandIcon = () => <SquareArrowOutUpRight className="w-3.5 h-3.5 text-[#3a7bd5]" />;

const errMsg = (e: unknown) => (e instanceof Error ? e.message : 'The server rejected the request.');

const ErrNote: React.FC<{ text: string; error?: boolean }> = ({ text, error }) =>
  text ? <span className={error ? 'text-[10.5px] text-[#b00020] ml-2 self-center' : 'text-[10.5px] text-[#7a4b00] ml-2 self-center'}>{text}</span> : null;

export const AlternativeItemsScreen: React.FC<{ close: () => void }> = ({ close }) => {
  const { activeCompanyId } = useAuth();
  const qc = useQueryClient();
  const keys = ALT_KEYS;
  const [item, setItem] = useState<PickedRef | null>(null);
  const [find, setFind] = useState('');
  const [rows, setRows] = useState<GridRow[]>([{ item: '', desc: '', factor: '', remarks: '' }]);
  const [note, setNote] = useState('');
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);

  const q = useQuery({
    queryKey: ['inventory-alternatives', activeCompanyId, item?.id],
    queryFn: () => itemManagementApi.alternatives(item?.id ?? ''),
    enabled: !!item && !!activeCompanyId,
  });

  useEffect(() => {
    if (!q.data) return;
    setRows(withTrailingBlank(q.data.alternatives.map((a) => ({
      item: a.altItem.itemCode ?? '', desc: a.altItem.name, factor: String(a.matchFactor ?? ''), remarks: a.remarks ?? '',
    })), ALT_KEYS));
  }, [q.data]);

  useEffect(() => { if (!item) setRows([{ item: '', desc: '', factor: '', remarks: '' }]); }, [item]);

  const say = (t: string, e = false) => { setNote(t); setIsError(e); };

  const cols: GridCol[] = [
    { key: 'item', label: 'Item No.', width: 106 },
    { key: 'desc', label: 'Item Description', width: 140, shaded: true },
    { key: 'factor', label: 'Match Factor %', width: 90, align: 'right' },
    { key: 'remarks', label: 'Remarks' },
  ];
  const shown = find ? rows.filter((r) => String(r.item).toLowerCase().includes(find.toLowerCase())) : rows;

  const save = async () => {
    if (!item) { say('Enter the Item No. first', true); return; }
    setBusy(true);
    try {
      const out: { altItemId: string; matchFactor?: number; remarks?: string | null }[] = [];
      for (const r of rows) {
        const code = String(r.item).trim();
        if (!code) continue;
        const hit = await resolveCode(code, searchItems);
        if (!hit) { say(`Item ${code} does not exist.`, true); return; }
        const f = String(r.factor).trim();
        const factor = f ? Number(f) : undefined;
        if (f && (!Number.isFinite(factor) || (factor ?? 0) < 0 || (factor ?? 0) > 100)) { say('Match Factor must be between 0 and 100.', true); return; }
        out.push({ altItemId: hit.id, matchFactor: factor, remarks: String(r.remarks).trim() || null });
      }
      const res = await itemManagementApi.saveAlternatives(item.id, out);
      qc.setQueryData(['inventory-alternatives', activeCompanyId, item.id], res);
      say(`${res.alternatives.length} alternative item(s) saved for ${item.code}.`);
    } catch (e) {
      say(errMsg(e), true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#f7f7f7] px-3 py-2">
      <div className="flex items-center gap-2">
        <Row label="Item No." labelWidth={122}><ItemPicker activeOnly className="w-[110px]" value={item} onPick={setItem} autoFocus /></Row>
        <Row label="Item Description" labelWidth={136} className="ml-2"><GInput className="w-[160px]" value={item?.name ?? ''} /></Row>
      </div>
      <Row label="Find" labelWidth={122} className="mt-2"><WInput className="w-[92px]" value={find} onChange={(e) => setFind(e.target.value)} /></Row>
      <div className="relative mt-1 flex-1 min-h-0">
        <SapGrid
          className="h-full"
          cols={cols}
          rows={shown}
          minRows={12}
          onCell={(r, k, v) => {
            const target = shown[r];
            setRows((s) => withTrailingBlank(s.map((x) => (x === target ? { ...x, [k]: v, ...(k === 'item' ? { desc: '' } : {}) } : x)), keys));
          }}
        />
        <span className="absolute right-1 top-1"><ExpandIcon /></span>
      </div>
      <div className="flex items-center gap-2 mt-3">
        <SapBtn primary disabled={busy || !item} onClick={() => void save()}>{q.data?.alternatives.length ? 'Update' : 'Add'}</SapBtn>
        <SapBtn onClick={close}>Cancel</SapBtn>
        {q.isFetching && <Note text="Loading…" />}
        {q.error && <ErrNote text={errMsg(q.error)} error />}
        <ErrNote text={note} error={isError} />
      </div>
    </div>
  );
};

const BP_TABS = ['BP', 'Items'] as const;
type BpTab = (typeof BP_TABS)[number];

export const BpCatalogNumbersScreen: React.FC<{ close: () => void }> = ({ close }) => {
  const { activeCompanyId } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<BpTab>('BP');
  const [bp, setBp] = useState<PickedRef | null>(null);
  const [item, setItem] = useState<PickedRef | null>(null);
  const [find, setFind] = useState('');
  const [rows, setRows] = useState<GridRow[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);

  const isBp = tab === 'BP';
  const anchor = isBp ? bp : item;
  const keys = isBp ? BP_KEYS : ITEM_KEYS;
  const queryKey = ['inventory-bp-catalog', activeCompanyId, isBp ? 'bp' : 'item', anchor?.id];

  const q = useQuery({
    queryKey,
    queryFn: () => itemManagementApi.catalog(isBp ? { bpId: anchor?.id } : { itemId: anchor?.id }),
    enabled: !!anchor && !!activeCompanyId,
  });
  const settingsKey = ['inventory-bp-catalog-settings', activeCompanyId];
  const settingsQ = useQuery({
    queryKey: settingsKey,
    queryFn: catalogSettingsApi.get,
    enabled: !!activeCompanyId,
  });
  const printInDocs = settingsQ.data?.printBpCatalogNo ?? false;
  const togglePrint = async (value: boolean) => {
    setBusy(true);
    try {
      const res = await catalogSettingsApi.save(value);
      qc.setQueryData(settingsKey, res);
      say(res.printBpCatalogNo ? 'BP catalog numbers will be printed in documents.' : 'BP catalog numbers will not be printed in documents.');
    } catch (e) {
      say(errMsg(e), true);
    } finally {
      setBusy(false);
    }
  };

  const toRows = (data: BpCatalogRow[], k: string[]): GridRow[] =>
    withTrailingBlank(
      data.map((r) => ({
        id: r.id,
        item: r.item.itemCode ?? '',
        desc: r.item.name,
        bp: r.bp?.cardCode ?? '',
        bpName: r.bp?.cardName ?? '',
        cat: r.catalogNo,
        catDesc: r.description ?? '',
        def: r.isDefault ? 'Yes' : '',
      })),
      k,
    );

  useEffect(() => {
    const k = tab === 'BP' ? BP_KEYS : ITEM_KEYS;
    if (q.data) setRows(toRows(q.data, k));
    else if (!anchor) setRows(withTrailingBlank([], k));
  }, [q.data, anchor, tab]);

  const say = (t: string, e = false) => { setNote(t); setIsError(e); };

  const cols: GridCol[] = isBp
    ? [
        { key: 'item', label: 'Item No.', width: 100 },
        { key: 'desc', label: 'Item Description', width: 137, shaded: true },
        { key: 'cat', label: 'BP Catalog No.', width: 113 },
        { key: 'catDesc', label: 'BP Catalog Description' },
        { key: 'def', label: 'Default', width: 54, shaded: true },
      ]
    : [
        { key: 'bp', label: 'BP Code', width: 100 },
        { key: 'bpName', label: 'BP Name', width: 137, shaded: true },
        { key: 'cat', label: 'BP Catalog No.', width: 113 },
        { key: 'catDesc', label: 'BP Catalog Description' },
        { key: 'def', label: 'Default', width: 54, shaded: true },
      ];
  const shown = find
    ? rows.filter((r) => [r.item, r.bp, r.cat].some((v) => String(v ?? '').toLowerCase().includes(find.toLowerCase())))
    : rows;

  const save = async () => {
    if (!anchor) { say(isBp ? 'Enter the business partner code' : 'Enter the Item No.', true); return; }
    setBusy(true);
    try {
      const out: { bpId: string; itemId: string; catalogNo: string; description?: string | null }[] = [];
      for (const r of rows) {
        const code = String(isBp ? r.item : r.bp).trim();
        const cat = String(r.cat ?? '').trim();
        if (!code && !cat) continue;
        if (!code) { say('Every row needs an item and a catalog number.', true); return; }
        if (!cat) { say(`Enter the BP Catalog No. for ${code}.`, true); return; }
        const hit = await resolveCode(code, isBp ? searchItems : (t) => searchBps(t));
        if (!hit) { say(`${isBp ? 'Item' : 'Business partner'} ${code} does not exist.`, true); return; }
        out.push({
          bpId: isBp ? anchor.id : hit.id,
          itemId: isBp ? hit.id : anchor.id,
          catalogNo: cat,
          description: String(r.catDesc ?? '').trim() || null,
        });
      }
      const res = await itemManagementApi.saveCatalog(isBp ? { bpId: anchor.id, rows: out } : { itemId: anchor.id, rows: out });
      qc.setQueryData(queryKey, res);
      void qc.invalidateQueries({ queryKey: ['inventory-bp-catalog'] });
      setRows(toRows(res, keys));
      setSel(null);
      say(`${res.length} catalog number(s) saved.`);
    } catch (e) {
      say(errMsg(e), true);
    } finally {
      setBusy(false);
    }
  };

  const setDefault = async () => {
    const r = sel !== null ? shown[sel] : undefined;
    if (!r?.id) { say('Select a saved row first. New rows must be added before they can be the default.', true); return; }
    setBusy(true);
    try {
      await itemManagementApi.setCatalogDefault(String(r.id));
      await qc.invalidateQueries({ queryKey: ['inventory-bp-catalog'] });
      const fresh = await q.refetch();
      if (fresh.data) setRows(toRows(fresh.data, keys));
      setSel(null);
      say(`Catalog number ${String(r.cat)} is now the default for ${String(isBp ? r.item : r.bp)}.`);
    } catch (e) {
      say(errMsg(e), true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#f7f7f7] px-3 py-2">
      <div className="ml-4 mr-1 flex flex-col flex-1 min-h-0">
        <SapTabs tabs={BP_TABS} active={tab} onChange={(t) => { setTab(t); setSel(null); say(''); }} />
        <div className="flex-1 min-h-0 border border-t-0 border-[#a8a8a8] bg-[#f7f7f7] p-1 flex flex-col">
          <Row label={isBp ? 'Code' : 'Item No.'} labelWidth={136}>
            {isBp
              ? <BpPicker className="w-[162px]" value={bp} onPick={setBp} />
              : <ItemPicker activeOnly className="w-[162px]" value={item} onPick={setItem} />}
          </Row>
          <Row label={isBp ? 'Name' : 'Description'} labelWidth={136}><GInput className="w-[162px]" value={anchor?.name ?? ''} /></Row>
          <Row label="Find" labelWidth={136}><WInput className="w-[162px]" value={find} onChange={(e) => setFind(e.target.value)} /></Row>
          <div className="relative mt-2 flex-1 min-h-[150px]">
            <SapGrid
              className="h-full"
              cols={cols}
              rows={shown}
              minRows={9}
              selected={sel}
              onSelect={setSel}
              onCell={(r, k, v) => {
                const target = shown[r];
                setRows((s) => withTrailingBlank(s.map((x) => (x === target ? { ...x, [k]: v } : x)), keys));
              }}
            />
            <span className="absolute right-1 top-1"><ExpandIcon /></span>
          </div>
          <Check
            className="mt-3"
            label="Print BP Catalog Number in Documents"
            checked={printInDocs}
            disabled={busy || !activeCompanyId || settingsQ.isLoading || !!settingsQ.error}
            onChange={(v) => void togglePrint(v)}
          />
          <SapBtn className="w-[178px] mt-1.5 mb-1" disabled={busy || sel === null} onClick={() => void setDefault()}><u>S</u>et as Default</SapBtn>
        </div>
      </div>
      <div className="flex items-center gap-2 mt-3">
        <SapBtn primary disabled={busy || !anchor} onClick={() => void save()}>{q.data?.length ? 'Update' : 'Add'}</SapBtn>
        <SapBtn onClick={close}>Cancel</SapBtn>
        {q.error && <ErrNote text={errMsg(q.error)} error />}
        {settingsQ.error && <ErrNote text={errMsg(settingsQ.error)} error />}
        <ErrNote text={note} error={isError} />
        <div className="flex-1" />
        <SapBtn
          className="w-[140px]"
          disabled={sel === null || !shown[sel] || keys.every((k) => !shown[sel][k])}
          onClick={() => {
            const target = sel !== null ? shown[sel] : undefined;
            setRows((s) => withTrailingBlank(s.filter((x) => x !== target), keys));
            setSel(null);
            say('Row removed. Press Update to save.');
          }}
        >
          Delete Rows
        </SapBtn>
      </div>
    </div>
  );
};

export const GlobalUpdateBpCatalogScreen: React.FC<{ close: () => void }> = ({ close }) => {
  const { activeCompanyId } = useAuth();
  const [source, setSource] = useState<PickedRef | null>(null);
  const [f, setF] = useState({
    codeFrom: '', codeTo: '', custGroup: '', vendGroup: '', itemFrom: '', itemTo: '', vendFrom: '', vendTo: '', itemGroup: '',
  });
  const [replace, setReplace] = useState<'all' | 'existing' | 'none'>('none');
  const [note, setNote] = useState('');
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<GlobalUpdateResult | null>(null);
  const bpProps = usePropertySelection((s) => s.bp);
  const itemProps = usePropertySelection((s) => s.item);
  const itemGroupsQ = useSetupRef('item-groups');
  const groupsQ = useQuery({
    queryKey: ['inventory-ref', 'bp-groups', activeCompanyId],
    queryFn: () => bpGroupsApi.getAll(),
    enabled: !!activeCompanyId,
  });
  const custGroups = useMemo(() => groupsQ.data?.filter((g) => g.type === 'CUSTOMER') ?? [], [groupsQ.data]);
  const vendGroups = useMemo(() => groupsQ.data?.filter((g) => g.type === 'VENDOR') ?? [], [groupsQ.data]);

  const t = (k: keyof typeof f) => ({
    value: f[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setF((s) => ({ ...s, [k]: e.target.value })); setPreview(null); },
  });
  const say = (m: string, e = false) => { setNote(m); setIsError(e); };

  const body = (mode: 'preview' | 'apply') => {
    const out: Record<string, unknown> = { mode, sourceBpId: source?.id, replace };
    const put = (k: string, v: string) => { if (v.trim()) out[k] = v.trim(); };
    put('bpCodeFrom', f.codeFrom); put('bpCodeTo', f.codeTo);
    put('customerGroupId', f.custGroup); put('vendorGroupId', f.vendGroup);
    put('itemCodeFrom', f.itemFrom); put('itemCodeTo', f.itemTo);
    put('vendorCodeFrom', f.vendFrom); put('vendorCodeTo', f.vendTo);
    put('itemGroupId', f.itemGroup);
    const bpN = selectedPropertyNumbers(bpProps);
    const itN = selectedPropertyNumbers(itemProps);
    if (bpN.length) out.bpProperties = bpN;
    if (itN.length) out.itemProperties = itN;
    return out;
  };

  const run = async (mode: 'preview' | 'apply') => {
    if (!source) { say('Choose the business partner whose catalog numbers are copied (BP Code).', true); return; }
    if (mode === 'apply' && !window.confirm('Apply these catalog number changes?')) return;
    setBusy(true);
    try {
      const res = await itemManagementApi.globalUpdate(body(mode));
      setPreview(mode === 'preview' ? res : null);
      const s = res.summary;
      say(
        mode === 'preview'
          ? `Preview: ${s.targets} business partner(s), ${s.items} item(s): ${s.add} to add, ${s.replace} to replace, ${s.skip} to skip. Press Apply to save.`
          : `Applied: ${s.add} added, ${s.replace} replaced, ${s.skip} skipped.`,
      );
    } catch (e) {
      say(errMsg(e), true);
    } finally {
      setBusy(false);
    }
  };

  const actionLabel = { add: 'Add', replace: 'Replace', skip: 'Skip' } as const;

  return (
    <div className="flex flex-col h-full bg-[#f7f7f7] px-4 py-2 overflow-auto">
      <div className="flex gap-6 ml-[22px]">
        <div className="flex flex-col gap-1">
          <span className="text-[11px]">BP Code</span>
          <BpPicker className="w-[124px]" value={source} onPick={(v) => { setSource(v); setPreview(null); }} />
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-[11px]">BP Name</span>
          <GInput className="w-[158px]" value={source?.name ?? ''} />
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
            <YSelect white className="w-[184px]" {...t('custGroup')}>
              <option value="">All</option>
              {custGroups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </YSelect>
          </Row>
          <Row label="Vendor Group" labelWidth={138}>
            <YSelect white className="w-[184px]" {...t('vendGroup')}>
              <option value="">All</option>
              {vendGroups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </YSelect>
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
            <YSelect white className="w-[226px]" {...t('itemGroup')}>
              <option value="">All</option>
              {itemGroupsQ.data?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </YSelect>
          </Row>
          <PropertiesPicker kind="item" btnWidth={98} fieldWidth={226} />
        </div>
      </div>

      <div className="flex flex-col gap-1 mt-4">
        <Radio name="gu-replace" label={<span>Rep<u>l</u>ace All Items</span>} checked={replace === 'all'} onChange={() => { setReplace('all'); setPreview(null); }} />
        <Radio name="gu-replace" label={<span>Replace Only Existing Items</span>} checked={replace === 'existing'} onChange={() => { setReplace('existing'); setPreview(null); }} />
        <Radio name="gu-replace" label={<span>D<u>o</u> Not Replace Items</span>} checked={replace === 'none'} onChange={() => { setReplace('none'); setPreview(null); }} />
      </div>

      {preview && (
        <div className="mt-3 h-[180px] shrink-0">
          <SapGrid
            className="h-full"
            cols={[
              { key: 'bp', label: 'BP Code', width: 90 },
              { key: 'bpName', label: 'BP Name', width: 140 },
              { key: 'item', label: 'Item No.', width: 90 },
              { key: 'catalogNo', label: 'Catalog No.', width: 110 },
              { key: 'current', label: 'Current', width: 110 },
              { key: 'action', label: 'Action' },
            ]}
            rows={preview.changes.map((c) => ({
              bp: c.bpCode, bpName: c.bpName, item: c.itemCode ?? '', catalogNo: c.catalogNo, current: c.current ?? '', action: actionLabel[c.action],
            }))}
            minRows={6}
          />
        </div>
      )}

      <div className="flex-1" />
      <div className="flex gap-2 mt-3 shrink-0">
        <SapBtn primary disabled={busy} onClick={() => void run('preview')}>OK</SapBtn>
        <SapBtn disabled={busy || !preview || preview.summary.add + preview.summary.replace === 0} onClick={() => void run('apply')}>Apply</SapBtn>
        <SapBtn onClick={close}>Cancel</SapBtn>
        <ErrNote text={note} error={isError} />
      </div>
    </div>
  );
};
