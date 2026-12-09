import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { meApi } from '../api/me.api';
import { parseMenuLayout, type MenuAccess, type MenuLayout } from '../components/layout/SidebarNav/menuVisibility';

export const menuLayoutKey = (companyId: string | null, userId: string | undefined) =>
  ['me', companyId, userId, 'menuStructure'] as const;

/** What the signed-in user may open, as the menu needs it. */
export function useMenuAccess(): MenuAccess {
  const { user, isSuperAdmin } = useAuth();
  return useMemo(
    () => ({
      isSuperAdmin,
      enabledModules: user?.enabledModuleSlugs ?? [],
      permissions: user?.permissions ?? [],
    }),
    [isSuperAdmin, user?.enabledModuleSlugs, user?.permissions],
  );
}

/** The user's saved Menu Structure; an empty layout until it loads or if it cannot. */
export function useMenuLayout(): MenuLayout {
  const { user, activeCompanyId } = useAuth();
  const { data } = useQuery({
    queryKey: menuLayoutKey(activeCompanyId, user?.id),
    queryFn: () => meApi.getPreference('menuStructure'),
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
  });
  return useMemo(() => parseMenuLayout(data), [data]);
}
