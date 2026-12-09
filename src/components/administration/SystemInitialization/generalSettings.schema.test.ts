import { describe, expect, it } from 'vitest';
import { GENERAL_SETTINGS_TABS, visibleTabs, type TabSpec } from './generalSettings.schema';

const fieldsOf = (tabs: TabSpec[]) =>
  tabs.flatMap((t) => t.sections.flatMap((s) => s.fields.map((f) => ({ group: t.group, ...f }))));

describe('General Settings tagging', () => {
  it('shows only the settings some code reads today', () => {
    const shown = fieldsOf(visibleTabs()).map((f) => `${f.group}.${f.key}`).sort();
    // A stage that connects a setting removes its stage number and adds it here.
    expect(shown).toEqual([
      'budget.blockDeviationFromBudget',
      'budget.budgetInitialization',
      'cockpit.kpiRefreshSeconds',
      'display.dateFormat',
    ]);
  });

  it('never offers a group the generic settings endpoint refuses to write', () => {
    const groups = GENERAL_SETTINGS_TABS.map((t) => t.group);
    expect(groups).not.toContain('security');
    expect(groups).not.toContain('server_print');
  });

  it('gives every hidden setting a stage between 2 and 12', () => {
    const hidden = fieldsOf(GENERAL_SETTINGS_TABS).filter((f) => f.stage !== undefined);
    expect(hidden.length).toBeGreaterThan(0);
    for (const f of hidden) {
      expect(Number.isInteger(f.stage), f.key).toBe(true);
      expect(f.stage, f.key).toBeGreaterThanOrEqual(2);
      expect(f.stage, f.key).toBeLessThanOrEqual(12);
    }
  });

  it('keeps keys unique within a group', () => {
    const keys = fieldsOf(GENERAL_SETTINGS_TABS).map((f) => `${f.group}.${f.key}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('never shows a setting that depends on a hidden one', () => {
    for (const tab of visibleTabs()) {
      const shown = new Set(tab.sections.flatMap((s) => s.fields.map((f) => f.key)));
      for (const s of tab.sections) {
        for (const f of s.fields) if (f.dependsOn) expect(shown.has(f.dependsOn), f.key).toBe(true);
      }
    }
  });

  it('drops sections and tabs that have nothing left to show', () => {
    const tabs: TabSpec[] = [
      {
        key: 'A', label: 'A', group: 'a',
        sections: [
          { title: 'later', fields: [{ key: 'x', label: 'X', type: 'checkbox', default: false, stage: 4 }] },
          { title: 'now', fields: [{ key: 'y', label: 'Y', type: 'checkbox', default: false }] },
        ],
      },
      {
        key: 'B', label: 'B', group: 'b',
        sections: [{ title: 'later', fields: [{ key: 'z', label: 'Z', type: 'text', default: '', stage: 6 }] }],
      },
    ];
    const out = visibleTabs(tabs);
    expect(out.map((t) => t.key)).toEqual(['A']);
    expect(out[0].sections.map((s) => s.title)).toEqual(['now']);
  });
});
