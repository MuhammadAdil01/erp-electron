import api from '../lib/axios';
import { createCrudApi, type Auditable, type CrudApi } from './crud';

export type ValuationMethod = 'MOVING_AVERAGE' | 'STANDARD' | 'FIFO';
export type GlMethod = 'ITEM_GROUP' | 'WAREHOUSE' | 'ITEM_LEVEL';

export interface SetupRow extends Auditable {
  code: string;
  name: string;
  isActive: boolean;
  [key: string]: unknown;
}

export interface GlAccountFields {
  inventoryAccountId?: string | null;
  cogsAccountId?: string | null;
  adjustmentAccountId?: string | null;
  priceDifferenceAccountId?: string | null;
}

export interface ItemGroup extends SetupRow, GlAccountFields {
  defaultValuationMethod: ValuationMethod;
  glMethod: GlMethod;
}

export interface Warehouse extends SetupRow, GlAccountFields {
  street?: string | null;
  block?: string | null;
  city?: string | null;
  zipCode?: string | null;
  state?: string | null;
  country?: string | null;
  isDropShip: boolean;
  isLocked: boolean;
  branchId?: string | null;
  branch?: { id: string; name: string; code?: string | null } | null;
  isDefault: boolean;
}

export interface UnitOfMeasure extends SetupRow {
  length?: string | null;
  width?: string | null;
  height?: string | null;
  volume?: string | null;
  weight?: string | null;
}

export interface UomGroupLine {
  id?: string;
  altUomId: string;
  altQty: string | number;
  baseQty: string | number;
}

export interface UomGroup extends SetupRow {
  baseUomId?: string | null;
  lines: UomGroupLine[];
}

export interface FactorUnit extends SetupRow {
  factor: string;
}

export interface CustomsGroup extends SetupRow {
  percent: string;
}

export interface InventoryCycle extends SetupRow {
  frequency: string;
  day?: number | null;
  time?: string | null;
}

export interface PropertyDefinition extends Auditable {
  number: number;
  name: string;
  isActive: boolean;
  [key: string]: unknown;
}

export interface PriceList extends SetupRow {
  basePriceListId?: string | null;
  basePriceList?: { id: string; code: string; name: string } | null;
  factor: string;
  roundingMethod: string;
  currencyId?: string | null;
  isGross: boolean;
}

export type SetupResource =
  | 'item-groups'
  | 'warehouses'
  | 'uoms'
  | 'uom-groups'
  | 'length-units'
  | 'weight-units'
  | 'manufacturers'
  | 'shipping-types'
  | 'customs-groups'
  | 'package-types'
  | 'locations'
  | 'cycles'
  | 'item-properties'
  | 'bp-properties';

const setupApis = new Map<SetupResource, CrudApi<Record<string, unknown> & { id: string }>>();

export function inventorySetupApi(resource: SetupResource) {
  let crud = setupApis.get(resource);
  if (!crud) {
    crud = createCrudApi<Record<string, unknown> & { id: string }>(`/inventory/setup/${resource}`);
    setupApis.set(resource, crud);
  }
  return crud;
}

export const itemGroupsApi = createCrudApi<ItemGroup>('/inventory/setup/item-groups');
export const warehousesApi = createCrudApi<Warehouse>('/inventory/setup/warehouses');
export const uomsApi = createCrudApi<UnitOfMeasure>('/inventory/setup/uoms');
export const uomGroupsApi = createCrudApi<UomGroup>('/inventory/setup/uom-groups');
export const lengthUnitsApi = createCrudApi<FactorUnit>('/inventory/setup/length-units');
export const weightUnitsApi = createCrudApi<FactorUnit>('/inventory/setup/weight-units');
export const manufacturersApi = createCrudApi<SetupRow>('/inventory/setup/manufacturers');
export const shippingTypesApi = createCrudApi<SetupRow>('/inventory/setup/shipping-types');
export const customsGroupsApi = createCrudApi<CustomsGroup>('/inventory/setup/customs-groups');
export const itemPropertiesApi = createCrudApi<PropertyDefinition>('/inventory/setup/item-properties');
export const bpPropertiesApi = createCrudApi<PropertyDefinition>('/inventory/setup/bp-properties');

export interface PriceListItemRow {
  itemId: string;
  itemCode: string | null;
  itemName: string;
  priceListId: string;
  price: string | null;
  isManual: boolean;
  derived: boolean;
  currencyId: string | null;
}

const priceListsBase = createCrudApi<PriceList>('/inventory/price-lists');
export const priceListsApi = {
  ...priceListsBase,
  items: (id: string, params?: { itemId?: string; q?: string }) =>
    api.get<PriceListItemRow[]>(`/inventory/price-lists/${id}/items`, { params }).then((r) => r.data),
  saveItems: (
    id: string,
    items: { itemId: string; price: number; isManual?: boolean; uomId?: string | null; currencyId?: string | null }[],
  ) => api.put<PriceListItemRow[]>(`/inventory/price-lists/${id}/items`, { items }).then((r) => r.data),
};
