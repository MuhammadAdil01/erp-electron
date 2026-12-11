import api from '../lib/axios';

export interface InventoryItem {
  id: string;
  itemId: string;
  itemCode: string | null;
  itemName: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  onHand: string;
  committed: string;
  ordered: string;
  available: string;
  minStock: string;
  maxStock: string;
  isLocked: boolean;
}

export interface LowStockRow extends Partial<InventoryItem> {
  level: 'ITEM' | 'WAREHOUSE';
  itemId: string;
  itemCode: string | null;
  itemName: string;
  onHand: string;
  minStock: string;
}

export const inventoryApi = {
  getAll: (params?: { itemId?: string; warehouseId?: string }) =>
    api.get<InventoryItem[]>('/inventory', { params }).then((r) => r.data),

  getOne: (id: string) =>
    api.get<InventoryItem>(`/inventory/${id}`).then((r) => r.data),

  lowStock: () =>
    api.get<LowStockRow[]>('/inventory/low-stock').then((r) => r.data),
};
