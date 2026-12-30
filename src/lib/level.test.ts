import { describe, expect, it } from 'vitest';
import { loudness, median, suggestMst } from './level';
import { entrySlot } from './personal.svelte';

describe('level', () => {
  it('ignores silence and pauses between strums', () => {
    expect(loudness([...Array(20).fill(-90), ...Array(20).fill(-20), ...Array(5).fill(-50)])).toBeCloseTo(-20, 5);
    expect(loudness(Array(30).fill(-80))).toBeNull();
  });
  it('averages energy, not decibels', () => {
    expect(loudness([...Array(10).fill(-20), ...Array(10).fill(-26)])!).toBeCloseTo(-22.04, 1);
  });
  it('brings presets to the median, within the MST range', () => {
    expect(median([-30, -20, -10])).toBe(-20);
    expect(median([-30, -20])).toBe(-25);
    expect(suggestMst(50, 4)).toBe(58);
    expect(suggestMst(95, 10)).toBe(100);
    expect(suggestMst(3, -6)).toBe(0);
  });
});

describe('setlist entries', () => {
  const presets = [{ name: 'Clean' }, { name: 'Lead' }, { name: 'Worship   ' }];
  it('play their slot, or follow a preset that moved, or keep the old slot', () => {
    expect(entrySlot({ slot: 2, name: 'Lead', label: '' }, presets)).toEqual({ slot: 2, moved: false, missing: false });
    expect(entrySlot({ slot: 1, name: 'Worship', label: '' }, presets)).toEqual({ slot: 3, moved: true, missing: false });
    expect(entrySlot({ slot: 1, name: 'Gone', label: '' }, presets)).toEqual({ slot: 1, moved: false, missing: true });
  });
});
