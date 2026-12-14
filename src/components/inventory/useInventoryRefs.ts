import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import { inventorySetupApi, priceListsApi, type SetupResource } from '../../api/inventory-setup.api';
import { accountsApi, currenciesApi, taxCodesApi } from '../../api/financials.api';
import { assetClassesApi } from '../../api/fixed-assets.api';
import { branchesApi } from '../../api/branches.api';

export interface RefOption {
  id: string;
  code: string;
  name: string;
  [key: string]: unknown;
}

export const setupQueryKey = (resource: SetupResource) => `inventory-setup:${resource}`;

export function useSetupRef(resource: SetupResource, enabled = true) {
  const { activeCompanyId } = useAuth();
  return useQuery({
    queryKey: [setupQueryKey(resource), activeCompanyId, 'ref'],
    queryFn: () => inventorySetupApi(resource).getAll() as Promise<RefOption[]>,
    enabled: enabled && !!activeCompanyId,
    staleTime: 30000,
  });
}

export function usePriceListsRef(enabled = true) {
  const { activeCompanyId } = useAuth();
  return useQuery({
    queryKey: ['inventory-price-lists', activeCompanyId, 'ref'],
    queryFn: () => priceListsApi.getAll() as unknown as Promise<RefOption[]>,
    enabled: enabled && !!activeCompanyId,
    staleTime: 30000,
  });
}

function useExternalRef(name: string, fn: () => Promise<RefOption[]>, enabled: boolean) {
  const { activeCompanyId } = useAuth();
  return useQuery({
    queryKey: ['inventory-ref', name, activeCompanyId],
    queryFn: fn,
    enabled: enabled && !!activeCompanyId,
    staleTime: 60000,
  });
}

export const useTaxCodesRef = (enabled = true) =>
  useExternalRef('tax-codes', () => taxCodesApi.getAll() as unknown as Promise<RefOption[]>, enabled);

export const useCurrenciesRef = (enabled = true) =>
  useExternalRef('currencies', () => currenciesApi.getAll() as unknown as Promise<RefOption[]>, enabled);

export const useAccountsRef = (enabled = true) =>
  useExternalRef(
    'accounts',
    () =>
      accountsApi
        .getAll()
        .then((rows) => rows.filter((a) => !a.isTitle) as unknown as RefOption[]),
    enabled,
  );

export const useAssetClassesRef = (enabled = true) =>
  useExternalRef('asset-classes', () => assetClassesApi.getAll() as unknown as Promise<RefOption[]>, enabled);

export const useBranchesRef = (enabled = true) =>
  useExternalRef(
    'branches',
    () =>
      branchesApi
        .getAll()
        .then((rows) => rows.map((b) => ({ id: b.id, code: b.code ?? '', name: b.name }))),
    enabled,
  );

export const choosableRefs = (rows: RefOption[] | undefined, keep: unknown) =>
  rows?.filter((r) => r.isActive !== false || (typeof keep === 'string' && keep !== '' && r.id === keep));

export const refOptionText = (r: RefOption) =>
  `${r.code ? `${r.code} - ${r.name}` : r.name}${r.isActive === false ? ' (inactive)' : ''}`;

export const refLabel = (rows: RefOption[] | undefined, id: unknown) => {
  if (typeof id !== 'string' || !id) return '';
  const r = rows?.find((x) => x.id === id);
  return r ? (r.code ? `${r.code} - ${r.name}` : r.name) : '';
};
