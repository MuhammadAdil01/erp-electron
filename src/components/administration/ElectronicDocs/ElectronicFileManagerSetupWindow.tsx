import React, { useEffect, useState } from 'react';
import { FileOutput, Trash2 } from 'lucide-react';
import { useCrudResource } from '../../../hooks/useCrudResource';
import { useUiConfig } from '../../../hooks/useUiConfig';
import {
  exportFormatsApi, PRINTABLE_DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS,
  type ExportDefinition, type ExportFileType, type ExportFormat, type ExportFormatPayload,
} from '../../../api/setup.api';
import { ClassicWindow, CrudToolbar, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicInput, ClassicSel, FieldRow, YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';
import { RecordList, DetailPane, ActiveBadge } from '../../ui/RecordList';
import { LAYOUT_FIELD_LABELS } from '../InterfaceSetup/layoutEditing';

interface Props {
  show: boolean;
  onClose: () => void;
  windowState: WindowState;
  setWindowState: React.Dispatch<React.SetStateAction<WindowState>>;
}

const XML_NAME = /^[A-Za-z_][A-Za-z0-9_.-]{0,63}$/;
const DELIMITERS: { value: ExportDefinition['delimiter']; label: string }[] = [
  { value: ',', label: 'Comma' }, { value: ';', label: 'Semicolon' }, { value: '\t', label: 'Tab' }, { value: '|', label: 'Bar' },
];
const SOURCES: [string, string][] = [
  ...Object.entries(LAYOUT_FIELD_LABELS),
  ...Array.from({ length: 30 }, (_, i) => [`line.${i}`, `Line column ${i + 1}`] as [string, string]),
];
const docLabel = (t: string) => DOCUMENT_TYPE_LABELS[t] ?? t;

const emptyDefinition = (): ExportDefinition => ({
  delimiter: ',', includeHeader: true, rootElement: 'Documents', rowElement: 'Row',
  fields: [{ source: 'number', header: 'Number' }, { source: 'postingDate', header: 'Date' }],
});
const emptyForm = () => ({
  code: '', name: '', documentType: PRINTABLE_DOCUMENT_TYPES[0] as string, fileType: 'CSV' as ExportFileType,
  isActive: true, definition: emptyDefinition(),
});

/** The problems the server would report, caught before sending. */
function check(form: ReturnType<typeof emptyForm>): string {
  if (!form.code.trim() || !form.name.trim()) return 'Code and name are required.';
  const d = form.definition;
  if (!d.fields.length) return 'Add at least one column.';
  const bad = d.fields.find((f) => !XML_NAME.test(f.header));
  if (bad) return `Column name "${bad.header}" must start with a letter or _ and use only letters, digits, _ . - (it is also the XML element name).`;
  if (form.fileType === 'XML' && (!XML_NAME.test(d.rootElement) || !XML_NAME.test(d.rowElement)))
    return 'The XML file and row element names must be valid XML names.';
  return '';
}

export const ElectronicFileManagerSetupWindow: React.FC<Props> = ({ show, onClose, windowState, setWindowState }) => {
  const ui = useUiConfig('administration.export_formats');
  const [form, setForm] = useState(emptyForm);
  const crud = useCrudResource<ExportFormat, ExportFormatPayload>('export-formats', exportFormatsApi, { label: (f) => f.name });

  useEffect(() => {
    if (crud.mode === 'new') setForm(emptyForm());
    else if (crud.mode === 'edit' && crud.selected) {
      const f = crud.selected;
      setForm({ code: f.code, name: f.name, documentType: f.documentType, fileType: f.fileType, isActive: f.isActive, definition: f.definition });
    }
  }, [crud.mode, crud.selected]);

  const setDef = (patch: Partial<ExportDefinition>) => setForm((f) => ({ ...f, definition: { ...f.definition, ...patch } }));
  const setField = (i: number, patch: Partial<ExportDefinition['fields'][number]>) =>
    setDef({ fields: form.definition.fields.map((x, j) => (j === i ? { ...x, ...patch } : x)) });

  const save = () => {
    const problem = check(form);
    if (problem) { crud.setError(problem); return; }
    crud.save({
      code: form.code.trim(), name: form.name.trim(), documentType: form.documentType,
      fileType: form.fileType, isActive: form.isActive, definition: form.definition,
    });
  };

  const isForm = crud.mode === 'new' || crud.mode === 'edit';
  const f = crud.selected;

  return (
    <ClassicWindow
      title="Electronic File Manager - Export Formats"
      icon={<FileOutput className="w-3.5 h-3.5 text-gray-600" />}
      show={show}
      onClose={onClose}
      windowState={windowState}
      setWindowState={setWindowState}
      minWidth={860}
      minHeight={480}
      toolbar={
        <>
          <CrudToolbar
            onNew={crud.openNew}
            onEdit={() => f && crud.openEdit(f)}
            onDelete={() => crud.remove()}
            onRefresh={crud.refetch}
            canEdit={!!f}
            canDelete={!!f}
            isFetching={crud.isFetching}
            isBusy={crud.isBusy}
          />
          <StatusNote error={crud.error} status={crud.status} />
        </>
      }
      footer={<span>{crud.rows.length} export format{crud.rows.length === 1 ? '' : 's'}. Use them from Document Printing → Export.</span>}
    >
      <div className="flex flex-1 min-h-0">
        <RecordList
          rows={crud.rows}
          selectedId={f?.id}
          onSelect={crud.select}
          onOpen={crud.openEdit}
          isLoading={crud.isLoading}
          noCompany={crud.noCompany}
          emptyText="No export formats yet. Click New to map document fields to a CSV, XML or JSON file."
          hiddenColumns={ui.hiddenColumns}
          columns={[
            { header: 'Code', render: (r) => r.code, mono: true },
            { header: 'Name', render: (r) => r.name },
            { header: 'Document', render: (r) => docLabel(r.documentType) },
            { header: 'File Type', id: 'fileType', render: (r) => r.fileType },
            { header: 'Columns', align: 'right', render: (r) => r.definition.fields.length },
            { header: 'Status', render: (r) => <ActiveBadge active={r.isActive} /> },
          ]}
        />
        <DetailPane width={420} title={crud.mode === 'new' ? 'New Export Format' : crud.mode === 'edit' ? `Edit — ${f?.name}` : 'Details'}>
          {!isForm && !f && <div className="text-[10.5px] text-gray-400 mt-6 text-center">Select a format, or click New.</div>}
          {!isForm && f && (
            <>
              <FieldRow label="Code">{f.code}</FieldRow>
              <FieldRow label="Name">{f.name}</FieldRow>
              <FieldRow label="Document">{docLabel(f.documentType)}</FieldRow>
              <FieldRow label="File type">{f.fileType}</FieldRow>
              <div className="text-[10.5px] font-bold mt-2 mb-1">Columns</div>
              {f.definition.fields.map((x, i) => (
                <div key={i} className="text-[10.5px]">{x.header} <span className="text-gray-500">← {SOURCES.find(([k]) => k === x.source)?.[1] ?? x.source}</span></div>
              ))}
            </>
          )}
          {isForm && (
            <>
              <FieldRow label="Code" required>
                <ClassicInput value={form.code} maxLength={20} onChange={(e) => setForm((s) => ({ ...s, code: e.target.value }))} className="w-full" autoFocus />
              </FieldRow>
              <FieldRow label="Name" required>
                <ClassicInput value={form.name} maxLength={100} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} className="w-full" />
              </FieldRow>
              <FieldRow label="Document">
                <ClassicSel value={form.documentType} onChange={(e) => setForm((s) => ({ ...s, documentType: e.target.value }))} className="w-full">
                  {PRINTABLE_DOCUMENT_TYPES.map((t) => <option key={t} value={t}>{docLabel(t)}</option>)}
                </ClassicSel>
              </FieldRow>
              <FieldRow label="File type">
                <ClassicSel value={form.fileType} onChange={(e) => setForm((s) => ({ ...s, fileType: e.target.value as ExportFileType }))} className="w-[100px]">
                  <option value="CSV">CSV</option>
                  <option value="XML">XML</option>
                  <option value="JSON">JSON</option>
                </ClassicSel>
              </FieldRow>
              {form.fileType === 'CSV' && (
                <>
                  <FieldRow label="Separator">
                    <ClassicSel value={form.definition.delimiter} onChange={(e) => setDef({ delimiter: e.target.value as ExportDefinition['delimiter'] })} className="w-[100px]">
                      {DELIMITERS.map((d) => <option key={d.label} value={d.value}>{d.label}</option>)}
                    </ClassicSel>
                  </FieldRow>
                  <FieldRow label="Header row">
                    <input type="checkbox" checked={form.definition.includeHeader} onChange={(e) => setDef({ includeHeader: e.target.checked })} />
                  </FieldRow>
                </>
              )}
              {form.fileType === 'XML' && ui.showField('xmlNames') && (
                <>
                  <FieldRow label="File element">
                    <ClassicInput value={form.definition.rootElement} maxLength={64} onChange={(e) => setDef({ rootElement: e.target.value })} className="w-full" />
                  </FieldRow>
                  <FieldRow label="Row element">
                    <ClassicInput value={form.definition.rowElement} maxLength={64} onChange={(e) => setDef({ rowElement: e.target.value })} className="w-full" />
                  </FieldRow>
                </>
              )}
              <FieldRow label="Active">
                <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((s) => ({ ...s, isActive: e.target.checked }))} />
              </FieldRow>

              <div className="text-[10.5px] font-bold mt-2 mb-1">Columns</div>
              <div className="max-h-[180px] overflow-auto">
                {form.definition.fields.map((x, i) => (
                  <div key={i} className="flex items-center gap-1 mb-1">
                    <ClassicInput value={x.header} maxLength={64} placeholder="Column name" onChange={(e) => setField(i, { header: e.target.value })} className="w-[130px]" />
                    <ClassicSel value={x.source} onChange={(e) => setField(i, { source: e.target.value })} className="flex-1">
                      {SOURCES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                    </ClassicSel>
                    <button
                      type="button" title="Remove this column" disabled={form.definition.fields.length === 1}
                      onClick={() => setDef({ fields: form.definition.fields.filter((_, j) => j !== i) })}
                      className="text-gray-500 hover:text-red-700 disabled:opacity-30"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
              <GreyBtn
                onClick={() => setDef({ fields: [...form.definition.fields, { source: 'reference', header: 'Column' }] })}
                disabled={form.definition.fields.length >= 60}
              >
                Add column
              </GreyBtn>
              <div className="text-[10px] text-gray-500 mt-1">
                One row per document line, with the document's fields repeated on each. Cells that a spreadsheet would read as a formula are made safe.
              </div>
              <div className="flex gap-2 mt-3">
                <YellowBtn onClick={save} disabled={crud.isBusy}>{crud.isBusy ? 'Saving…' : 'Save'}</YellowBtn>
                <GreyBtn onClick={crud.cancel}>Cancel</GreyBtn>
              </div>
            </>
          )}
        </DetailPane>
      </div>
    </ClassicWindow>
  );
};
