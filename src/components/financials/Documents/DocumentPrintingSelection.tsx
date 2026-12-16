import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../context/AuthContext';
import type {
  DocumentPrintingApi,
  DocumentPrintingCriteria,
  DocumentPrintingLookups,
  PrintDocumentType,
  PrintListRow,
  PrintPropertyMode,
} from '../../../api/financials.api';
import { ListPlaceholder, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicInput, ClassicSel, GreyBtn, YellowBtn, cn } from '../../ui/ClassicERPUI';
import { DocumentPrintingResultsWindow } from './DocumentPrintingResultsWindow';

export interface PrintTypeGroup {
  group: string;
  items: { label: string; key?: PrintDocumentType }[];
}

export interface DocumentPrintingZOrder {
  anchor: WindowState;
  next?: () => number;
}

interface Props {
  typeOptions: PrintTypeGroup[];
  defaultType: PrintDocumentType;
  printingApi: DocumentPrintingApi;
  lookupsKey: string;
  zOrder: DocumentPrintingZOrder;
  onClose: () => void;
  onError?: (message: string) => void;
  emptyMessage?: string;
}

type TypeInfo = DocumentPrintingLookups['documentTypes'][number];

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const initialForm = (documentType: PrintDocumentType) => {
  const now = new Date();
  return {
    documentType,
    postingDateFrom: iso(new Date(now.getFullYear(), now.getMonth(), 1)),
    postingDateTo: iso(now),
    seriesId: '',
    accountFrom: '', accountTo: '',
    bpCodeFrom: '', bpCodeTo: '',
    customerGroupId: '', vendorGroupId: '',
    properties: [] as number[],
    propertiesMode: 'ignore' as PrintPropertyMode,
    onlyNotPrinted: false,
    onlyNotEmailed: false,
    useLayoutSettings: true,
    internalNumberFrom: '', internalNumberTo: '',
    copies: '1',
  };
};
type Form = ReturnType<typeof initialForm>;

const errText = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

interface ResultsState {
  key: number;
  criteria: DocumentPrintingCriteria;
  rows: PrintListRow[];
  truncated: boolean;
  copies: number;
  useLayoutSettings: boolean;
}

const partnerFlags = (info: TypeInfo | undefined) => {
  const partner = info?.partner ?? 'ANY';
  return {
    bpEnabled: partner !== 'NONE',
    customerGroupEnabled: partner === 'CUSTOMER' || partner === 'ANY',
    vendorGroupEnabled: partner === 'VENDOR' || partner === 'ANY',
    accountEnabled: info ? info.hasAccount : true,
    seriesEnabled: !!info?.seriesDocType,
  };
};

export const DocumentPrintingSelection: React.FC<Props> = ({
  typeOptions,
  defaultType,
  printingApi,
  lookupsKey,
  zOrder,
  onClose,
  onError,
  emptyMessage,
}) => {
  const { activeCompanyId } = useAuth();
  const noCompany = !activeCompanyId;
  const [form, setForm] = useState<Form>(() => initialForm(defaultType));
  const [error, setErrorState] = useState('');
  const [busy, setBusy] = useState(false);
  const [showProps, setShowProps] = useState(false);
  const [results, setResults] = useState<ResultsState | null>(null);
  const nextZ = () => (zOrder.next ? zOrder.next() : zOrder.anchor.zIndex + 1);
  const [resultsState, setResultsState] = useState<WindowState>(() => ({
    x: zOrder.anchor.x + 60, y: zOrder.anchor.y + 30, width: 860, height: 480,
    isMinimized: false, isMaximized: false, zIndex: nextZ(),
  }));

  const setError = (m: string) => {
    setErrorState(m);
    onError?.(m);
  };

  const lookupsQ = useQuery({
    queryKey: [lookupsKey, activeCompanyId],
    queryFn: printingApi.lookups,
    enabled: !noCompany,
  });
  const lookups = lookupsQ.data;
  const lookupsError = lookupsQ.error ? errText(lookupsQ.error, 'Could not load lookups') : '';

  useEffect(() => {
    if (lookupsError) onError?.(lookupsError);
  }, [lookupsError, onError]);

  const infoByKey = useMemo(
    () => new Map((lookups?.documentTypes ?? []).map((t) => [t.key, t])),
    [lookups],
  );
  const usable = useCallback(
    (key: PrintDocumentType | undefined) => {
      if (!key) return false;
      if (!lookups) return true;
      const t = infoByKey.get(key);
      return !!t && t.allowed && t.available;
    },
    [lookups, infoByKey],
  );
  const labelOf = (key: PrintDocumentType) =>
    typeOptions.flatMap((g) => g.items).find((i) => i.key === key)?.label ?? infoByKey.get(key)?.label ?? key;

  const anyUsable = !lookups || typeOptions.some((g) => g.items.some((i) => usable(i.key)));
  const info = infoByKey.get(form.documentType);
  const flags = partnerFlags(info);
  const series = useMemo(
    () => lookups?.seriesByType?.[form.documentType] ?? [],
    [lookups, form.documentType],
  );
  const firstUsable = useMemo(
    () => typeOptions.flatMap((g) => g.items).find((i) => usable(i.key))?.key,
    [typeOptions, usable],
  );

  useEffect(() => {
    if (!lookups || usable(form.documentType) || !firstUsable) return;
    setForm((f) => ({ ...f, documentType: firstUsable }));
  }, [lookups, usable, form.documentType, firstUsable]);

  useEffect(() => {
    const t = partnerFlags(infoByKey.get(form.documentType));
    setForm((f) => ({
      ...f,
      seriesId: t.seriesEnabled ? f.seriesId : '',
      accountFrom: t.accountEnabled ? f.accountFrom : '',
      accountTo: t.accountEnabled ? f.accountTo : '',
      bpCodeFrom: t.bpEnabled ? f.bpCodeFrom : '',
      bpCodeTo: t.bpEnabled ? f.bpCodeTo : '',
      customerGroupId: t.customerGroupEnabled ? f.customerGroupId : '',
      vendorGroupId: t.vendorGroupEnabled ? f.vendorGroupId : '',
      properties: t.bpEnabled ? f.properties : [],
      propertiesMode: t.bpEnabled ? f.propertiesMode : 'ignore',
    }));
  }, [form.documentType, infoByKey]);

  useEffect(() => {
    if (form.seriesId && !series.some((s) => s.id === form.seriesId)) {
      setForm((f) => ({ ...f, seriesId: '' }));
    }
  }, [series, form.seriesId]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setError('');
    setForm((f) => ({ ...f, [k]: v }));
  };

  const validate = (): string | null => {
    const t = infoByKey.get(form.documentType);
    if (!t || !t.allowed) return `You are not allowed to print ${labelOf(form.documentType)}`;
    if (!t.available) return `${labelOf(form.documentType)} is not available yet`;
    const pairs: [string, string, string][] = [
      ['Posting Date', form.postingDateFrom, form.postingDateTo],
      ['Account', form.accountFrom.trim(), form.accountTo.trim()],
      ['BP Code', form.bpCodeFrom.trim(), form.bpCodeTo.trim()],
    ];
    for (const [label, from, to] of pairs) {
      if (from && to && from > to) return `${label} "From" must not be after "To"`;
    }
    for (const v of [form.internalNumberFrom, form.internalNumberTo]) {
      if (v.trim() && !/^\d+$/.test(v.trim())) return 'Internal Number must be a whole number';
    }
    if (
      form.internalNumberFrom.trim() && form.internalNumberTo.trim() &&
      Number(form.internalNumberFrom) > Number(form.internalNumberTo)
    ) return 'Internal Number "From" must not be after "To"';
    const copies = Number(form.copies);
    if (!Number.isInteger(copies) || copies < 1 || copies > 99) return 'No. of Copies must be between 1 and 99';
    if (flags.bpEnabled && form.propertiesMode !== 'ignore' && form.properties.length === 0) {
      return 'Choose at least one property, or set Properties to Ignore';
    }
    return null;
  };

  const criteria = (): DocumentPrintingCriteria => {
    const opt = (s: string) => s.trim() || undefined;
    const num = (s: string) => (s.trim() ? Number(s) : undefined);
    const useProps = flags.bpEnabled && form.propertiesMode !== 'ignore';
    return {
      documentType: form.documentType,
      postingDateFrom: opt(form.postingDateFrom),
      postingDateTo: opt(form.postingDateTo),
      seriesId: flags.seriesEnabled ? opt(form.seriesId) : undefined,
      accountFrom: flags.accountEnabled ? opt(form.accountFrom) : undefined,
      accountTo: flags.accountEnabled ? opt(form.accountTo) : undefined,
      bpCodeFrom: flags.bpEnabled ? opt(form.bpCodeFrom) : undefined,
      bpCodeTo: flags.bpEnabled ? opt(form.bpCodeTo) : undefined,
      customerGroupId: flags.customerGroupEnabled ? opt(form.customerGroupId) : undefined,
      vendorGroupId: flags.vendorGroupEnabled ? opt(form.vendorGroupId) : undefined,
      properties: useProps ? form.properties : undefined,
      propertiesMode: useProps ? form.propertiesMode : undefined,
      onlyNotPrinted: form.onlyNotPrinted || undefined,
      onlyNotEmailed: form.onlyNotEmailed || undefined,
      internalNumberFrom: num(form.internalNumberFrom),
      internalNumberTo: num(form.internalNumberTo),
    };
  };

  const onOk = async () => {
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const c = criteria();
      const res = await printingApi.search(c);
      if (res.rows.length === 0) {
        setError('No matching records found');
        return;
      }
      setResults((prev) => ({
        key: (prev?.key ?? 0) + 1,
        criteria: c,
        rows: res.rows,
        truncated: res.truncated,
        copies: Number(form.copies),
        useLayoutSettings: form.useLayoutSettings,
      }));
      setResultsState((s) => ({ ...s, isMinimized: false, zIndex: nextZ() }));
    } catch (e) {
      setError(errText(e, 'Could not find documents'));
    } finally {
      setBusy(false);
    }
  };

  const label = 'text-[10.5px] text-[#333] whitespace-nowrap';
  const row = 'grid grid-cols-[130px_1fr] items-center gap-x-3 mb-1';
  const range = (from: keyof Form, to: keyof Form, opts: { type?: string; disabled?: boolean; width?: string } = {}) => (
    <div className="flex items-center gap-2">
      <ClassicInput
        type={opts.type ?? 'text'}
        className={cn(opts.width ?? 'w-32', 'disabled:bg-[#f4f4f4]')}
        disabled={opts.disabled}
        value={form[from] as string}
        onChange={(e) => set(from, e.target.value as never)}
      />
      <span className={label}>To</span>
      <ClassicInput
        type={opts.type ?? 'text'}
        className={cn(opts.width ?? 'w-32', 'disabled:bg-[#f4f4f4]')}
        disabled={opts.disabled}
        value={form[to] as string}
        onChange={(e) => set(to, e.target.value as never)}
      />
    </div>
  );
  const check = (k: 'onlyNotPrinted' | 'onlyNotEmailed' | 'useLayoutSettings', text: string) => (
    <label className="flex items-center gap-2 cursor-pointer mb-1">
      <input type="checkbox" className="w-3.5 h-3.5 accent-orange-500" checked={form[k]} onChange={(e) => set(k, e.target.checked)} />
      <span className={label}>{text}</span>
    </label>
  );
  const optionSuffix = (key?: PrintDocumentType) => {
    if (!key) return ' (not available yet)';
    if (!lookups) return '';
    const t = infoByKey.get(key);
    if (!t || !t.available) return ' (not available yet)';
    if (!t.allowed) return ' (no permission)';
    return '';
  };
  const inlineStatus = !onError;
  const shownError = error || lookupsError || (lookups && !anyUsable ? emptyMessage ?? '' : '');

  return (
    <>
      {noCompany ? (
        <ListPlaceholder noCompany />
      ) : (
        <div className="flex-1 overflow-y-auto p-4 relative">
          <div className={row}>
            <span className={label}>Document Type</span>
            <ClassicSel
              className="w-full"
              value={form.documentType}
              onChange={(e) => set('documentType', e.target.value as PrintDocumentType)}
            >
              {typeOptions.map((g) => (
                <optgroup key={g.group} label={g.group}>
                  {g.items.map((it) => (
                    <option
                      key={it.label}
                      value={it.key ?? `unavailable:${it.label}`}
                      disabled={!usable(it.key)}
                    >
                      {it.label}
                      {optionSuffix(it.key)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </ClassicSel>
          </div>
          <div className={row}>
            <span className={label}>Posting Date From</span>
            {range('postingDateFrom', 'postingDateTo', { type: 'date', width: 'w-32' })}
          </div>
          <div className={row}>
            <span className={label}>Series</span>
            <ClassicSel
              className="w-full disabled:bg-[#f4f4f4]"
              disabled={!flags.seriesEnabled}
              value={form.seriesId}
              onChange={(e) => set('seriesId', e.target.value)}
              title={flags.seriesEnabled ? '' : 'This document type has no numbering series to choose'}
            >
              <option value="">All</option>
              {flags.seriesEnabled && series.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </ClassicSel>
          </div>

          <div className="pt-3">
            <div className={row}>
              <span className={label}>Account From</span>
              {range('accountFrom', 'accountTo', { disabled: !flags.accountEnabled })}
            </div>
            <div className={row}>
              <span className={label}>BP Code From</span>
              {range('bpCodeFrom', 'bpCodeTo', { disabled: !flags.bpEnabled })}
            </div>
            <div className={row}>
              <span className={label}>Customer Group</span>
              <ClassicSel
                className="w-full disabled:bg-[#f4f4f4]"
                disabled={!flags.customerGroupEnabled}
                value={form.customerGroupId}
                onChange={(e) => set('customerGroupId', e.target.value)}
              >
                <option value="">All</option>
                {lookups?.customerGroups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </ClassicSel>
            </div>
            <div className={row}>
              <span className={label}>Vendor Group</span>
              <ClassicSel
                className="w-full disabled:bg-[#f4f4f4]"
                disabled={!flags.vendorGroupEnabled}
                value={form.vendorGroupId}
                onChange={(e) => set('vendorGroupId', e.target.value)}
              >
                <option value="">All</option>
                {lookups?.vendorGroups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </ClassicSel>
            </div>
            <div className={row}>
              <YellowBtn className="py-0.5 disabled:opacity-50" disabled={!flags.bpEnabled} onClick={() => setShowProps(true)}>
                Properties{form.properties.length ? ` (${form.properties.length})` : ''}
              </YellowBtn>
              <ClassicSel
                className="w-full disabled:bg-[#f4f4f4]"
                disabled={!flags.bpEnabled}
                value={form.propertiesMode}
                onChange={(e) => set('propertiesMode', e.target.value as PrintPropertyMode)}
              >
                <option value="ignore">Ignore</option>
                <option value="and">And</option>
                <option value="or">Or</option>
              </ClassicSel>
            </div>
          </div>

          <div className="pt-2">
            {check('onlyNotPrinted', 'Only Documents Still to Be Printed')}
            {check('onlyNotEmailed', 'Only Documents Still to Be E-Mailed')}
            <div className="h-2" />
            {check('useLayoutSettings', 'Obtain printer settings from default printing layout')}
          </div>

          <div className="pt-3">
            <div className={row}>
              <span className={label}>Internal Number From</span>
              {range('internalNumberFrom', 'internalNumberTo')}
            </div>
            <div className={row}>
              <span className={label}>No. of Copies</span>
              <ClassicInput
                type="number"
                min={1}
                max={99}
                className="w-32"
                value={form.copies}
                onChange={(e) => set('copies', e.target.value)}
              />
            </div>
          </div>

          {showProps && (
            <BpPropertiesDialog
              selected={form.properties}
              onCancel={() => setShowProps(false)}
              onOk={(props) => {
                setShowProps(false);
                setForm((f) => ({
                  ...f,
                  properties: props,
                  propertiesMode: props.length && f.propertiesMode === 'ignore' ? 'and' : props.length ? f.propertiesMode : 'ignore',
                }));
                setError('');
              }}
            />
          )}
        </div>
      )}

      <div className="h-10 px-4 bg-[#f0f0f0] border-t border-[#ccc] flex items-center gap-2 shrink-0">
        <YellowBtn
          onClick={() => void onOk()}
          disabled={busy || noCompany || lookupsQ.isLoading || !anyUsable}
          className="disabled:opacity-50 min-w-[70px]"
        >
          {busy ? 'Searching…' : 'OK'}
        </YellowBtn>
        <GreyBtn onClick={onClose} className="min-w-[70px]">Cancel</GreyBtn>
        {inlineStatus && <span className="flex items-center ml-2"><StatusNote error={shownError} /></span>}
      </div>

      {results && lookups && (
        <DocumentPrintingResultsWindow
          key={results.key}
          criteria={results.criteria}
          typeLabel={labelOf(results.criteria.documentType)}
          initialRows={results.rows}
          truncated={results.truncated}
          lookups={lookups}
          copies={results.copies}
          useLayoutSettings={results.useLayoutSettings}
          windowState={resultsState}
          onUpdateState={(p) => setResultsState((s) => ({ ...s, ...p }))}
          onFocus={() => setResultsState((s) => ({ ...s, zIndex: nextZ() }))}
          onClose={() => setResults(null)}
          printingApi={printingApi}
          nextZ={zOrder.next}
        />
      )}
    </>
  );
};

const BpPropertiesDialog: React.FC<{
  selected: number[];
  onOk: (props: number[]) => void;
  onCancel: () => void;
}> = ({ selected, onOk, onCancel }) => {
  const [picked, setPicked] = useState<Set<number>>(() => new Set(selected));
  const toggle = (n: number) =>
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(n)) next.delete(n);
      else next.add(n);
      return next;
    });

  return (
    <div className="absolute inset-0 bg-black/20 flex items-center justify-center z-[80]">
      <div className="bg-[#ececec] border border-[#404040]/60 shadow-lg w-[420px]">
        <div className="h-[22px] bg-gradient-to-b from-[#fefefe] to-[#d1d1d1] border-b border-gray-400 px-2 flex items-center text-[11px] font-medium">
          Properties
        </div>
        <div className="p-3 grid grid-cols-4 gap-x-3 gap-y-0.5 max-h-[280px] overflow-y-auto bg-white m-2 border border-[#d4d0c8]">
          {Array.from({ length: 64 }, (_, i) => i + 1).map((n) => (
            <label key={n} className="flex items-center gap-1.5 text-[10.5px] cursor-pointer">
              <input type="checkbox" className="w-3 h-3 accent-orange-500" checked={picked.has(n)} onChange={() => toggle(n)} />
              Property {n}
            </label>
          ))}
        </div>
        <div className="flex gap-2 px-3 pb-3">
          <YellowBtn onClick={() => onOk([...picked].sort((a, b) => a - b))}>OK</YellowBtn>
          <GreyBtn onClick={onCancel}>Cancel</GreyBtn>
          <div className="flex-1" />
          <GreyBtn onClick={() => setPicked(new Set())}>Clear All</GreyBtn>
        </div>
      </div>
    </div>
  );
};
