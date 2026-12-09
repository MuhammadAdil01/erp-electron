import React, { useEffect, useMemo, useState } from 'react';
import { Copy, Eye, FileText, Star } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../../context/AuthContext';
import { useCrudResource } from '../../../hooks/useCrudResource';
import { useLookup, firstError } from '../../../hooks/useLookup';
import { useUiConfig } from '../../../hooks/useUiConfig';
import { meApi } from '../../../api/me.api';
import {
  authorizationsApi, printLayoutsApi, PRINTABLE_DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS,
  type CustomAuthorization, type PrintLayout, type PrintLayoutDefinition, type PrintLayoutPayload,
} from '../../../api/setup.api';
import { ClassicWindow, CrudToolbar, StatusNote, ToolBtn, type WindowState } from '../../ui/ClassicWindow';
import { ClassicInput, ClassicSel, FieldRow, YellowBtn, GreyBtn, cn } from '../../ui/ClassicERPUI';
import { RecordList, DetailPane } from '../../ui/RecordList';
import { LayoutBlockEditor } from './LayoutBlockEditor';

interface Props {
  show: boolean;
  onClose: () => void;
  windowState: WindowState;
  setWindowState: React.Dispatch<React.SetStateAction<WindowState>>;
}

const docLabel = (t: string) => DOCUMENT_TYPE_LABELS[t] ?? t;

/** The page and font settings, bounded the way the server checks them. */
const PageSetup: React.FC<{ def: PrintLayoutDefinition; onChange: (d: PrintLayoutDefinition) => void }> = ({ def, onChange }) => {
  const clamp = (v: string, min: number, max: number) => Math.min(max, Math.max(min, Math.round(Number(v) || min)));
  return (
    <>
      <FieldRow label="Paper">
        <ClassicSel value={def.page.size} onChange={(e) => onChange({ ...def, page: { ...def.page, size: e.target.value as 'A4' | 'Letter' } })} className="w-[100px]">
          <option value="A4">A4</option>
          <option value="Letter">Letter</option>
        </ClassicSel>
      </FieldRow>
      <FieldRow label="Orientation">
        <ClassicSel
          value={def.page.orientation}
          onChange={(e) => onChange({ ...def, page: { ...def.page, orientation: e.target.value as 'portrait' | 'landscape' } })}
          className="w-[100px]"
        >
          <option value="portrait">Portrait</option>
          <option value="landscape">Landscape</option>
        </ClassicSel>
      </FieldRow>
      <FieldRow label="Margin (mm)">
        <ClassicInput type="number" min={5} max={40} value={def.page.marginMm}
          onChange={(e) => onChange({ ...def, page: { ...def.page, marginMm: clamp(e.target.value, 5, 40) } })} className="w-[80px] text-right" />
      </FieldRow>
      <FieldRow label="Font">
        <ClassicSel value={def.font.family} onChange={(e) => onChange({ ...def, font: { ...def.font, family: e.target.value as 'sans' | 'serif' | 'mono' } })} className="w-[100px]">
          <option value="sans">Sans serif</option>
          <option value="serif">Serif</option>
          <option value="mono">Monospace</option>
        </ClassicSel>
      </FieldRow>
      <FieldRow label="Font size (pt)">
        <ClassicInput type="number" min={7} max={16} value={def.font.sizePt}
          onChange={(e) => onChange({ ...def, font: { ...def.font, sizePt: clamp(e.target.value, 7, 16) } })} className="w-[80px] text-right" />
      </FieldRow>
      <FieldRow label="Mark drafts">
        <input type="checkbox" checked={def.watermarkDrafts !== false} onChange={(e) => onChange({ ...def, watermarkDrafts: e.target.checked })} />
      </FieldRow>
    </>
  );
};

export const ReportLayoutManagerWindow: React.FC<Props> = ({ show, onClose, windowState, setWindowState }) => {
  const { activeCompanyId } = useAuth();
  const qc = useQueryClient();
  const ui = useUiConfig('administration.print_layouts');
  const [docType, setDocType] = useState<string>(PRINTABLE_DOCUMENT_TYPES[0]);
  const [tab, setTab] = useState<'blocks' | 'page'>('blocks');
  const [form, setForm] = useState<{ name: string; isDefault: boolean; requiredAuthorization: string; definition: PrintLayoutDefinition | null }>(
    { name: '', isDefault: false, requiredAuthorization: '', definition: null },
  );
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [copyName, setCopyName] = useState<string | null>(null);
  const [note, setNote] = useState({ error: '', status: '' });

  const crud = useCrudResource<PrintLayout, PrintLayoutPayload>('print-layouts', printLayoutsApi, { label: (l) => l.name });
  const format = useQuery({ queryKey: ['print-layout-format'], queryFn: printLayoutsApi.format, enabled: show, staleTime: Infinity });
  const authorizations = useLookup<CustomAuthorization>('additional authorizations', authorizationsApi.custom, { enabled: show });
  const prefKey = `printLayout.${docType}` as const;
  const myDefault = useQuery({
    queryKey: ['me-preference', activeCompanyId, prefKey],
    queryFn: () => meApi.getPreference<string>(prefKey),
    enabled: show && !!activeCompanyId,
  });

  const rows = useMemo(() => crud.rows.filter((r) => r.documentType === docType), [crud.rows, docType]);
  const l = crud.selected && crud.selected.documentType === docType ? crud.selected : null;
  const isForm = crud.mode === 'new' || crud.mode === 'edit';

  useEffect(() => setCopyName(null), [l?.id]);

  useEffect(() => {
    if (crud.mode === 'new') {
      setForm({ name: '', isDefault: false, requiredAuthorization: '', definition: format.data?.defaultLayout ?? null });
      setTab('blocks');
    } else if (crud.mode === 'edit' && crud.selected) {
      const s = crud.selected;
      setForm({ name: s.name, isDefault: s.isDefault, requiredAuthorization: s.requiredAuthorization ?? '', definition: s.definition });
      setTab('blocks');
    }
  }, [crud.mode, crud.selected, format.data]);

  const preview = useMutation({
    mutationFn: (def: PrintLayoutDefinition) => printLayoutsApi.preview(def),
    onSuccess: (html) => { setPreviewHtml(html); setNote({ error: '', status: '' }); },
    onError: (e: Error) => setNote({ error: e.message, status: '' }),
  });

  const setMine = useMutation({
    mutationFn: (id: string) => printLayoutsApi.setMyDefault(id),
    onSuccess: () => {
      setNote({ error: '', status: 'This layout is now your own default for the document type.' });
      void qc.invalidateQueries({ queryKey: ['me-preference', activeCompanyId, prefKey] });
    },
    onError: (e: Error) => setNote({ error: e.message, status: '' }),
  });

  const duplicate = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => printLayoutsApi.duplicate(id, name),
    onSuccess: (row) => {
      setCopyName(null);
      setNote({ error: '', status: `Copied as "${row.name}".` });
      void qc.invalidateQueries({ queryKey: ['print-layouts'] });
    },
    onError: (e: Error) => setNote({ error: e.message, status: '' }),
  });

  const save = () => {
    if (!form.name.trim()) { crud.setError('A layout name is required.'); return; }
    if (!form.definition) { crud.setError('The layout format has not loaded yet.'); return; }
    crud.save({
      documentType: docType,
      name: form.name.trim(),
      isDefault: form.isDefault,
      definition: form.definition,
      requiredAuthorization: form.requiredAuthorization || null,
    } as unknown as PrintLayoutPayload);
  };


  return (
    <ClassicWindow
      title="Report and Layout Manager"
      icon={<FileText className="w-3.5 h-3.5 text-gray-600" />}
      show={show}
      onClose={onClose}
      windowState={windowState}
      setWindowState={setWindowState}
      minWidth={900}
      minHeight={520}
      toolbar={
        <>
          <ClassicSel value={docType} onChange={(e) => { setDocType(e.target.value); crud.cancel(); }} className="w-[150px] mr-2" disabled={isForm}>
            {PRINTABLE_DOCUMENT_TYPES.map((t) => <option key={t} value={t}>{docLabel(t)}</option>)}
          </ClassicSel>
          <CrudToolbar
            onNew={crud.openNew}
            onEdit={() => l && crud.openEdit(l)}
            onDelete={() => crud.remove()}
            onRefresh={crud.refetch}
            canEdit={!!l}
            canDelete={!!l}
            isFetching={crud.isFetching}
            isBusy={crud.isBusy}
          />
          <ToolBtn onClick={() => l && setCopyName(`${l.name} (copy)`.slice(0, 100))} disabled={!l || isForm || duplicate.isPending}>
            <Copy className="w-3 h-3" /> Duplicate
          </ToolBtn>
          <ToolBtn onClick={() => l && setMine.mutate(l.id)} disabled={!l || setMine.isPending}><Star className="w-3 h-3" /> My Default</ToolBtn>
          <ToolBtn
            onClick={() => { const def = isForm ? form.definition : l?.definition; if (def) preview.mutate(def); }}
            disabled={(!isForm && !l) || preview.isPending}
          >
            <Eye className="w-3 h-3" /> Preview
          </ToolBtn>
          <StatusNote
            error={firstError(crud.error, note.error, authorizations.error, (format.error as Error | null)?.message)}
            status={crud.status || note.status}
          />
        </>
      }
      footer={<span>{rows.length} layout{rows.length === 1 ? '' : 's'} for {docLabel(docType)}. Without one, documents print with the built-in layout.</span>}
    >
      <div className="flex flex-1 min-h-0 relative">
        <RecordList
          rows={rows}
          selectedId={l?.id}
          onSelect={crud.select}
          onOpen={crud.openEdit}
          isLoading={crud.isLoading}
          noCompany={crud.noCompany}
          emptyText="No layouts for this document type. Click New to design one."
          hiddenColumns={ui.hiddenColumns}
          columns={[
            { header: 'Name', render: (r) => r.name },
            { header: 'Company Default', align: 'center', render: (r) => (r.isDefault ? 'Yes' : '') },
            { header: 'My Default', align: 'center', render: (r) => (myDefault.data === r.id ? 'Yes' : '') },
            { header: 'Required Authorization', id: 'requiredAuthorization', render: (r) => r.requiredAuthorization ?? '' },
          ]}
        />
        <DetailPane width={400} title={crud.mode === 'new' ? 'New Layout' : crud.mode === 'edit' ? `Edit — ${l?.name}` : 'Details'}>
          {!isForm && !l && <div className="text-[10.5px] text-gray-400 mt-6 text-center">Select a layout, or click New.</div>}
          {!isForm && l && copyName !== null && (
            <div className="mb-2 p-2 border border-[#d4d0c8] bg-[#fffbe6]">
              <FieldRow label="Copy as">
                <ClassicInput value={copyName} maxLength={100} onChange={(e) => setCopyName(e.target.value)} className="w-full" autoFocus />
              </FieldRow>
              <div className="flex gap-2 mt-1">
                <YellowBtn onClick={() => copyName.trim() && duplicate.mutate({ id: l.id, name: copyName.trim() })} disabled={!copyName.trim() || duplicate.isPending}>
                  Duplicate
                </YellowBtn>
                <GreyBtn onClick={() => setCopyName(null)}>Cancel</GreyBtn>
              </div>
            </div>
          )}
          {!isForm && l && (
            <>
              <FieldRow label="Name">{l.name}</FieldRow>
              <FieldRow label="Company default">{l.isDefault ? 'Yes' : 'No'}</FieldRow>
              {ui.showField('requiredAuthorization') && <FieldRow label="Authorization">{l.requiredAuthorization ?? 'None'}</FieldRow>}
              <FieldRow label="Paper">{l.definition.page.size}, {l.definition.page.orientation}</FieldRow>
              <FieldRow label="Blocks">{l.definition.blocks.length}</FieldRow>
              <div className="text-[10px] text-gray-500 mt-2">Click Preview to see it filled with a sample document.</div>
            </>
          )}
          {isForm && form.definition && (
            <>
              <FieldRow label="Name" required>
                <ClassicInput value={form.name} maxLength={100} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full" autoFocus />
              </FieldRow>
              <FieldRow label="Company default">
                <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))} />
              </FieldRow>
              {ui.showField('requiredAuthorization') && (
                <FieldRow label="Authorization">
                  <ClassicSel value={form.requiredAuthorization} onChange={(e) => setForm((f) => ({ ...f, requiredAuthorization: e.target.value }))} className="w-full">
                    <option value="">None — anyone who can print the document</option>
                    {authorizations.items.filter((a) => a.isActive || a.code === form.requiredAuthorization).map((a) => (
                      <option key={a.id} value={a.code}>{a.code} — {a.name}</option>
                    ))}
                  </ClassicSel>
                </FieldRow>
              )}
              <div className="flex mt-2 border-b border-[#d4d0c8]">
                {([['blocks', 'Blocks'], ...(ui.showTab('page') ? [['page', 'Page Setup']] : [])] as [typeof tab, string][]).map(([key, label]) => (
                  <div
                    key={key}
                    onClick={() => setTab(key)}
                    className={cn('px-3 py-0.5 text-[10.5px] cursor-default border-t border-l border-r rounded-t-[2px] -mb-px',
                      tab === key ? 'bg-white border-[#d4d0c8] font-bold' : 'bg-[#f0f0f0] border-transparent text-gray-600')}
                  >
                    {label}
                  </div>
                ))}
              </div>
              <div className="pt-2">
                {tab === 'blocks' && (
                  <LayoutBlockEditor
                    blocks={form.definition.blocks}
                    onChange={(blocks) => setForm((f) => (f.definition ? { ...f, definition: { ...f.definition, blocks } } : f))}
                  />
                )}
                {tab === 'page' && ui.showTab('page') && (
                  <PageSetup def={form.definition} onChange={(definition) => setForm((f) => ({ ...f, definition }))} />
                )}
              </div>
              <div className="flex gap-2 mt-3">
                <YellowBtn onClick={save} disabled={crud.isBusy}>{crud.isBusy ? 'Saving…' : 'Save'}</YellowBtn>
                <GreyBtn onClick={crud.cancel}>Cancel</GreyBtn>
              </div>
            </>
          )}
        </DetailPane>

        {previewHtml !== null && (
          <div className="absolute inset-2 z-30 bg-[#ececec] border border-gray-500 shadow-lg flex flex-col">
            <div className="flex items-center justify-between px-2 py-1 border-b border-[#d4d0c8] text-[10.5px]">
              <span className="font-bold">Preview — sample document</span>
              <GreyBtn onClick={() => setPreviewHtml(null)}>Close</GreyBtn>
            </div>
            {/* No sandbox permissions: the preview can run no script, open nothing and reach nothing. */}
            <iframe title="Layout preview" sandbox="" srcDoc={previewHtml} className="flex-1 bg-white" />
          </div>
        )}
      </div>
    </ClassicWindow>
  );
};
