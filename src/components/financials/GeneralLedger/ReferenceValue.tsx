import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { referenceFieldLinksApi, DOCUMENT_TYPE_LABELS, type ResolvedReference } from '../../../api/setup.api';
import { formatAppDate } from '../../../utils/dateFormatter';

interface Props {
  label: string;
  documentType: string;
  field: string;
  value: string | null | undefined;
  /** Opens a match in this window when it is a document of the same type. */
  onOpenSameType: (id: string) => void;
}

/**
 * A document's reference field, with the arrow that follows it to the
 * document it names, as set up in Reference Field Links.
 */
export const ReferenceValue: React.FC<Props> = ({ label, documentType, field, value, onOpenSameType }) => {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ResolvedReference | null>(null);
  const [error, setError] = useState('');

  const follow = async () => {
    if (!value) return;
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const resolved = await referenceFieldLinksApi.resolve(documentType, field, value);
      const only = resolved.matches.length === 1 ? resolved.matches[0] : null;
      if (only && only.documentType === documentType) onOpenSameType(only.id);
      else setResult(resolved);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <span className="text-gray-500">{label}</span>
      <div className="flex items-center gap-1">
        <span>{value || '—'}</span>
        {value && (
          <button
            type="button"
            onClick={follow}
            disabled={busy}
            title="Open the linked document"
            className="text-[#f39c12] hover:text-[#c27c0e] disabled:opacity-50"
          >
            <ArrowRight className="w-3 h-3" />
          </button>
        )}
      </div>
      {error && <div className="text-[9.5px] text-red-700">{error}</div>}
      {result && !result.link && (
        <div className="text-[9.5px] text-gray-500">No link is set up for this field in Reference Field Links.</div>
      )}
      {result?.link && result.matches.length === 0 && (
        <div className="text-[9.5px] text-gray-500">
          No {DOCUMENT_TYPE_LABELS[result.link.targetDocumentType] ?? result.link.targetDocumentType} numbered {value}.
        </div>
      )}
      {result?.link && result.matches.length > 0 && (
        <div className="text-[9.5px] text-gray-600">
          {result.matches.map((m) => (
            <div key={m.id}>
              {m.documentType === documentType ? (
                <button type="button" className="underline text-blue-700" onClick={() => onOpenSameType(m.id)}>
                  {m.number}
                </button>
              ) : (
                <span>{DOCUMENT_TYPE_LABELS[m.documentType] ?? m.documentType} {m.number}</span>
              )}{' '}
              · {formatAppDate(m.postingDate)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
