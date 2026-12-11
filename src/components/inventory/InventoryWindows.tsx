import React, { useEffect } from 'react';
import { Info } from 'lucide-react';
import { ClassicWindow } from '../ui/ClassicWindow';
import { useInventoryWindows, type InventoryScreenId, type InventoryWindow } from './inventoryStore';
import { ItemMasterDataScreen } from './screens/ItemMasterData';
import { PropertiesDialog } from './screens/PropertiesDialog';
import {
  DocumentPrintingScreen, SerialBatchManagementScreen, SerialNumberDetailsScreen,
  BatchDetailsScreen, InventoryValuationMethodScreen,
} from './screens/SelectionScreens';
import { AlternativeItemsScreen, BpCatalogNumbersScreen, GlobalUpdateBpCatalogScreen } from './screens/CatalogScreens';
import { SetupWindow } from './screens/SetupWindows';
import type { SetupResource } from '../../api/inventory-setup.api';
import { SapBtn } from './ui';

/** Smallest size each window may be resized to. */
const MIN: Partial<Record<InventoryScreenId, [number, number]>> = {
  itemMasterData: [900, 560],
  documentPrinting: [520, 600],
  globalUpdateBpCatalog: [700, 330],
  notInGuidelines: [360, 160],
};

const NotInGuidelines: React.FC<{ name: string; close: () => void }> = ({ name, close }) => (
  <div className="flex flex-col h-full bg-[#f7f7f7] p-4">
    <div className="flex gap-3 items-start">
      <Info className="w-5 h-5 text-[#3a7bd5] shrink-0" />
      <p className="text-[11px] text-[#333] leading-4">
        <b>{name}</b> is not available yet. It will be added in a later stage of the Inventory module.
      </p>
    </div>
    <div className="flex-1" />
    <div><SapBtn primary onClick={close}>OK</SapBtn></div>
  </div>
);

const renderScreen = (w: InventoryWindow, close: () => void) => {
  if (w.id.startsWith('setup-')) {
    return <SetupWindow resource={w.id.slice(6) as SetupResource} close={close} />;
  }
  switch (w.id) {
    case 'itemMasterData':           return <ItemMasterDataScreen close={close} />;
    case 'documentPrinting':         return <DocumentPrintingScreen close={close} />;
    case 'serialNumberManagement':   return <SerialBatchManagementScreen kind="serial" close={close} />;
    case 'serialNumberDetails':      return <SerialNumberDetailsScreen close={close} />;
    case 'batchManagement':          return <SerialBatchManagementScreen kind="batch" close={close} />;
    case 'batchDetails':             return <BatchDetailsScreen close={close} />;
    case 'alternativeItems':         return <AlternativeItemsScreen close={close} />;
    case 'bpCatalogNumbers':         return <BpCatalogNumbersScreen close={close} />;
    case 'globalUpdateBpCatalog':    return <GlobalUpdateBpCatalogScreen close={close} />;
    case 'inventoryValuationMethod': return <InventoryValuationMethodScreen close={close} />;
    case 'bpProperties':             return <PropertiesDialog kind="bp" close={close} />;
    case 'itemProperties':           return <PropertiesDialog kind="item" close={close} />;
    case 'notInGuidelines':          return <NotInGuidelines name={w.title} close={close} />;
  }
};

/**
 * Renders every open Inventory window inside the workspace. `nextZ` comes from
 * the workspace window manager so these windows stack with all the others.
 */
export const InventoryWindows: React.FC<{ nextZ: () => number }> = ({ nextZ }) => {
  const windows = useInventoryWindows((s) => s.windows);
  const { setZProvider, close, focus, update } = useInventoryWindows.getState();

  useEffect(() => { setZProvider(nextZ); }, [nextZ, setZProvider]);

  return (
    <>
      {Object.entries(windows).map(([key, w]) => {
        const [minW, minH] = MIN[w.id] ?? [380, 240];
        const doClose = () => close(key);
        return (
          <ClassicWindow
            key={key}
            title={w.title}
            windowState={w.state}
            onClose={doClose}
            onFocus={() => focus(key)}
            onUpdateState={(p) => update(key, p)}
            minWidth={minW}
            minHeight={minH}
          >
            {renderScreen(w, doClose)}
          </ClassicWindow>
        );
      })}
    </>
  );
};
