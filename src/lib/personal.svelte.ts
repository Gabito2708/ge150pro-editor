// What the player keeps on this device about their presets: notes, favourites and setlists. Kept in localStorage
// (per device and browser); presets are found by name, so notes and stars follow a preset that is moved to another slot.
import { trimName } from './arrange';

export interface SetlistEntry {
  /** Preset slot (1-based) at the time it was added, and its name: the slot is used first, the name when it moved. */
  slot: number;
  name: string;
  /** Song or part, as the player calls it ("Intro", "Coro"). */
  label: string;
}

export interface Setlist {
  id: string;
  name: string;
  entries: SetlistEntry[];
}

const KEY = 'ge150-personal-v1';

interface Saved {
  notes: Record<string, string>;
  favorites: string[];
  setlists: Setlist[];
}

function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<Saved>;
      return { notes: s.notes ?? {}, favorites: s.favorites ?? [], setlists: s.setlists ?? [] };
    }
  } catch {
    // no storage (private window) or damaged data: start empty
  }
  return { notes: {}, favorites: [], setlists: [] };
}

/** The key a preset is kept under: its trimmed name (an empty name has nothing to keep). */
export const nameKey = (name: string | undefined) => trimName(name ?? '').toUpperCase();

class Personal {
  notes: Record<string, string> = $state({});
  favorites: string[] = $state([]);
  setlists: Setlist[] = $state([]);

  constructor() {
    const s = load();
    this.notes = s.notes;
    this.favorites = s.favorites;
    this.setlists = s.setlists;
  }

  private save() {
    try {
      localStorage.setItem(KEY, JSON.stringify($state.snapshot({ notes: this.notes, favorites: this.favorites, setlists: this.setlists })));
    } catch {
      // storage full or unavailable: kept until the app closes
    }
  }

  note(name: string | undefined): string {
    const k = nameKey(name);
    return k ? (this.notes[k] ?? '') : '';
  }

  setNote(name: string | undefined, text: string) {
    const k = nameKey(name);
    if (!k) return;
    const next = { ...this.notes };
    if (text.trim()) next[k] = text;
    else delete next[k];
    this.notes = next;
    this.save();
  }

  isFavorite(name: string | undefined): boolean {
    const k = nameKey(name);
    return !!k && this.favorites.includes(k);
  }

  toggleFavorite(name: string | undefined) {
    const k = nameKey(name);
    if (!k) return;
    this.favorites = this.favorites.includes(k) ? this.favorites.filter((f) => f !== k) : [...this.favorites, k];
    this.save();
  }

  /** A preset was renamed: its note and star go with it. */
  renamed(from: string | undefined, to: string | undefined) {
    const a = nameKey(from);
    const b = nameKey(to);
    if (!a || !b || a === b) return;
    if (this.notes[a] !== undefined) {
      const next = { ...this.notes, [b]: this.notes[a] };
      delete next[a];
      this.notes = next;
    }
    if (this.favorites.includes(a)) this.favorites = [...this.favorites.filter((f) => f !== a && f !== b), b];
    this.save();
  }

  saveSetlist(list: Setlist) {
    const i = this.setlists.findIndex((s) => s.id === list.id);
    this.setlists = i < 0 ? [...this.setlists, list] : this.setlists.map((s) => (s.id === list.id ? list : s));
    this.save();
  }

  deleteSetlist(id: string) {
    this.setlists = this.setlists.filter((s) => s.id !== id);
    this.save();
  }
}

export const personal = new Personal();

/**
 * Where a setlist entry plays now: its slot when that slot still holds the same name, otherwise the slot that holds
 * that name (it was moved), otherwise its old slot.
 */
export function entrySlot(e: SetlistEntry, presets: ({ name: string } | undefined | null)[]): { slot: number; moved: boolean; missing: boolean } {
  const k = nameKey(e.name);
  if (nameKey(presets[e.slot - 1]?.name) === k) return { slot: e.slot, moved: false, missing: false };
  const found = presets.findIndex((p) => nameKey(p?.name) === k);
  if (k && found >= 0) return { slot: found + 1, moved: true, missing: false };
  return { slot: e.slot, moved: false, missing: true };
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
