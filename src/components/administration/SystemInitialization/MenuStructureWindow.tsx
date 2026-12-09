import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ListTree, ChevronDown, ChevronRight, ArrowUp, ArrowDown } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useMenuAccess, useMenuLayout, menuLayoutKey } from '../../../hooks/useMenu';
import { meApi } from '../../../api/me.api';
import { modulesData } from '../../layout/SidebarNav/menuData';
import {
  applyOrder, moveInOrder, pathToWindow, visibleMenu, type MenuLayout, type MenuSubItem,
} from '../../layout/SidebarNav/menuVisibility';
import { ClassicWindow, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';

interface Props {
  windowState: WindowState;
  onClose: () => void;
  onUpdateState: (s: Partial<WindowState>) => void;
  onFocus: () => void;
}

type Order = Record<string, string[]>;
const toOrder = (layout: MenuLayout): Order =>
  Object.fromEntries(Object.entries(layout.order ?? {}).map(([k, v]) => [k, [...v]]));

export const MenuStructureWindow: React.FC<Props> = ({ windowState, onClose, onUpdateState, onFocus }) => {
  const { user, activeCompanyId } = useAuth();
  const qc = useQueryClient();
  const access = useMenuAccess();
  const saved = useMenuLayout();
  const tree = useMemo(() => visibleMenu(modulesData, access), [access]);
  const locked = useMemo(() => new Set(pathToWindow(modulesData, 'menuStructure')), []);

  const [hidden, setHidden] = useState<Set<string>>(() => new Set(saved.hidden));
  const [order, setOrder] = useState<Order>(() => toOrder(saved));
  const [dirty, setDirty] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    if (dirty) return;
    setHidden(new Set(saved.hidden));
    setOrder(toOrder(saved));
  }, [saved, dirty]);

  const key = menuLayoutKey(activeCompanyId, user?.id);
  const failed = (e: unknown) => { setStatus(''); setError(e instanceof Error ? e.message : 'Could not save your menu.'); };

  const save = useMutation({
    mutationFn: () => meApi.savePreference<MenuLayout>('menuStructure', { hidden: [...hidden], order }),
    onSuccess: (value) => {
      qc.setQueryData(key, value);
      setDirty(false);
      setError('');
      setStatus('Saved. Your menu has been updated.');
    },
    onError: failed,
  });
  const reset = useMutation({
    mutationFn: () => meApi.resetPreference('menuStructure'),
    onSuccess: () => {
      qc.setQueryData(key, null);
      setHidden(new Set());
      setOrder({});
      setDirty(false);
      setError('');
      setStatus('Your menu is back to the standard layout.');
    },
    onError: failed,
  });
  const busy = save.isPending || reset.isPending;

  const toggleShown = (id: string) => {
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
    setDirty(true);
    setStatus('');
  };
  const move = (parentId: string, siblings: string[], id: string, delta: -1 | 1) => {
    setOrder((o) => ({ ...o, [parentId]: moveInOrder(siblings, id, delta) }));
    setDirty(true);
    setStatus('');
  };
  const toggleOpen = (id: string) => setExpanded((s) => {
    const next = new Set(s);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const rows = (items: MenuSubItem[], parentId: string, depth: number, parentHidden: boolean): React.ReactNode[] => {
    const sorted = applyOrder(items, order[parentId]);
    const ids = sorted.map((i) => i.id);
    return sorted.flatMap((item, idx) => {
      const isHidden = hidden.has(item.id) && !locked.has(item.id);
      const open = expanded.has(item.id);
      const row = (
        <tr key={item.id} className={`border-b border-gray-100 ${parentHidden || isHidden ? 'text-gray-400' : ''}`}>
          <td className="py-[1px]" style={{ paddingLeft: depth * 16 + 4 }}>
            <span className="inline-flex items-center gap-1">
              {item.subItems ? (
                <button type="button" onClick={() => toggleOpen(item.id)} className="w-3">
                  {open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                </button>
              ) : <span className="w-3" />}
              <span className={item.subItems ? 'font-bold' : ''}>{item.name}</span>
            </span>
          </td>
          <td className="text-center">
            <input
              type="checkbox"
              checked={!isHidden}
              disabled={locked.has(item.id) || parentHidden || busy}
              title={locked.has(item.id) ? 'Always shown: it is the way back to this window.' : undefined}
              onChange={() => toggleShown(item.id)}
            />
          </td>
          <td className="text-center whitespace-nowrap">
            <button type="button" title="Move up" disabled={idx === 0 || busy} onClick={() => move(parentId, ids, item.id, -1)} className="text-gray-600 hover:text-black disabled:opacity-25">
              <ArrowUp className="w-3 h-3" />
            </button>
            <button type="button" title="Move down" disabled={idx === sorted.length - 1 || busy} onClick={() => move(parentId, ids, item.id, 1)} className="text-gray-600 hover:text-black disabled:opacity-25 ml-1">
              <ArrowDown className="w-3 h-3" />
            </button>
          </td>
        </tr>
      );
      return open && item.subItems
        ? [row, ...rows(item.subItems, item.id, depth + 1, parentHidden || isHidden)]
        : [row];
    });
  };

  return (
    <ClassicWindow
      title="Menu Structure"
      icon={<ListTree className="w-3.5 h-3.5 text-gray-600" />}
      windowState={windowState}
      onClose={onClose}
      onUpdateState={onUpdateState}
      onFocus={onFocus}
      minWidth={480}
      minHeight={420}
      toolbar={<StatusNote error={error} status={status} />}
      footer={<span>Changes only your own menu. It lists what you may open; nothing here can show more.</span>}
    >
      <div className="flex flex-col flex-1 min-h-0 p-2 gap-2">
        <div className="flex-1 min-h-0 overflow-auto border border-[#d4d0c8] bg-white">
          <table className="w-full text-[10.5px] border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#f0f0f0] border-b border-[#d4d0c8] text-left">
                <th className="px-2 py-1">Menu</th>
                <th className="px-1 py-1 w-[50px] text-center">Show</th>
                <th className="px-1 py-1 w-[60px] text-center">Order</th>
              </tr>
            </thead>
            <tbody>
              {tree.length === 0 && <tr><td colSpan={3} className="p-2 text-gray-400">There is nothing in your menu yet.</td></tr>}
              {rows(tree, '', 0, false)}
            </tbody>
          </table>
        </div>
        <div className="flex gap-2">
          <YellowBtn onClick={() => save.mutate()} disabled={busy || !dirty}>{save.isPending ? 'Saving…' : 'Update'}</YellowBtn>
          <GreyBtn onClick={() => { setDirty(false); setHidden(new Set(saved.hidden)); setOrder(toOrder(saved)); setStatus(''); }} disabled={busy || !dirty}>
            Undo Changes
          </GreyBtn>
          <GreyBtn onClick={() => window.confirm('Go back to the standard menu? Your hidden items and order are cleared.') && reset.mutate()} disabled={busy}>
            Restore Standard
          </GreyBtn>
        </div>
      </div>
    </ClassicWindow>
  );
};
