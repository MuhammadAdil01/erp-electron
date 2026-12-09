import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import type { LayoutAlign, LayoutBlock } from '../../../api/setup.api';
import { ClassicInput, ClassicSel, FieldRow, GreyBtn, cn } from '../../ui/ClassicERPUI';
import {
  BLOCK_TYPES, LAYOUT_FIELD_LABELS, MAX_LABEL, MAX_TEXT, describeBlock, formatColumns, move, newBlock, parseColumns,
} from './layoutEditing';

const ALIGNS: { value: LayoutAlign; label: string }[] = [
  { value: 'left', label: 'Left' }, { value: 'center', label: 'Centre' }, { value: 'right', label: 'Right' },
];
const FIELD_OPTIONS = Object.entries(LAYOUT_FIELD_LABELS);

const FieldSelect: React.FC<{ value: string; onChange: (v: string) => void; className?: string }> = ({ value, onChange, className }) => (
  <ClassicSel value={value} onChange={(e) => onChange(e.target.value)} className={className ?? 'w-full'}>
    {FIELD_OPTIONS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
  </ClassicSel>
);

const AlignSelect: React.FC<{ value: LayoutAlign | undefined; onChange: (v: LayoutAlign) => void }> = ({ value, onChange }) => (
  <ClassicSel value={value ?? 'left'} onChange={(e) => onChange(e.target.value as LayoutAlign)} className="w-[100px]">
    {ALIGNS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
  </ClassicSel>
);

/** The options of one block. */
const BlockOptions: React.FC<{ block: LayoutBlock; onChange: (b: LayoutBlock) => void }> = ({ block, onChange }) => {
  const [columnsText, setColumnsText] = useState(block.type === 'lines' ? formatColumns(block.columns) : '');
  const [columnsError, setColumnsError] = useState('');

  switch (block.type) {
    case 'heading': {
      const fromField = block.field !== undefined;
      return (
        <>
          <FieldRow label="Shows">
            <ClassicSel
              value={fromField ? 'field' : 'text'}
              onChange={(e) => onChange(e.target.value === 'field'
                ? { type: 'heading', field: 'title', align: block.align }
                : { type: 'heading', text: 'Heading', align: block.align })}
              className="w-full"
            >
              <option value="field">A document field</option>
              <option value="text">Fixed text</option>
            </ClassicSel>
          </FieldRow>
          {fromField ? (
            <FieldRow label="Field"><FieldSelect value={block.field ?? 'title'} onChange={(field) => onChange({ ...block, field })} /></FieldRow>
          ) : (
            <FieldRow label="Text">
              <ClassicInput value={block.text ?? ''} maxLength={MAX_TEXT} onChange={(e) => onChange({ ...block, text: e.target.value })} className="w-full" />
            </FieldRow>
          )}
          <FieldRow label="Align"><AlignSelect value={block.align} onChange={(align) => onChange({ ...block, align })} /></FieldRow>
        </>
      );
    }
    case 'fields':
      return (
        <>
          <FieldRow label="Columns">
            <ClassicSel value={String(block.columns ?? 1)} onChange={(e) => onChange({ ...block, columns: Number(e.target.value) as 1 | 2 })} className="w-[100px]">
              <option value="1">One</option>
              <option value="2">Two</option>
            </ClassicSel>
          </FieldRow>
          {block.items.map((item, i) => (
            <div key={i} className="flex items-center gap-1 mb-1">
              <ClassicInput
                value={item.label} maxLength={MAX_LABEL} placeholder="Label"
                onChange={(e) => onChange({ ...block, items: block.items.map((it, j) => (j === i ? { ...it, label: e.target.value } : it)) })}
                className="w-[120px]"
              />
              <FieldSelect
                value={item.field}
                onChange={(field) => onChange({ ...block, items: block.items.map((it, j) => (j === i ? { ...it, field } : it)) })}
                className="flex-1"
              />
              <button
                type="button" title="Remove this field" disabled={block.items.length === 1}
                onClick={() => onChange({ ...block, items: block.items.filter((_, j) => j !== i) })}
                className="text-gray-500 hover:text-red-700 disabled:opacity-30"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
          <GreyBtn
            onClick={() => onChange({ ...block, items: [...block.items, { label: 'Label', field: 'number' }] })}
            disabled={block.items.length >= 40}
          >
            Add field
          </GreyBtn>
        </>
      );
    case 'lines':
      return (
        <>
          <FieldRow label="Header row">
            <input type="checkbox" checked={block.showHeader !== false} onChange={(e) => onChange({ ...block, showHeader: e.target.checked })} />
          </FieldRow>
          <FieldRow label="Columns">
            <ClassicInput
              value={columnsText} placeholder="All, or e.g. 1, 2, 4"
              onChange={(e) => {
                setColumnsText(e.target.value);
                const parsed = parseColumns(e.target.value);
                setColumnsError(parsed.error ?? '');
                if (!parsed.error) {
                  onChange({
                    type: 'lines',
                    ...(block.showHeader !== undefined ? { showHeader: block.showHeader } : {}),
                    ...(parsed.columns ? { columns: parsed.columns } : {}),
                  });
                }
              }}
              className="w-full"
            />
          </FieldRow>
          {columnsError && <div className="text-[9.5px] text-red-700">{columnsError}</div>}
          <div className="text-[9.5px] text-gray-500">Column 1 is the document's first line column.</div>
        </>
      );
    case 'text':
      return (
        <>
          <FieldRow label="Text">
            <textarea
              value={block.text} maxLength={MAX_TEXT}
              onChange={(e) => onChange({ ...block, text: e.target.value })}
              className="w-full h-16 border border-[#d4d0c8] px-1 text-[10.5px] outline-none focus:border-orange-400 resize-none"
            />
          </FieldRow>
          <FieldRow label="Align"><AlignSelect value={block.align} onChange={(align) => onChange({ ...block, align })} /></FieldRow>
        </>
      );
    case 'spacer':
      return (
        <FieldRow label="Height (mm)">
          <ClassicInput
            type="number" min={1} max={100} value={block.heightMm}
            onChange={(e) => onChange({ ...block, heightMm: Math.min(100, Math.max(1, Math.round(Number(e.target.value) || 1))) })}
            className="w-[80px] text-right"
          />
        </FieldRow>
      );
    default:
      return <div className="text-[10px] text-gray-500">This block has no options.</div>;
  }
};

/** The ordered block list of a layout, with the selected block's options below it. */
export const LayoutBlockEditor: React.FC<{ blocks: LayoutBlock[]; onChange: (blocks: LayoutBlock[]) => void }> = ({ blocks, onChange }) => {
  const [selected, setSelected] = useState(0);
  const [addType, setAddType] = useState<LayoutBlock['type']>('text');
  const current = blocks[selected];

  return (
    <div>
      <div className="border border-[#d4d0c8] max-h-[170px] overflow-auto bg-white">
        {blocks.length === 0 && <div className="text-[10px] text-gray-400 p-2">No blocks. The printout would be empty.</div>}
        {blocks.map((b, i) => (
          <div
            key={i}
            onClick={() => setSelected(i)}
            className={cn('flex items-center gap-1 px-1.5 py-0.5 text-[10.5px] border-b border-[#f0f0f0] cursor-default',
              i === selected ? 'bg-[#ffed99]' : 'hover:bg-blue-50/60')}
          >
            <span className="flex-1 truncate">{i + 1}. {describeBlock(b)}</span>
            <button type="button" title="Move up" onClick={(e) => { e.stopPropagation(); onChange(move(blocks, i, i - 1)); setSelected(Math.max(0, i - 1)); }}>
              <ArrowUp className="w-3 h-3 text-gray-500" />
            </button>
            <button type="button" title="Move down" onClick={(e) => { e.stopPropagation(); onChange(move(blocks, i, i + 1)); setSelected(Math.min(blocks.length - 1, i + 1)); }}>
              <ArrowDown className="w-3 h-3 text-gray-500" />
            </button>
            <button
              type="button" title="Remove"
              onClick={(e) => { e.stopPropagation(); onChange(blocks.filter((_, j) => j !== i)); setSelected(Math.max(0, Math.min(selected, blocks.length - 2))); }}
            >
              <Trash2 className="w-3 h-3 text-gray-500 hover:text-red-700" />
            </button>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-1 mt-1">
        <ClassicSel value={addType} onChange={(e) => setAddType(e.target.value as LayoutBlock['type'])} className="w-[140px]">
          {BLOCK_TYPES.map((t) => <option key={t.type} value={t.type}>{t.label}</option>)}
        </ClassicSel>
        <GreyBtn
          onClick={() => { onChange([...blocks, newBlock(addType)]); setSelected(blocks.length); }}
          disabled={blocks.length >= 100}
        >
          Add block
        </GreyBtn>
      </div>
      {current && (
        <div className="mt-2 border-t border-[#d4d0c8] pt-2">
          <div className="text-[10.5px] font-bold mb-1">Block {selected + 1}</div>
          <BlockOptions
            key={`${selected}-${current.type}`}
            block={current}
            onChange={(b) => onChange(blocks.map((x, j) => (j === selected ? b : x)))}
          />
        </div>
      )}
    </div>
  );
};
