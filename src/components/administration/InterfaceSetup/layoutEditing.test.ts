import { describe, expect, it } from 'vitest';
import { BLOCK_TYPES, describeBlock, formatColumns, move, newBlock, parseColumns } from './layoutEditing';

describe('layout editing', () => {
  it('reads column numbers as people count them and stores positions', () => {
    expect(parseColumns('1, 3,4')).toEqual({ columns: [0, 2, 3] });
    expect(parseColumns('  ')).toEqual({});
    expect(parseColumns('0').error).toBeTruthy();
    expect(parseColumns('2, x').error).toBeTruthy();
    expect(parseColumns('31').error).toBeTruthy();
    expect(formatColumns([0, 2, 3])).toBe('1, 3, 4');
  });

  it('starts every block type in a shape the server accepts', () => {
    for (const { type } of BLOCK_TYPES) {
      const block = newBlock(type);
      expect(block.type).toBe(type);
      expect(describeBlock(block)).toBeTruthy();
    }
    const fields = newBlock('fields');
    expect(fields.type === 'fields' && fields.items.length).toBeGreaterThan(0);
  });

  it('moves a block and ignores a move off either end', () => {
    expect(move(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
    expect(move(['a', 'b', 'c'], 2, 3)).toEqual(['a', 'b', 'c']);
    expect(move(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c']);
  });
});
