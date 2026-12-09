import type { ReactNode } from 'react';
import type { WindowType } from '../../../types/window';

export interface MenuItemDef {
  name: string;
  icon?: ReactNode;
  subItems?: MenuItemDef[];
  /** The window this item opens. An item without one is hidden. */
  window?: WindowType;
  /** Title handed to a window that serves several reports. */
  title?: string;
  /** The window still shows fixed sample data; hidden until its stage connects it. */
  mock?: boolean;
  /** Permission key needed to open it. Inherited from the parent when left out; null needs none. */
  permission?: string | null;
  /** Module slug that must be enabled. Inherited from the parent when left out; null needs none. */
  module?: string | null;
  superAdminOnly?: boolean;
  isHeader?: boolean;
  isHighlighted?: boolean;
}

export interface MenuSubItem extends Omit<MenuItemDef, 'subItems' | 'permission' | 'module'> {
  /** Path of names, fixed across releases; Menu Structure preferences refer to it. */
  id: string;
  permission: string | null;
  module: string | null;
  subItems?: MenuSubItem[];
}

export interface MenuAccess {
  isSuperAdmin: boolean;
  enabledModules: readonly string[];
  permissions: readonly string[];
}

export interface MenuLayout {
  hidden?: readonly string[];
  /** Child ids in the user's order, keyed by parent id ('' for the top level). */
  order?: Readonly<Record<string, readonly string[]>>;
}

const slug = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

interface Inherited {
  id: string;
  permission: string | null;
  module: string | null;
}

export function buildMenu(defs: readonly MenuItemDef[], parent?: Inherited): MenuSubItem[] {
  return defs.map((def) => {
    const { subItems, permission, module, ...rest } = def;
    const node: Inherited = {
      id: parent ? `${parent.id}/${slug(def.name)}` : slug(def.name),
      permission: permission !== undefined ? permission : (parent?.permission ?? null),
      module: module !== undefined ? module : (parent?.module ?? null),
    };
    return {
      ...rest,
      ...node,
      subItems: subItems ? buildMenu(subItems, node) : undefined,
    };
  });
}

/** Same rule as the server: the exact key at any scope, or the wildcard. */
export function holdsPermission(permissions: readonly string[], key: string): boolean {
  return permissions.some((p) => {
    const held = p.split(':')[0];
    return held === key || held === '*';
  });
}

export function canOpen(item: MenuSubItem, access: MenuAccess): boolean {
  if (!item.window || item.mock) return false;
  if (item.superAdminOnly) return access.isSuperAdmin;
  if (access.isSuperAdmin) return true;
  if (item.module && !access.enabledModules.includes(item.module)) return false;
  if (item.permission && !holdsPermission(access.permissions, item.permission)) return false;
  return true;
}

export function applyOrder(items: MenuSubItem[], order: readonly string[] | undefined): MenuSubItem[] {
  if (!order?.length) return items;
  const rank = new Map(order.map((id, i) => [id, i]));
  return items
    .map((item, i) => ({ item, key: rank.get(item.id) ?? order.length + i }))
    .sort((a, b) => a.key - b.key)
    .map((x) => x.item);
}

/** Ids of the item that opens `window` and of the folders above it; empty when absent. */
export function pathToWindow(items: readonly MenuSubItem[], window: WindowType): string[] {
  for (const item of items) {
    if (item.window === window) return [item.id];
    if (item.subItems) {
      const below = pathToWindow(item.subItems, window);
      if (below.length) return [item.id, ...below];
    }
  }
  return [];
}

/** Moves one id a place up or down in a sibling list. */
export function moveInOrder(siblings: readonly string[], id: string, delta: -1 | 1): string[] {
  const list = [...siblings];
  const i = list.indexOf(id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= list.length) return list;
  [list[i], list[j]] = [list[j], list[i]];
  return list;
}

/**
 * The menu a user sees: items they can open, and folders holding at least one
 * of them. The user's own layout can only hide or reorder within that, and can
 * never hide Menu Structure itself, which is the only way back.
 */
export function visibleMenu(
  items: readonly MenuSubItem[],
  access: MenuAccess,
  layout: MenuLayout = {},
): MenuSubItem[] {
  const hidden = new Set(layout.hidden ?? []);
  for (const id of pathToWindow(items, 'menuStructure')) hidden.delete(id);
  const walk = (list: readonly MenuSubItem[], parentId: string): MenuSubItem[] => {
    const out: MenuSubItem[] = [];
    for (const item of list) {
      if (hidden.has(item.id)) continue;
      if (item.subItems) {
        const children = walk(item.subItems, item.id);
        if (children.length) out.push({ ...item, subItems: children });
      } else if (canOpen(item, access)) {
        out.push(item);
      }
    }
    return applyOrder(out, layout.order?.[parentId]);
  };
  return walk(items, '');
}

/** Every item id in the tree, depth first. */
export function allIds(items: readonly MenuSubItem[]): string[] {
  return items.flatMap((item) => [item.id, ...(item.subItems ? allIds(item.subItems) : [])]);
}

/** Reads a stored Menu Structure preference, dropping anything malformed. */
export function parseMenuLayout(raw: unknown): MenuLayout {
  if (!raw || typeof raw !== 'object') return {};
  const value = raw as { hidden?: unknown; order?: unknown };
  const strings = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  const order: Record<string, string[]> = {};
  if (value.order && typeof value.order === 'object' && !Array.isArray(value.order)) {
    for (const [key, list] of Object.entries(value.order as Record<string, unknown>)) {
      order[key] = strings(list);
    }
  }
  return { hidden: strings(value.hidden), order };
}
