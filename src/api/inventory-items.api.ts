import api from '../lib/axios';
import type { GlMethod, ValuationMethod } from './inventory-setup.api';

export type ItemType = 'ITEM' | 'LABOR' | 'TRAVEL' | 'FIXED_ASSET';
export type ItemStatus = 'ACTIVE' | 'INACTIVE' | 'ADVANCED';
export type ManageBy = 'NONE' | 'SERIAL' | 'BATCH';

export interface ItemWarehouseRow {
  id: string;
  warehouseId: string;
  warehouse: { id: string; code: string; name: string; isLocked: boolean };
  isLocked: boolean;
  minStock: string;
  maxStock: string;
  requiredStock: string;
  onHand: string;
  committed: string;
  ordered: string;
  avgCost: string;
  inventoryAccountId?: string | null;
  cogsAccountId?: string | null;
  adjustmentAccountId?: string | null;
  priceDifferenceAccountId?: string | null;
}

export interface ItemBarcode {
  id: string;
  itemId: string;
  uomId: string | null;
  barcode: string;
}

export interface ItemAttachment {
  id: string;
  itemId: string;
  fileName: string;
  mimeType: string | null;
  sizeBytes: number;
  uploadedAt: string;
}

export interface ItemPrice {
  priceListId: string;
  code: string;
  name: string;
  price: string | null;
  isManual: boolean;
  derived: boolean;
  currencyId: string | null;
}

export interface Item {
  id: string;
  itemCode: string | null;
  name: string;
  foreignName: string | null;
  itemType: ItemType;
  itemGroupId: string | null;
  itemGroup?: { id: string; code: string; name: string } | null;
  uomGroupId: string | null;
  inventoryUomId: string | null;
  purchaseUomId: string | null;
  salesUomId: string | null;
  isInventoryItem: boolean;
  isSalesItem: boolean;
  isPurchaseItem: boolean;
  status: ItemStatus;
  activeFrom: string | null;
  activeTo: string | null;
  withholdingTaxLiable: boolean;
  noDiscountGroups: boolean;
  manufacturerId: string | null;
  additionalIdentifier: string | null;
  shippingTypeId: string | null;
  manageBy: ManageBy;
  linkedResource: string | null;
  standardItemId: string | null;
  commodityClass: string | null;
  preferredVendorId: string | null;
  mfrCatalogNo: string | null;
  itemsPerPurchaseUnit: string;
  purchasePackUomId: string | null;
  purchaseQtyPerPackage: string;
  purchaseLength: string | null;
  purchaseWidth: string | null;
  purchaseHeight: string | null;
  purchaseLengthUnitId: string | null;
  purchaseVolume: string | null;
  purchaseVolumeUnit: string | null;
  purchaseWeight: string | null;
  purchaseWeightUnitId: string | null;
  purchaseFactor1: string;
  purchaseFactor2: string;
  purchaseFactor3: string;
  purchaseFactor4: string;
  customsGroupId: string | null;
  purchaseTaxCodeId: string | null;
  salesTaxCodeId: string | null;
  itemsPerSalesUnit: string;
  salesPackUomId: string | null;
  salesQtyPerPackage: string;
  salesLength: string | null;
  salesWidth: string | null;
  salesHeight: string | null;
  salesLengthUnitId: string | null;
  salesVolume: string | null;
  salesVolumeUnit: string | null;
  salesWeight: string | null;
  salesWeightUnitId: string | null;
  salesFactor1: string;
  salesFactor2: string;
  salesFactor3: string;
  salesFactor4: string;
  qrCodeSource: string | null;
  glMethod: GlMethod;
  inventoryAccountId: string | null;
  cogsAccountId: string | null;
  adjustmentAccountId: string | null;
  priceDifferenceAccountId: string | null;
  inventoryWeight: string | null;
  manageByWarehouse: boolean;
  minStock: string;
  maxStock: string;
  requiredStock: string;
  valuationMethod: ValuationMethod;
  standardCost: string;
  defaultWarehouseId: string | null;
  planningMethod: string;
  procurementMethod: string;
  orderInterval: string | null;
  orderMultiple: string;
  minOrderQty: string;
  checkingRule: string | null;
  leadTimeDays: number;
  toleranceDays: number;
  isPhantom: boolean;
  issueMethod: string;
  properties: number[];
  remarks: string | null;
  fixedAssetClassId: string | null;
  itemWarehouses: ItemWarehouseRow[];
  barcodes: ItemBarcode[];
  attachments: ItemAttachment[];
  hasTransactions: boolean;
  onHandTotal: string;
  committedTotal: string;
  orderedTotal: string;
  prices: ItemPrice[];
}

export interface ItemListRow {
  id: string;
  itemCode: string | null;
  name: string;
  foreignName: string | null;
  itemType: ItemType;
  status: ItemStatus;
  itemGroup: { id: string; code: string; name: string } | null;
}

export interface ItemLookupRow {
  id: string;
  itemCode: string | null;
  name: string;
  uom: string | null;
  price: string | null;
  onHand: string;
}

export interface ItemWarehousePayload {
  warehouseId: string;
  isLocked?: boolean;
  minStock?: number;
  maxStock?: number;
  requiredStock?: number;
  inventoryAccountId?: string | null;
  cogsAccountId?: string | null;
  adjustmentAccountId?: string | null;
  priceDifferenceAccountId?: string | null;
}

export type ItemPayload = Record<string, unknown> & {
  warehouses?: ItemWarehousePayload[];
  priceListId?: string | null;
  unitPrice?: number | null;
  barcode?: string | null;
};

export const itemsApi = {
  list: (params: { q?: string; itemGroupId?: string; type?: ItemType; active?: string; page?: number; pageSize?: number }) =>
    api
      .get<{ items: ItemListRow[]; total: number; page: number; pageSize: number }>('/inventory/items', { params })
      .then((r) => r.data),
  lookup: (params: { q?: string; purpose?: 'sales' | 'purchase' | 'inventory'; priceListId?: string; take?: number }) =>
    api.get<ItemLookupRow[]>('/inventory/items/lookup', { params }).then((r) => r.data),
  get: (id: string) => api.get<Item>(`/inventory/items/${id}`).then((r) => r.data),
  navigate: (id: string, dir: 'first' | 'prev' | 'next' | 'last') =>
    api.get<Item | null>(`/inventory/items/${encodeURIComponent(id)}/navigate`, { params: { dir } }).then((r) => r.data),
  create: (payload: ItemPayload) => api.post<Item>('/inventory/items', payload).then((r) => r.data),
  update: (id: string, payload: ItemPayload) => api.put<Item>(`/inventory/items/${id}`, payload).then((r) => r.data),
  remove: (id: string) => api.delete<{ id: string; message: string }>(`/inventory/items/${id}`).then((r) => r.data),
  saveWarehouses: (id: string, warehouses: ItemWarehousePayload[]) =>
    api.put<Item>(`/inventory/items/${id}/warehouses`, { warehouses }).then((r) => r.data),
  setDefaultWarehouse: (id: string, warehouseId: string) =>
    api.post<Item>(`/inventory/items/${id}/warehouses/${warehouseId}/default`, {}).then((r) => r.data),
  barcodes: (id: string) => api.get<ItemBarcode[]>(`/inventory/items/${id}/barcodes`).then((r) => r.data),
  saveBarcodes: (id: string, barcodes: { barcode: string; uomId?: string | null }[]) =>
    api.put<ItemBarcode[]>(`/inventory/items/${id}/barcodes`, { barcodes }).then((r) => r.data),
  uploadAttachment: (id: string, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return api
      .post<ItemAttachment>(`/inventory/items/${id}/attachments`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120000,
      })
      .then((r) => r.data);
  },
  downloadAttachment: (attId: string) =>
    api.get<Blob>(`/inventory/items/attachments/${attId}/download`, { responseType: 'blob', timeout: 120000 }).then((r) => r.data),
  deleteAttachment: (attId: string) =>
    api.delete<{ id: string; message: string }>(`/inventory/items/attachments/${attId}`).then((r) => r.data),
};

export interface AlternativeItemRow {
  id: string;
  altItemId: string;
  matchFactor: string;
  remarks: string | null;
  altItem: { id: string; itemCode: string | null; name: string };
}

export interface BpCatalogRow {
  id: string;
  bpId: string;
  itemId: string;
  catalogNo: string;
  description: string | null;
  isDefault: boolean;
  item: { id: string; itemCode: string | null; name: string };
  bp: { id: string; cardCode: string; cardName: string } | null;
}

export interface GlobalUpdateChange {
  bpId: string;
  bpCode: string;
  bpName: string;
  itemId: string;
  itemCode: string | null;
  itemName: string;
  catalogNo: string;
  current: string | null;
  action: 'add' | 'replace' | 'skip';
}

export interface GlobalUpdateResult {
  mode: 'preview' | 'apply';
  applied: boolean;
  summary: { targets: number; items: number; add: number; replace: number; skip: number };
  changes: GlobalUpdateChange[];
}

export interface ValuationRow {
  id: string;
  itemCode: string | null;
  name: string;
  valuationMethod: ValuationMethod;
  itemGroup: { code: string; name: string } | null;
  onHand: string;
  transactionCount: number;
  canChange: boolean;
}

export const itemManagementApi = {
  alternatives: (itemId: string) =>
    api
      .get<{ item: { id: string; itemCode: string | null; name: string }; alternatives: AlternativeItemRow[] }>(
        `/inventory/alternative-items/${itemId}`,
      )
      .then((r) => r.data),
  saveAlternatives: (itemId: string, alternatives: { altItemId: string; matchFactor?: number; remarks?: string | null }[]) =>
    api
      .put<{ item: { id: string; itemCode: string | null; name: string }; alternatives: AlternativeItemRow[] }>(
        `/inventory/alternative-items/${itemId}`,
        { alternatives },
      )
      .then((r) => r.data),
  catalog: (params: { bpId?: string; itemId?: string }) =>
    api.get<BpCatalogRow[]>('/inventory/bp-catalog-numbers', { params }).then((r) => r.data),
  saveCatalog: (body: {
    bpId?: string;
    itemId?: string;
    rows: { bpId: string; itemId: string; catalogNo: string; description?: string | null }[];
  }) => api.put<BpCatalogRow[]>('/inventory/bp-catalog-numbers', body).then((r) => r.data),
  setCatalogDefault: (id: string) =>
    api.post<BpCatalogRow[]>(`/inventory/bp-catalog-numbers/${id}/default`, {}).then((r) => r.data),
  globalUpdate: (body: Record<string, unknown>) =>
    api.post<GlobalUpdateResult>('/inventory/bp-catalog-numbers/global-update', body, { timeout: 120000 }).then((r) => r.data),
  valuation: (params: { itemFrom?: string; itemTo?: string; groupId?: string; properties?: string; propertyLink?: string }) =>
    api.get<ValuationRow[]>('/inventory/valuation-method', { params }).then((r) => r.data),
  changeValuation: (itemIds: string[], valuationMethod: ValuationMethod) =>
    api
      .put<{ updated: number; valuationMethod: ValuationMethod }>('/inventory/valuation-method', { itemIds, valuationMethod })
      .then((r) => r.data),
};

export type SerialBatchStatus = 'RELEASED' | 'NOT_ACCESSIBLE' | 'LOCKED';

interface SerialBatchItemRef { id: string; itemCode: string | null; name: string; manageBy: string }

export interface ItemSerialRow {
  id: string;
  itemId: string;
  systemNo: number;
  serialNo: string;
  mfrSerialNo: string | null;
  lotNo: string | null;
  warehouseId: string | null;
  inStock: boolean;
  status: SerialBatchStatus;
  admissionDate: string | null;
  manufacturingDate: string | null;
  expirationDate: string | null;
  mfrWarrantyStart: string | null;
  mfrWarrantyEnd: string | null;
  location: string | null;
  details: string | null;
  item: SerialBatchItemRef;
  warehouse: { id: string; code: string; name: string } | null;
}

export interface ItemBatchRow {
  id: string;
  itemId: string;
  systemNo: number;
  batchNo: string;
  attribute1: string | null;
  attribute2: string | null;
  status: SerialBatchStatus;
  admissionDate: string | null;
  manufacturingDate: string | null;
  expirationDate: string | null;
  details: string | null;
  item: SerialBatchItemRef;
}

export interface BatchQuantityRow {
  warehouseId: string;
  code: string;
  name: string;
  quantity: string;
  committed: string;
  available: string;
}

export type SerialFilters = Partial<Record<'itemCode' | 'itemName' | 'serialNo' | 'mfrSerialNo' | 'lotNo' | 'warehouseId' | 'status', string>>;
export type BatchFilters = Partial<Record<'itemCode' | 'itemName' | 'batchNo' | 'attribute1' | 'attribute2' | 'warehouseId' | 'status', string>>;

export const serialsApi = {
  list: (params: SerialFilters) => api.get<ItemSerialRow[]>('/inventory/serials', { params }).then((r) => r.data),
  get: (id: string) => api.get<ItemSerialRow>(`/inventory/serials/${id}`).then((r) => r.data),
  update: (id: string, body: Record<string, unknown>) =>
    api.patch<ItemSerialRow>(`/inventory/serials/${id}`, body).then((r) => r.data),
};

export const batchesApi = {
  list: (params: BatchFilters) => api.get<ItemBatchRow[]>('/inventory/batches', { params }).then((r) => r.data),
  get: (id: string) => api.get<ItemBatchRow>(`/inventory/batches/${id}`).then((r) => r.data),
  quantities: (id: string) =>
    api.get<BatchQuantityRow[]>(`/inventory/batches/${id}/quantities`).then((r) => r.data),
  update: (id: string, body: Record<string, unknown>) =>
    api.patch<ItemBatchRow>(`/inventory/batches/${id}`, body).then((r) => r.data),
};

export interface SerialBatchDocumentTypeRow {
  key: string;
  label: string;
  tab: 'Purchasing - A/P' | 'Sales - A/R' | 'Inventory Posting';
  available: boolean;
}

export interface SerialBatchManagementRow {
  operation: 'update' | 'complete' | 'delete';
  documentType: string;
  documentLabel: string;
  documentId: string;
  documentNumber: string | null;
  documentLineId: string;
  allocationId: string | null;
  itemId: string;
  itemCode: string | null;
  itemName: string;
  warehouseCode: string | null;
  serialOrBatch: string | null;
  quantity: string;
  allocated: string | null;
  date: string;
}

export interface SerialBatchManagementSearch {
  kind: 'serial' | 'batch';
  operation: 'update' | 'complete' | 'delete';
  itemFrom?: string;
  itemTo?: string;
  itemGroupId?: string;
  properties?: number[];
  propertyLink?: 'and' | 'or';
  documentTypes: string[];
  dateFrom?: string;
  dateTo?: string;
}

export const serialBatchManagementApi = {
  documentTypes: () =>
    api.get<SerialBatchDocumentTypeRow[]>('/inventory/serial-batch-management/document-types').then((r) => r.data),
  search: (body: SerialBatchManagementSearch) =>
    api
      .post<{
        rows: SerialBatchManagementRow[];
        unavailableTypes: { key: string; label: string }[];
        message?: string;
        truncated?: boolean;
      }>('/inventory/serial-batch-management/search', body)
      .then((r) => r.data),
};

export const catalogSettingsApi = {
  get: () =>
    api.get<{ printBpCatalogNo: boolean }>('/inventory/bp-catalog-numbers/settings').then((r) => r.data),
  save: (printBpCatalogNo: boolean) =>
    api
      .put<{ printBpCatalogNo: boolean }>('/inventory/bp-catalog-numbers/settings', { printBpCatalogNo })
      .then((r) => r.data),
};
