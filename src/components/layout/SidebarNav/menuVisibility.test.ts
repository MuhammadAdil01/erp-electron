import { describe, expect, it } from 'vitest';
import { cockpitData, modulesData } from './menuData';
import {
  allIds, buildMenu, canOpen, moveInOrder, parseMenuLayout, pathToWindow, visibleMenu,
  type MenuAccess, type MenuSubItem,
} from './menuVisibility';

const superAdmin: MenuAccess = { isSuperAdmin: true, enabledModules: [], permissions: [] };

const user = (enabledModules: string[], permissions: string[]): MenuAccess => ({
  isSuperAdmin: false, enabledModules, permissions,
});

const leaves = (items: readonly MenuSubItem[]): MenuSubItem[] =>
  items.flatMap((i) => (i.subItems ? leaves(i.subItems) : [i]));

const names = (items: readonly MenuSubItem[]) => leaves(items).map((i) => i.id);

const find = (id: string) => leaves(modulesData).find((i) => i.id === id)!;

describe('menu definition', () => {
  it('gives every item a unique id', () => {
    const ids = [...allIds(modulesData), ...allIds(cockpitData)];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('names a permission on every window except the self-service ones', () => {
    const open = leaves(modulesData).filter((i) => i.window && !i.mock && !i.permission);
    expect(open.map((i) => i.id).sort()).toEqual([
      'administration/setup/general/message-preferences',
      'administration/setup/general/security/change-password',
      'administration/system-initialization/menu-structure',
    ]);
  });

  it('labels the pay slip report correctly', () => {
    const all = leaves(modulesData).map((i) => i.name);
    expect(all).toContain('DHAB Pay Slip');
    expect(all.some((n) => n.startsWith('..'))).toBe(false);
  });

  it('inherits module and permission from the parent unless the item sets its own', () => {
    const [root] = buildMenu([{
      name: 'Top', module: 'm', permission: 'p.view',
      subItems: [
        { name: 'A', window: 'journalEntry' },
        { name: 'B', window: 'journalEntry', permission: 'q.view' },
        { name: 'C', window: 'journalEntry', module: null, permission: null },
      ],
    }]);
    expect(root.subItems!.map((i) => [i.id, i.module, i.permission])).toEqual([
      ['top/a', 'm', 'p.view'],
      ['top/b', 'm', 'q.view'],
      ['top/c', null, null],
    ]);
  });
});

describe('visibleMenu', () => {
  it('never shows an item that opens nothing or shows sample data, even to a super admin', () => {
    const shown = leaves(visibleMenu(modulesData, superAdmin));
    expect(shown.every((i) => i.window && !i.mock)).toBe(true);
    expect(names(visibleMenu(modulesData, superAdmin))).not.toContain('financials/cost-accounting/dimensions');
    expect(visibleMenu(modulesData, superAdmin).map((m) => m.name)).not.toContain('Banking');
    expect(visibleMenu(cockpitData, superAdmin)).toEqual([]);
  });

  it('drops a folder when nothing inside it is visible', () => {
    const admin = visibleMenu(modulesData, superAdmin).find((m) => m.name === 'Administration')!;
    const setup = admin.subItems!.find((i) => i.name === 'Setup')!;
    expect(setup.subItems!.map((i) => i.name)).toEqual(['General', 'Financials', 'Banking']);
  });

  it('filters by permission, not only by module', () => {
    const access = user(['administration', 'financials'], ['financials.journal.view:ALL']);
    const shown = names(visibleMenu(modulesData, access));
    expect(shown).toContain('financials/journal-entry');
    expect(shown).toContain('financials/document-printing');
    expect(shown).not.toContain('financials/chart-of-accounts');
    expect(shown).not.toContain('administration/system-initialization/company-details');
    expect(shown).toEqual(expect.arrayContaining([
      'administration/system-initialization/menu-structure',
      'administration/setup/general/security/change-password',
      'administration/setup/general/message-preferences',
    ]));
  });

  it('hides a module the company has not enabled, whatever the permissions', () => {
    const shown = names(visibleMenu(modulesData, user(['administration'], ['*:ALL'])));
    expect(shown.some((id) => id.startsWith('crm/'))).toBe(false);
    expect(shown.some((id) => id.startsWith('financials/'))).toBe(false);
    expect(shown).not.toContain('administration/setup/general/territories');
    expect(shown).toContain('administration/setup/general/users');
  });

  it('shows Site User to super admins only', () => {
    const siteUser = find('administration/setup/general/security/site-user');
    expect(canOpen(siteUser, superAdmin)).toBe(true);
    expect(canOpen(siteUser, user(['administration'], ['*:ALL']))).toBe(false);
  });

  it('applies the user layout only within what the user may open', () => {
    const access = user(['financials'], ['financials.journal.view:ALL', 'financials.account.view:ALL']);
    const layout = {
      hidden: ['financials/journal-entry'],
      order: { financials: ['financials/document-printing', 'financials/budget-setup/budget', 'financials/chart-of-accounts'] },
    };
    const financials = visibleMenu(modulesData, access, layout).find((m) => m.id === 'financials')!;
    expect(financials.subItems!.map((i) => i.id)).toEqual([
      'financials/document-printing',
      'financials/chart-of-accounts',
      'financials/edit-chart-of-accounts',
    ]);
  });
});

describe('Menu Structure', () => {
  it('can never hide itself or the folders above it', () => {
    const path = pathToWindow(modulesData, 'menuStructure');
    expect(path).toEqual([
      'administration',
      'administration/system-initialization',
      'administration/system-initialization/menu-structure',
    ]);
    const access = user(['administration'], ['administration.view:ALL']);
    const shown = names(visibleMenu(modulesData, access, { hidden: path }));
    expect(shown).toContain('administration/system-initialization/menu-structure');
  });

  it('moves an item one place within its siblings', () => {
    expect(moveInOrder(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c']);
    expect(moveInOrder(['a', 'b', 'c'], 'b', 1)).toEqual(['a', 'c', 'b']);
    expect(moveInOrder(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c']);
    expect(moveInOrder(['a', 'b', 'c'], 'c', 1)).toEqual(['a', 'b', 'c']);
    expect(moveInOrder(['a', 'b'], 'x', 1)).toEqual(['a', 'b']);
  });
});

describe('parseMenuLayout', () => {
  it('keeps well-formed entries and drops the rest', () => {
    expect(parseMenuLayout({ hidden: ['a', 3, null], order: { x: ['b', {}], y: 'c' } }))
      .toEqual({ hidden: ['a'], order: { x: ['b'], y: [] } });
    expect(parseMenuLayout(null)).toEqual({});
    expect(parseMenuLayout('oops')).toEqual({});
  });
});
