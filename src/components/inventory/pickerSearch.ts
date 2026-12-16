import { itemsApi } from '../../api/inventory-items.api';
import { businessPartnersApi, type BpCardType } from '../../api/crm.api';

export interface PickedRef {
  id: string;
  code: string;
  name: string;
}

export const searchItems = (term: string) =>
  itemsApi
    .list({ q: term || undefined, page: 1, pageSize: 30 })
    .then((res) => res.items.map((r) => ({ id: r.id, code: r.itemCode ?? '', name: r.name })));

export const searchActiveItems = (term: string) =>
  itemsApi
    .list({ q: term || undefined, active: 'true', page: 1, pageSize: 30 })
    .then((res) => res.items.map((r) => ({ id: r.id, code: r.itemCode ?? '', name: r.name })));

export const searchBps = (term: string, cardType?: BpCardType) =>
  businessPartnersApi
    .lookup({ search: term || undefined, cardType, take: 30 })
    .then((rows) => rows.map((r) => ({ id: r.id, code: r.cardCode, name: r.cardName })));

export async function resolveCode(
  code: string,
  search: (term: string) => Promise<PickedRef[]>,
): Promise<PickedRef | null> {
  const rows = await search(code);
  return rows.find((r) => r.code.toLowerCase() === code.toLowerCase()) ?? null;
}
