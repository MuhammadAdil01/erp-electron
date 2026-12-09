import React, { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { useCrudResource } from '../../../hooks/useCrudResource';
import { useUiConfig } from '../../../hooks/useUiConfig';
import { predefinedTextApi, type PredefinedText } from '../../../api/administration.api';
import { ClassicWindow, CrudToolbar, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicInput, FieldRow, YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';
import { RecordList, DetailPane, ActiveBadge } from '../../ui/RecordList';

interface Props {
  show: boolean;
  onClose: () => void;
  windowState: WindowState;
  setWindowState: React.Dispatch<React.SetStateAction<WindowState>>;
}

const emptyForm = { code: '', name: '', text: '', isActive: true };
const MAX_TEXT = 4000;

export const PredefinedTextWindow: React.FC<Props> = ({ show, onClose, windowState, setWindowState }) => {
  const ui = useUiConfig('administration.predefined_text');
  const [form, setForm] = useState(emptyForm);
  const crud = useCrudResource<PredefinedText>('predefined-text', predefinedTextApi, { label: (t) => t.code });

  useEffect(() => {
    if (crud.mode === 'new') setForm(emptyForm);
    else if (crud.mode === 'edit' && crud.selected) {
      const t = crud.selected;
      setForm({ code: t.code, name: t.name ?? '', text: t.text, isActive: t.isActive });
    }
  }, [crud.mode, crud.selected]);

  const save = () => {
    if (!form.code.trim() || !form.text.trim()) {
      crud.setError('Code and text are required.');
      return;
    }
    if (form.text.length > MAX_TEXT) {
      crud.setError(`The text can be at most ${MAX_TEXT} characters.`);
      return;
    }
    crud.save({ code: form.code.trim(), name: form.name.trim() || undefined, text: form.text, isActive: form.isActive });
  };

  const isForm = crud.mode === 'new' || crud.mode === 'edit';
  const t = crud.selected;

  return (
    <ClassicWindow
      title="Predefined Text - Setup"
      icon={<FileText className="w-3.5 h-3.5 text-gray-600" />}
      show={show}
      onClose={onClose}
      windowState={windowState}
      setWindowState={setWindowState}
      minWidth={680}
      minHeight={400}
      toolbar={
        <>
          <CrudToolbar
            onNew={crud.openNew}
            onEdit={() => t && crud.openEdit(t)}
            onDelete={() => crud.remove()}
            onRefresh={crud.refetch}
            canEdit={!!t}
            canDelete={!!t}
            isFetching={crud.isFetching}
            isBusy={crud.isBusy}
          />
          <StatusNote error={crud.error} status={crud.status} />
        </>
      }
      footer={<span>{crud.rows.length} text{crud.rows.length === 1 ? '' : 's'} — inserting text into documents arrives with the document stages</span>}
    >
      <div className="flex flex-1 min-h-0">
        <RecordList
          rows={crud.rows}
          selectedId={t?.id}
          onSelect={crud.select}
          onOpen={crud.openEdit}
          isLoading={crud.isLoading}
          noCompany={crud.noCompany}
          emptyText="No predefined text yet. Click New to add one."
          hiddenColumns={ui.hiddenColumns}
          columns={[
            { header: 'Code', render: (r) => r.code, mono: true },
            { header: 'Name', id: 'name', render: (r) => r.name ?? '' },
            { header: 'Text', render: (r) => <span className="truncate block max-w-[260px]">{r.text}</span> },
            { header: 'Status', render: (r) => <ActiveBadge active={r.isActive} /> },
          ]}
        />
        <DetailPane width={340} title={crud.mode === 'new' ? 'New Predefined Text' : crud.mode === 'edit' ? `Edit — ${t?.code}` : 'Details'}>
          {!isForm && !t && <div className="text-[10.5px] text-gray-400 mt-6 text-center">Select a text, or click New.</div>}
          {!isForm && t && (
            <>
              <FieldRow label="Code">{t.code}</FieldRow>
              {ui.showField('name') && <FieldRow label="Name">{t.name ?? ''}</FieldRow>}
              <FieldRow label="Status"><ActiveBadge active={t.isActive} /></FieldRow>
              <div className="mt-2 p-2 border border-[#e0e0e0] bg-[#fafafa] text-[10.5px] whitespace-pre-wrap">{t.text}</div>
            </>
          )}
          {isForm && (
            <>
              <FieldRow label="Code" required>
                <ClassicInput value={form.code} maxLength={20} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} className="w-full" autoFocus />
              </FieldRow>
              {ui.showField('name') && (
                <FieldRow label="Name">
                  <ClassicInput value={form.name} maxLength={100} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full" />
                </FieldRow>
              )}
              <FieldRow label="Active">
                <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} />
              </FieldRow>
              <div className="text-[10.5px] mb-1">Text <span className="text-red-500">*</span></div>
              <textarea
                value={form.text}
                maxLength={MAX_TEXT}
                onChange={(e) => setForm((f) => ({ ...f, text: e.target.value }))}
                className="w-full h-[160px] border border-[#d4d0c8] p-1 text-[10.5px] outline-none focus:border-orange-400"
              />
              <div className="text-[10px] text-gray-500 text-right">{form.text.length} / {MAX_TEXT}</div>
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
