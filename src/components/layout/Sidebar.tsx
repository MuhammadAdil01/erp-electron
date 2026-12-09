import React, { useMemo, useState } from 'react';
import { Folder, BarChart2 } from 'lucide-react';
import {
  modulesData, cockpitData, widgetGallery, cockpitHeaderIcon, galleryHeaderIcon,
  type MenuSubItem,
} from './SidebarNav/menuData';
import { visibleMenu } from './SidebarNav/menuVisibility';
import { WindowType } from '../../types/window';
import { useMenuAccess, useMenuLayout } from '../../hooks/useMenu';
import { useCockpit } from '../../hooks/useCockpit';

interface SidebarProps {
  onOpen: (type: WindowType, title?: string) => void;
}

const LeafIcon: React.FC<{ isFolder: boolean }> = ({ isFolder }) => (
  <div className={`w-[14px] h-[14px] flex items-center justify-center rounded-[1px] shrink-0 shadow-sm border border-black/10
    ${isFolder ? 'bg-[#f39c12]' : 'bg-[#7f8c8d]'}`}>
    {isFolder
      ? <Folder className="w-[10px] h-[10px] text-white" />
      : <BarChart2 className="w-[10px] h-[10px] text-white" />}
  </div>
);

const TreeItem: React.FC<{
  item: MenuSubItem;
  depth?: number;
  onOpen: (type: WindowType, title?: string) => void;
}> = ({ item, depth = 0, onOpen }) => {
  const [expanded, setExpanded] = useState(false);
  const isFolder = !!item.subItems?.length;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isFolder) setExpanded((v) => !v);
    else if (item.window) onOpen(item.window, item.title);
  };

  const pl = depth === 0 ? 'pl-2' : depth === 1 ? 'pl-5' : 'pl-4';

  return (
    <div>
      <div
        onClick={handleClick}
        data-menu-id={item.id}
        className={`flex items-center gap-2 group cursor-pointer hover:bg-[#ffed99]/30 py-0.5 ${pl} pr-1 rounded-sm`}
      >
        <div className="w-[14px] h-[14px] flex items-center justify-center shrink-0">
          {item.icon
            ? <div className="w-[14px] h-[14px] flex items-center justify-center">{item.icon}</div>
            : <LeafIcon isFolder={isFolder} />}
        </div>
        <span className={`text-[#333333] text-[10.5px] leading-tight group-hover:underline
          ${isFolder || expanded ? 'font-bold' : 'font-medium'}`}>
          {item.name}
        </span>
      </div>

      {isFolder && expanded && (
        <div className="pl-4 flex flex-col py-0.5 border-l border-dotted border-gray-400 ml-[9px] mt-0.5">
          {item.subItems!.map((child) => (
            <TreeItem key={child.id} item={child} depth={depth + 1} onOpen={onOpen} />
          ))}
        </div>
      )}
    </div>
  );
};

const CockpitRow: React.FC<{
  name: string;
  icon?: React.ReactNode;
  depth?: number;
  header?: boolean;
  highlighted?: boolean;
  title?: string;
  onClick?: () => void;
}> = ({ name, icon, depth = 0, header, highlighted, title, onClick }) => {
  const pl = depth === 0 ? 'pl-3' : depth === 1 ? 'pl-7' : 'pl-10';
  return (
    <div
      onClick={onClick}
      title={title}
      className={`flex items-center gap-2 h-[28px] border-b border-[#d4d4d4] transition-colors
        ${onClick ? 'cursor-pointer' : ''}
        ${highlighted ? 'bg-[#ffb700] hover:bg-[#ffa000]' : header ? 'bg-[#d8d8d8]' : 'bg-[#e1e1e1] hover:bg-[#d8d8d8]'}`}
    >
      <div className={`flex items-center justify-center ${pl}`}>{icon}</div>
      <span className={`text-[11px] text-[#333] leading-none whitespace-nowrap ${header || highlighted ? 'font-bold' : 'font-medium'}`}>
        {name}
      </span>
    </div>
  );
};

const CockpitItem: React.FC<{
  item: MenuSubItem;
  onOpen: (type: WindowType, title?: string) => void;
  depth?: number;
}> = ({ item, onOpen, depth = 0 }) => {
  const [expanded, setExpanded] = useState(false);
  const isFolder = !!item.subItems?.length;
  return (
    <div className="flex flex-col">
      <CockpitRow
        name={item.name}
        icon={item.icon}
        depth={depth}
        highlighted={item.isHighlighted}
        onClick={() => {
          if (isFolder) setExpanded((v) => !v);
          else if (item.window) onOpen(item.window, item.title);
        }}
      />
      {isFolder && expanded && item.subItems!.map((sub) => (
        <CockpitItem key={sub.id} item={sub} onOpen={onOpen} depth={depth + 1} />
      ))}
    </div>
  );
};

const TABS = ['My Cockpit', 'Modules'] as const;

export const Sidebar: React.FC<SidebarProps> = ({ onOpen }) => {
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]>('Modules');
  const access = useMenuAccess();
  const layout = useMenuLayout();
  const cockpit = useCockpit();

  const menu = useMemo(() => visibleMenu(modulesData, access, layout), [access, layout]);
  const cockpits = useMemo(() => visibleMenu(cockpitData, access), [access]);

  return (
    <div className="flex border-r border-[#d4d0c8] relative z-[1000]">
      <div className="w-[28px] bg-[#d1d1d1] flex flex-col border-r border-[#d4d0c8] z-50 shrink-0">
        {TABS.map((tab) => (
          <div
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`w-full py-6 flex items-center justify-center cursor-pointer border-b border-[#d4d0c8] relative transition-colors
              ${activeTab === tab ? 'bg-[#ffed99]' : 'bg-[#e0e0e0] hover:bg-[#d8d8d8]'}`}
          >
            <span className="[writing-mode:vertical-rl] rotate-180 text-[10px] font-bold text-gray-700 whitespace-nowrap">{tab}</span>
            {activeTab === tab && <div className="absolute right-0 top-0 bottom-0 w-1 bg-orange-400" />}
          </div>
        ))}
        <div className="flex-1 bg-[#d1d1d1]" />
      </div>

      <div className="w-[240px] bg-[#f0f0f0] flex flex-col border-r border-[#d4d0c8] select-none shadow-inner overflow-hidden">
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {activeTab === 'Modules' ? (
            <div className="flex flex-col p-1">
              {menu.map((module) => (
                <TreeItem key={module.id} item={module} depth={0} onOpen={onOpen} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col bg-[#e1e1e1] h-full overflow-y-auto">
              <CockpitRow name="My Cockpit" icon={cockpitHeaderIcon} header />
              {cockpits.map((item) => (
                <CockpitItem key={item.id} item={item} onOpen={onOpen} />
              ))}
              <CockpitRow name="Widget Gallery" icon={galleryHeaderIcon} header />
              {widgetGallery.map((widget) => (
                <CockpitRow
                  key={widget.kind}
                  name={widget.name}
                  icon={widget.icon}
                  depth={1}
                  title="Add to My Cockpit"
                  onClick={() => cockpit.add(widget.kind)}
                />
              ))}
              {cockpit.isFull && (
                <div className="px-3 py-1 text-[10px] text-amber-800 bg-amber-50 border-b border-amber-200">
                  My Cockpit is full. Remove a widget to add another.
                </div>
              )}
              {cockpit.error && (
                <div className="px-3 py-1 text-[10px] text-red-700 bg-red-50 border-b border-red-200">{cockpit.error}</div>
              )}
              <div className="flex-1 bg-[#e1e1e1]" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
