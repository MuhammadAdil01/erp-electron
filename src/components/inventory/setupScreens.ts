import type { SetupResource } from '../../api/inventory-setup.api';

export type FieldKind = 'text' | 'number' | 'int' | 'check' | 'select' | 'account' | 'branch' | 'uom' | 'time';

export interface Field {
  key: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  options?: readonly (readonly [string, string])[];
  grid?: number;
  lockedOnUpdate?: boolean;
}

const VALUATION = [['MOVING_AVERAGE', 'Moving Average'], ['STANDARD', 'Standard'], ['FIFO', 'FIFO']] as const;
const GL_METHOD = [['WAREHOUSE', 'Warehouse'], ['ITEM_GROUP', 'Item Group'], ['ITEM_LEVEL', 'Item Level']] as const;
const FREQUENCY = [['DAILY', 'Daily'], ['WEEKLY', 'Weekly'], ['MONTHLY', 'Monthly'], ['QUARTERLY', 'Quarterly'], ['YEARLY', 'Yearly']] as const;

const code: Field = { key: 'code', label: 'Code', kind: 'text', required: true, grid: 90 };
const name: Field = { key: 'name', label: 'Name', kind: 'text', required: true, grid: 220 };
const active: Field = { key: 'isActive', label: 'Active', kind: 'check', grid: 50 };
const accounts: Field[] = [
  { key: 'inventoryAccountId', label: 'Inventory Account', kind: 'account' },
  { key: 'cogsAccountId', label: 'Cost of Goods Sold Account', kind: 'account' },
  { key: 'adjustmentAccountId', label: 'Inventory Adjustment Account', kind: 'account' },
  { key: 'priceDifferenceAccountId', label: 'Price Difference Account', kind: 'account' },
];

export const SETUP_SCREENS: Record<SetupResource, { title: string; entity: string; fields: Field[] }> = {
  'item-groups': {
    title: 'Item Groups - Setup',
    entity: 'Item group',
    fields: [
      code, name,
      { key: 'defaultValuationMethod', label: 'Default Valuation Method', kind: 'select', options: VALUATION, grid: 130 },
      { key: 'glMethod', label: 'Set G/L Accounts By', kind: 'select', options: GL_METHOD, grid: 110 },
      ...accounts, active,
    ],
  },
  warehouses: {
    title: 'Warehouses - Setup',
    entity: 'Warehouse',
    fields: [
      code, name,
      { key: 'street', label: 'Street', kind: 'text' },
      { key: 'block', label: 'Block', kind: 'text' },
      { key: 'city', label: 'City', kind: 'text', grid: 110 },
      { key: 'zipCode', label: 'Zip Code', kind: 'text' },
      { key: 'state', label: 'State', kind: 'text' },
      { key: 'country', label: 'Country', kind: 'text' },
      { key: 'branchId', label: 'Branch', kind: 'branch' },
      { key: 'isDropShip', label: 'Drop-Ship', kind: 'check' },
      { key: 'isLocked', label: 'Locked', kind: 'check', grid: 50 },
      { key: 'isDefault', label: 'Default Warehouse', kind: 'check', grid: 55 },
      ...accounts, active,
    ],
  },
  uoms: {
    title: 'Units of Measure - Setup',
    entity: 'Unit of measure',
    fields: [
      code, name,
      { key: 'length', label: 'Length', kind: 'number', grid: 70 },
      { key: 'width', label: 'Width', kind: 'number', grid: 70 },
      { key: 'height', label: 'Height', kind: 'number', grid: 70 },
      { key: 'volume', label: 'Volume', kind: 'number', grid: 70 },
      { key: 'weight', label: 'Weight', kind: 'number', grid: 70 },
      active,
    ],
  },
  'uom-groups': {
    title: 'Unit of Measure Groups - Setup',
    entity: 'Unit of measure group',
    fields: [code, name, { key: 'baseUomId', label: 'Base UoM', kind: 'uom', grid: 140 }, active],
  },
  'length-units': {
    title: 'Length and Width - Setup',
    entity: 'Length unit',
    fields: [code, name, { key: 'factor', label: 'Factor to Base Unit', kind: 'number', grid: 110 }, active],
  },
  'weight-units': {
    title: 'Weight - Setup',
    entity: 'Weight unit',
    fields: [code, name, { key: 'factor', label: 'Factor to Base Unit', kind: 'number', grid: 110 }, active],
  },
  'customs-groups': {
    title: 'Customs Groups - Setup',
    entity: 'Customs group',
    fields: [code, name, { key: 'percent', label: 'Customs %', kind: 'number', grid: 80 }, active],
  },
  manufacturers: { title: 'Manufacturers - Setup', entity: 'Manufacturer', fields: [code, name, active] },
  'shipping-types': { title: 'Shipping Types - Setup', entity: 'Shipping type', fields: [code, name, active] },
  locations: { title: 'Locations - Setup', entity: 'Location', fields: [code, name, active] },
  cycles: {
    title: 'Inventory Cycles - Setup',
    entity: 'Inventory cycle',
    fields: [
      code, name,
      { key: 'frequency', label: 'Frequency', kind: 'select', options: FREQUENCY, grid: 90 },
      { key: 'day', label: 'Day', kind: 'int', grid: 50 },
      { key: 'time', label: 'Time (HH:mm)', kind: 'time', grid: 70 },
      active,
    ],
  },
  'package-types': { title: 'Package Types - Setup', entity: 'Package type', fields: [code, name, active] },
  'item-properties': {
    title: 'Item Properties - Setup',
    entity: 'Item property',
    fields: [
      { key: 'number', label: 'No.', kind: 'int', required: true, grid: 50, lockedOnUpdate: true },
      { key: 'name', label: 'Property Name', kind: 'text', required: true, grid: 260 },
      active,
    ],
  },
  'bp-properties': {
    title: 'Business Partner Properties - Setup',
    entity: 'Business partner property',
    fields: [
      { key: 'number', label: 'No.', kind: 'int', required: true, grid: 50, lockedOnUpdate: true },
      { key: 'name', label: 'Property Name', kind: 'text', required: true, grid: 260 },
      active,
    ],
  },
};
