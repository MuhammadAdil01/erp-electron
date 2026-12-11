import api from '../lib/axios';

export interface Product {
  id: string;
  name: string;
  description?: string | null;
  price: number | string;
  sku?: string | null;
  itemCode?: string | null;
  categoryId?: string | null;
}

export type CreateProductPayload = Omit<Product, 'id'>;
export type UpdateProductPayload = Partial<Omit<Product, 'id'>>;

export const productsApi = {
  getAll: () =>
    api.get<Product[]>('/products').then((r) => r.data),

  getOne: (id: string) =>
    api.get<Product>(`/products/${id}`).then((r) => r.data),

  create: (payload: CreateProductPayload) =>
    api.post<Product>('/products', payload).then((r) => r.data),

  update: (id: string, payload: UpdateProductPayload) =>
    api.put<Product>(`/products/${id}`, payload).then((r) => r.data),

  remove: (id: string) =>
    api.delete<{ message: string }>(`/products/${id}`).then((r) => r.data),
};
