import React, { useMemo, useState } from 'react';
import { Copy } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../../context/AuthContext';
import { printLayoutsApi, PRINTABLE_DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS } from '../../../api/setup.api';
import { ClassicWindow, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicInput, ClassicSel, FieldRow, YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';
import { RecordList } from '../../ui/RecordList';

interface Props {
  windowState: WindowState;
  onClose: () => void;
  onUpdateState: (s: Partial<WindowState>) => void;
  onFocus: () => void;
}

const docLabel = (t: string) => DOCUMENT_TYPE_LABELS[t] ?? t;

export const DuplicateLayoutTemplateWindow: React.FC<Props> = ({ windowState, onClose, onUpdateState, onFocus }) => {
  const { activeCompanyId } = useAuth();
  const qc = useQueryClient();
  const [sourceType, setSourceType] = useState<string>(PRINTABLE_DOCUMENT_TYPES[0]);
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [targetType, setTargetType] = useState<string>(PRINTABLE_DOCUMENT_TYPES[0]);
  const [name, setName] = useState('');
  const [note, setNote] = useState({ error: '', status: '' });

  const layouts = useQuery({
    queryKey: ['print-layouts', activeCompanyId, null],
    queryFn: () => printLayoutsApi.getAll(),
    enabled: !!activeCompanyId,
  });
  const sources = useMemo(() => (layouts.data ?? []).filter((l) => l.documentType === sourceType), [layouts.data, sourceType]);
  const source = sources.find((l) => l.id === sourceId) ?? null;

  const duplicate = useMutation({
    mutationFn: () => printLayoutsApi.duplicate(source!.id, name.trim(), targetType),
    onSuccess: (row) => {
      setNote({ error: '', status: `Copied as "${row.name}" for ${docLabel(row.documentType)}.` });
      setName('');
      void qc.invalidateQueries({ queryKey: ['print-layouts'] });
    },
    onError: (e: Error) => setNote({ error: e.message, status: '' }),
  });

  const pick = (id: string) => {
    const l = sources.find((x) => x.id === id);
    setSourceId(id);
    setNote({ error: '', status: '' });
    if (l && !name) setName(`${l.name} (copy)`.slice(0, 100));
  };

  return (
    <ClassicWindow
      title="Duplicate Layout Template"
      icon={<Copy className="w-3.5 h-3.5 text-gray-600" />}
      windowState={windowState}
      onClose={onClose}
      onUpdateState={onUpdateState}
      onFocus={onFocus}
      minWidth={620}
      minHeight={400}
      toolbar={<StatusNote error={note.error || (layouts.error as Error | null)?.message} status={note.status} />}
      footer={<span>The copy keeps the source's blocks, page setup and required authorization. It is never a default.</span>}
    >
      <div className="flex flex-1 min-h-0">
        <div className="flex flex-col flex-1 min-w-0">
          <div className="p-2 border-b border-[#d4d0c8] bg-white">
            <FieldRow label="Source type">
              <ClassicSel value={sourceType} onChange={(e) => { setSourceType(e.target.value); setSourceId(null); }} className="w-[180px]">
                {PRINTABLE_DOCUMENT_TYPES.map((t) => <option key={t} value={t}>{docLabel(t)}</option>)}
              </ClassicSel>
            </FieldRow>
          </div>
          <RecordList
            rows={sources}
            selectedId={sourceId}
            onSelect={(l) => pick(l.id)}
            isLoading={layouts.isLoading}
            noCompany={!activeCompanyId}
            emptyText="No layouts for this document type yet. Design one in Report and Layout Manager."
            columns={[
              { header: 'Layout', render: (l) => l.name },
              { header: 'Company Default', align: 'center', render: (l) => (l.isDefault ? 'Yes' : '') },
            ]}
          />
        </div>
        <div className="w-[280px] shrink-0 border-l border-[#d4d0c8] bg-white p-3">
          <div className="text-[10.5px] font-bold mb-2">Copy To</div>
          <FieldRow label="Document type">
            <ClassicSel value={targetType} onChange={(e) => setTargetType(e.target.value)} className="w-full">
              {PRINTABLE_DOCUMENT_TYPES.map((t) => <option key={t} value={t}>{docLabel(t)}</option>)}
            </ClassicSel>
          </FieldRow>
          <FieldRow label="Name" required>
            <ClassicInput value={name} maxLength={100} onChange={(e) => setName(e.target.value)} className="w-full" />
          </FieldRow>
          {source && targetType !== source.documentType && (
            <div className="text-[10px] text-gray-500 mt-1">
              Line columns are picked by position, so check the copy's Document Lines block against {docLabel(targetType)}.
            </div>
          )}
          <div className="flex gap-2 mt-3">
            <YellowBtn onClick={() => duplicate.mutate()} disabled={!source || !name.trim() || duplicate.isPending}>
              {duplicate.isPending ? 'Copying…' : 'Duplicate'}
            </YellowBtn>
            <GreyBtn onClick={onClose}>Close</GreyBtn>
          </div>
        </div>
      </div>
    </ClassicWindow>
  );
};
