import { create } from 'zustand';

export type PropertyKind = 'bp' | 'item';

export interface PropertySelection {
  ignore: boolean;
  link: 'or' | 'and';
  exactlyMatch: boolean;
  selected: number[];
}

const initial = (): PropertySelection => ({ ignore: true, link: 'and', exactlyMatch: false, selected: [] });

export const usePropertySelection = create<{
  bp: PropertySelection;
  item: PropertySelection;
  setSel: (k: PropertyKind, s: PropertySelection) => void;
}>((set) => ({
  bp: initial(),
  item: initial(),
  setSel: (k, s) => set({ [k]: s } as Pick<{ bp: PropertySelection; item: PropertySelection }, PropertyKind>),
}));

export const selectedPropertyNumbers = (s: PropertySelection) =>
  s.ignore ? [] : [...s.selected].sort((a, b) => a - b).map((i) => i + 1);

export const propertySummary = (s: PropertySelection) =>
  s.ignore || s.selected.length === 0
    ? 'Ignore'
    : `${s.link === 'and' ? 'And' : 'Or'}: ${[...s.selected].sort((a, b) => a - b).map((i) => i + 1).join(', ')}`;
