import React, { useEffect, useState } from 'react';
import { Link2 } from 'lucide-react';
import { useCrudResource } from '../../../hooks/useCrudResource';
import { useUiConfig } from '../../../hooks/useUiConfig';
import {
  referenceFieldLinksApi, REFERENCE_FIELDS, REFERENCE_TARGETS, DOCUMENT_TYPE_LABELS,
  type ReferenceFieldLink, type ReferenceFieldLinkPayload,
} from '../../../api/setup.api';
import { ClassicWindow, CrudToolbar, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicInput, ClassicSel, FieldRow, YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';
import { RecordList, DetailPane, ActiveBadge } from '../../ui/RecordList';

interface Props {
  show: boolean;
  onClose: () => void;
  windowState: WindowState;
  setWindowState: React.Dispatch<React.SetStateAction<WindowState>>;
}

const FIELD_LABELS: Record<string, string> = { reference: 'Reference', ref1: 'Ref. 1', ref2: 'Ref. 2', ref3: 'Ref. 3' };
const SOURCE_TYPES = Object.keys(REFERENCE_FIELDS);
const docLabel = (t: string) => DOCUMENT_TYPE_LABELS[t] ?? t;

const emptyForm = {
  documentType: SOURCE_TYPES[0],
  referenceField: REFERENCE_FIELDS[SOURCE_TYPES[0]][0],
  targetDocumentType: REFERENCE_TARGETS[0] as string,
  description: '',
  isActive: true,
};

export const ReferenceFieldLinksWindow: React.FC<Props> = ({ show, onClose, windowState, setWindowState }) => {
  const ui = useUiConfig('administration.reference_field_links');
  const [form, setForm] = useState(emptyForm);
  const crud = useCrudResource<ReferenceFieldLink, ReferenceFieldLinkPayload>('reference-field-links', referenceFieldLinksApi, {
    label: (l) => `${docLabel(l.documentType)} ${FIELD_LABELS[l.referenceField] ?? l.referenceField}`,
  });

  useEffect(() => {
    if (crud.mode === 'new') setForm(emptyForm);
    else if (crud.mode === 'edit' && crud.selected) {
      const l = crud.selected;
      setForm({
        documentType: l.documentType, referenceField: l.referenceField,
        targetDocumentType: l.targetDocumentType, description: l.description ?? '', isActive: l.isActive,
      });
    }
  }, [crud.mode, crud.selected]);

  const save = () => {
    crud.save({
      documentType: form.documentType,
      referenceField: form.referenceField,
      targetDocumentType: form.targetDocumentType,
      description: form.description.trim() || undefined,
      isActive: form.isActive,
    });
  };

  const isForm = crud.mode === 'new' || crud.mode === 'edit';
  const l = crud.selected;

  return (
    <ClassicWindow
      title="Reference Field Links - Setup"
      icon={<Link2 className="w-3.5 h-3.5 text-gray-600" />}
      show={show}
      onClose={onClose}
      windowState={windowState}
      setWindowState={setWindowState}
      minWidth={720}
      minHeight={400}
      toolbar={
        <>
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
          <StatusNote error={crud.error} status={crud.status} />
        </>
      }
      footer={<span>{crud.rows.length} link{crud.rows.length === 1 ? '' : 's'}</span>}
    >
      <div className="flex flex-1 min-h-0">
        <RecordList
          rows={crud.rows}
          selectedId={l?.id}
          onSelect={crud.select}
          onOpen={crud.openEdit}
          isLoading={crud.isLoading}
          noCompany={crud.noCompany}
          emptyText="No links yet. Click New to make a reference field open the document it names."
          hiddenColumns={ui.hiddenColumns}
          columns={[
            { header: 'Document', render: (r) => docLabel(r.documentType) },
            { header: 'Field', render: (r) => FIELD_LABELS[r.referenceField] ?? r.referenceField },
            { header: 'Opens', render: (r) => docLabel(r.targetDocumentType) },
            { header: 'Description', id: 'description', render: (r) => r.description ?? '' },
            { header: 'Status', render: (r) => <ActiveBadge active={r.isActive} /> },
          ]}
        />
        <DetailPane title={crud.mode === 'new' ? 'New Link' : crud.mode === 'edit' ? 'Edit Link' : 'Details'}>
          {!isForm && !l && <div className="text-[10.5px] text-gray-400 mt-6 text-center">Select a link, or click New.</div>}
          {!isForm && l && (
            <>
              <FieldRow label="Document">{docLabel(l.documentType)}</FieldRow>
              <FieldRow label="Field">{FIELD_LABELS[l.referenceField] ?? l.referenceField}</FieldRow>
              <FieldRow label="Opens">{docLabel(l.targetDocumentType)}</FieldRow>
              {ui.showField('description') && <FieldRow label="Description">{l.description ?? ''}</FieldRow>}
              <FieldRow label="Status"><ActiveBadge active={l.isActive} /></FieldRow>
            </>
          )}
          {isForm && (
            <>
              <FieldRow label="Document" required>
                <ClassicSel
                  value={form.documentType}
                  onChange={(e) => {
                    const documentType = e.target.value;
                    setForm((f) => ({ ...f, documentType, referenceField: REFERENCE_FIELDS[documentType][0] }));
                  }}
                  className="w-full"
                >
                  {SOURCE_TYPES.map((t) => <option key={t} value={t}>{docLabel(t)}</option>)}
                </ClassicSel>
              </FieldRow>
              <FieldRow label="Field" required>
                <ClassicSel value={form.referenceField} onChange={(e) => setForm((f) => ({ ...f, referenceField: e.target.value }))} className="w-full">
                  {REFERENCE_FIELDS[form.documentType].map((k) => <option key={k} value={k}>{FIELD_LABELS[k] ?? k}</option>)}
                </ClassicSel>
              </FieldRow>
              <FieldRow label="Opens" required>
                <ClassicSel value={form.targetDocumentType} onChange={(e) => setForm((f) => ({ ...f, targetDocumentType: e.target.value }))} className="w-full">
                  {REFERENCE_TARGETS.map((t) => <option key={t} value={t}>{docLabel(t)}</option>)}
                </ClassicSel>
              </FieldRow>
              {ui.showField('description') && (
                <FieldRow label="Description">
                  <ClassicInput value={form.description} maxLength={200} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="w-full" />
                </FieldRow>
              )}
              <FieldRow label="Active">
                <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} />
              </FieldRow>
              <div className="text-[10px] text-gray-500 mt-1">
                The field's value is matched against the number of the document it opens. Each field can have one link.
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
