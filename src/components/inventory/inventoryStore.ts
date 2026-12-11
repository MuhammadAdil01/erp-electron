import { create } from 'zustand';
import type { WindowState } from '../ui/ClassicWindow';
import type { SetupResource } from '../../api/inventory-setup.api';
import { SETUP_SCREENS } from './setupScreens';

export type SetupScreenId = `setup-${SetupResource}`;

/** Every window the Inventory module opens. */
export type InventoryScreenId =
  | 'itemMasterData'
  | 'documentPrinting'
  | 'serialNumberManagement'
  | 'serialNumberDetails'
  | 'batchManagement'
  | 'batchDetails'
  | 'alternativeItems'
  | 'bpCatalogNumbers'
  | 'globalUpdateBpCatalog'
  | 'inventoryValuationMethod'
  | 'bpProperties'
  | 'itemProperties'
  | 'notInGuidelines'
  | SetupScreenId;

export interface InventoryWindow {
  id: InventoryScreenId;
  /** Shown in the title bar; for notInGuidelines it is the menu entry's name. */
  title: string;
  state: WindowState;
}

/** Default size and place of each window (the first-open size; users can move and resize). */
const SETUP_RESOURCES = Object.keys(SETUP_SCREENS) as SetupResource[];

const SETUP_DEFAULTS = Object.fromEntries(
  SETUP_RESOURCES.map((r, i) => [`setup-${r}`, { x: 120 + (i % 5) * 20, y: 30 + (i % 5) * 16, width: 760, height: 560, isMaximized: false }]),
) as Record<SetupScreenId, Omit<WindowState, 'zIndex' | 'isMinimized'>>;

const SETUP_TITLES = Object.fromEntries(
  SETUP_RESOURCES.map((r) => [`setup-${r}`, SETUP_SCREENS[r].title]),
) as Record<SetupScreenId, string>;

const DEFAULTS: Record<InventoryScreenId, Omit<WindowState, 'zIndex' | 'isMinimized'>> = {
  ...SETUP_DEFAULTS,
  itemMasterData:           { x: 20,  y: 10,  width: 1180, height: 640, isMaximized: true },
  documentPrinting:         { x: 160, y: 20,  width: 600,  height: 700, isMaximized: false },
  serialNumberManagement:   { x: 120, y: 40,  width: 570,  height: 410, isMaximized: false },
  serialNumberDetails:      { x: 220, y: 50,  width: 520,  height: 480, isMaximized: false },
  batchManagement:          { x: 120, y: 40,  width: 570,  height: 410, isMaximized: false },
  batchDetails:             { x: 220, y: 50,  width: 520,  height: 420, isMaximized: false },
  alternativeItems:         { x: 180, y: 40,  width: 520,  height: 440, isMaximized: false },
  bpCatalogNumbers:         { x: 140, y: 30,  width: 560,  height: 480, isMaximized: false },
  globalUpdateBpCatalog:    { x: 180, y: 40,  width: 740,  height: 580, isMaximized: false },
  inventoryValuationMethod: { x: 160, y: 40,  width: 640,  height: 560, isMaximized: false },
  bpProperties:             { x: 260, y: 40,  width: 520,  height: 570, isMaximized: false },
  itemProperties:           { x: 300, y: 40,  width: 540,  height: 600, isMaximized: false },
  notInGuidelines:          { x: 260, y: 120, width: 460,  height: 200, isMaximized: false },
};

const DEFAULT_TITLES: Record<InventoryScreenId, string> = {
  ...SETUP_TITLES,
  itemMasterData: 'Item Master Data',
  documentPrinting: 'Document Printing - Selection Criteria',
  serialNumberManagement: 'Serial Numbers Management - Selection Criteria',
  serialNumberDetails: 'Serial Number Details',
  batchManagement: 'Batch Management - Selection Criteria',
  batchDetails: 'Batch Details',
  alternativeItems: 'Alternative Items',
  bpCatalogNumbers: 'Business Partner Catalog Numbers',
  globalUpdateBpCatalog: 'Global Update to BP Catalog Numbers',
  inventoryValuationMethod: 'Inventory Valuation Method',
  bpProperties: 'Properties',
  itemProperties: 'Properties',
  notInGuidelines: '',
};

/** Windows are keyed by id, except notInGuidelines, which is keyed by its title. */
const keyOf = (id: InventoryScreenId, title?: string) => (id === 'notInGuidelines' ? `${id}:${title}` : id);

interface Store {
  windows: Record<string, InventoryWindow>;
  /** Supplied by the host so inventory windows share the workspace's z-order. */
  nextZ: () => number;
  setZProvider: (fn: () => number) => void;
  open: (id: InventoryScreenId, title?: string) => void;
  focus: (key: string) => void;
  close: (key: string) => void;
  update: (key: string, patch: Partial<WindowState>) => void;
}

let fallbackZ = 5000;

export const useInventoryWindows = create<Store>((set, get) => ({
  windows: {},
  nextZ: () => ++fallbackZ,
  setZProvider: (fn) => set({ nextZ: fn }),

  open: (id, title) => {
    const key = keyOf(id, title);
    const z = get().nextZ();
    set((s) => {
      const existing = s.windows[key];
      const state: WindowState = existing
        ? { ...existing.state, isMinimized: false, zIndex: z }
        : { ...DEFAULTS[id], isMinimized: false, zIndex: z };
      return {
        windows: { ...s.windows, [key]: { id, title: title ?? DEFAULT_TITLES[id], state } },
      };
    });
  },

  focus: (key) => {
    const w = get().windows[key];
    if (!w) return;
    const z = get().nextZ();
    set((s) => ({ windows: { ...s.windows, [key]: { ...w, state: { ...w.state, zIndex: z } } } }));
  },

  close: (key) =>
    set((s) => {
      const next = { ...s.windows };
      delete next[key];
      return { windows: next };
    }),

  update: (key, patch) =>
    set((s) => {
      const w = s.windows[key];
      if (!w) return s;
      return { windows: { ...s.windows, [key]: { ...w, state: { ...w.state, ...patch } } } };
    }),
}));

/** Opens an Inventory window from anywhere (the sidebar, another window). */
export const openInventoryWindow = (id: InventoryScreenId, title?: string) =>
  useInventoryWindows.getState().open(id, title);
