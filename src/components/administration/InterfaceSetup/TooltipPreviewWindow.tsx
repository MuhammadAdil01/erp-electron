import React, { useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../../context/AuthContext';
import { settingsApi } from '../../../api/administration.api';
import { ClassicWindow, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicInput, FieldRow, YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';

interface Props {
  show: boolean;
  onClose: () => void;
  windowState: WindowState;
  setWindowState: React.Dispatch<React.SetStateAction<WindowState>>;
}

/** The preview draws its own tooltip, so it shows the choice before it is saved. */
const SampleField: React.FC<{ tooltips: boolean }> = ({ tooltips }) => {
  const [hover, setHover] = useState(false);
  return (
    <div className="relative inline-block" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <ClassicInput value="C20000" readOnly className="w-[160px]" />
      {tooltips && hover && (
        <div className="absolute left-0 top-[22px] z-20 bg-[#ffffe1] border border-gray-500 shadow px-1.5 py-0.5 text-[10px] whitespace-nowrap">
          Customer code — the business partner this document is for
        </div>
      )}
    </div>
  );
};

export const TooltipPreviewWindow: React.FC<Props> = ({ show, onClose, windowState, setWindowState }) => {
  const { activeCompanyId } = useAuth();
  const qc = useQueryClient();
  const [edited, setEdited] = useState<boolean | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const display = useQuery({
    queryKey: ['settings-group', activeCompanyId, 'display'],
    queryFn: () => settingsApi.getGroup('display'),
    enabled: show && !!activeCompanyId,
  });
  const stored = display.data?.showTooltips !== false;
  const value = edited ?? stored;

  const saveMut = useMutation({
    mutationFn: () => settingsApi.saveGroup('display', { showTooltips: value }),
    onSuccess: () => {
      setEdited(null);
      setError('');
      setStatus(value ? 'Tooltips are on for everyone in this company.' : 'Tooltips are off for everyone in this company.');
      void qc.invalidateQueries({ queryKey: ['settings-group', activeCompanyId, 'display'] });
    },
    onError: (e: Error) => { setStatus(''); setError(e.message); },
  });

  return (
    <ClassicWindow
      title="Tooltip Preview - Setup"
      icon={<MessageSquare className="w-3.5 h-3.5 text-gray-600" />}
      show={show}
      onClose={onClose}
      windowState={windowState}
      setWindowState={setWindowState}
      minWidth={460}
      minHeight={260}
      toolbar={<StatusNote error={error || (display.error as Error | null)?.message} status={status} />}
      footer={<span>A company setting, under Display in General Settings.</span>}
    >
      <div className="flex-1 min-h-0 overflow-auto bg-white p-3">
        {!activeCompanyId ? (
          <div className="text-[10.5px] text-gray-400">Choose a company first.</div>
        ) : (
          <>
            <label className="flex items-center gap-2 text-[11px] cursor-pointer">
              <input
                type="checkbox"
                checked={value}
                disabled={display.isLoading || saveMut.isPending}
                onChange={(e) => { setStatus(''); setEdited(e.target.checked); }}
              />
              Show tooltips when the pointer rests on a field or button
            </label>

            <div className="text-[10.5px] font-bold mt-4 mb-1">Preview</div>
            <div className="border border-[#d4d0c8] bg-[#fafafa] p-3 pb-8">
              <FieldRow label="Customer">
                <SampleField tooltips={value} />
              </FieldRow>
              <div className="text-[10px] text-gray-500 mt-1">Rest the pointer on the field.</div>
            </div>

            <div className="flex gap-2 mt-3">
              <YellowBtn onClick={() => saveMut.mutate()} disabled={edited === null || edited === stored || saveMut.isPending}>
                {saveMut.isPending ? 'Saving…' : 'Update'}
              </YellowBtn>
              <GreyBtn onClick={() => { setEdited(null); setStatus(''); setError(''); }} disabled={edited === null}>
                Cancel
              </GreyBtn>
            </div>
          </>
        )}
      </div>
    </ClassicWindow>
  );
};
