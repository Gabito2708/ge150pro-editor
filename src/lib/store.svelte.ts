// Application state shared by the UI components.
import { GE150Pro } from './device';
import { NAME_LENGTH, PRESET_COUNT, presetLabel, type ExpSettings, type ModuleState, type Preset } from './protocol/preset';
import { moToPreset, presetToMo, type MoFile } from './protocol/mo';
import type { Message } from './protocol/frame';
import type { GlobalEq, SystemSettings } from './protocol/system';
import type { Rhythm } from './protocol/rhythm';
import { runSelfTest, type CheckResult } from './selftest';
import { atSlot, backupFileName, changedSlots, trimName, layoutToFile, moFileName, originsFrom, samePreset, type Layout, type Origin } from './arrange';
import { dirFiles, errorText, pickDirectory } from './files';
import { expTarget } from './catalog';
import { turnedOnPedal, withoutPedalMove } from './exp';
import { originalFor } from './diff';
import { listBackups, ORIGINAL_ID, saveBackup } from './backups';

export interface WriteProgress {
  phase: 'backup' | 'writing' | 'verifying' | 'done' | 'cancelled' | 'failed';
  done: number;
  total: number;
  /** The slot being written (1-based). */
  slot?: number;
  detail?: string;
}

const SEND_INTERVAL_MS = 40;

/** After a request of ours (connect, select, B0), reports answer it rather than show the pedal's own controls. */
const QUIET_MS = 1500;
const PEDAL_ADVICE =
  'While the editor is connected, change things in the editor only: the pedal and the editor get out of step, and unsaved changes can be lost. The expression pedal and its toe switch are fine to use.';

export interface LogEntry {
  /** Increasing per message: the list's key. */
  seq: number;
  t: number;
  dir: 'in' | 'out';
  cmd: number;
  bytes: string;
  /** The whole payload in hex, for the log file. */
  full: string;
}

/** Why opening fails: on Linux usually missing permission for the pedal's hidraw device, elsewhere another program. */
export function openHint(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent): string {
  const inUse = 'It is probably in use by the official GE150PRO app or another browser tab; close that and connect again.';
  if (!/Linux/.test(ua) || /Android|CrOS/.test(ua)) return inUse;
  return 'On Linux this usually means Chrome lacks permission to open the pedal: add the udev rule from the README ("Linux" under Requirements), then unplug and replug the pedal. Otherwise another program or browser tab uses it; close that and connect again.';
}

class EditorState {
  device: GE150Pro | null = $state(null);
  status: 'disconnected' | 'connecting' | 'loading' | 'ready' | 'error' = $state('disconnected');
  error = $state('');
  /**
   * The presets on the pedal. Values, not editable state: a change replaces the array (setPreset), never a preset in
   * place, so comparisons can cache by object (arrange.ts, samePreset) and copies keep identities.
   */
  presets: (Preset | undefined)[] = $state.raw(Array(PRESET_COUNT));
  current = $state(0);
  /** Live (possibly unsaved) state of the current preset. */
  live: Preset | null = $state(null);
  dirty = $state(false);
  /**
   * The pedal's mode now, set by its toe switch: 1 expression, 0 volume (FUN_SWITCH as the pedal reports it in `18`).
   * A live control like the pedal itself: it changes neither `live` nor `dirty`; the preset keeps its stored mode.
   */
  expMode: number | null = $state(null);
  /** The parameter the expression pedal moves was changed here (not by the pedal), so Store keeps the new value. */
  private expEdited = false;
  /** A warning that the pedal's own buttons or knobs were used (null when there is none to show). */
  pedalNotice: string | null = $state(null);
  /** The general warning was shown for this connection. */
  private pedalWarned = false;
  /** Until then (performance.now()), reports answer one of our requests. */
  private quietUntil = 0;
  /** Damaged messages dropped since connecting, and when the last preset arrived (for the read-back after a write). */
  private corrupt = 0;
  private lastPresetAt = 0;
  demo = $state(false);
  system: SystemSettings | null = $state(null);
  globalEq: GlobalEq | null = $state(null);
  spillOver: boolean | null = $state(null);
  /** Results of the last device self-test (null = never run, [] = running). */
  selfTest: CheckResult[] | null = $state(null);
  /** Drum machine state as reported by the pedal (read-only). */
  rhythm: Rhythm | null = $state(null);
  log: LogEntry[] = $state.raw([]);
  private logSeq = 0;
  /** What happened, in words (connects, errors, damaged reports, writes), newest last; kept for the log file. */
  private events: string[] = [];
  /** A/B comparison of the current preset: A is a fixed version, B what you are editing; one of them plays. */
  ab: { index: number; a: Preset; b: Preset | null; playing: 'a' | 'b' } | null = $state.raw(null);
  /** Module slot shown in the parameter panel (0 = FX/COMP … 8 = REVERB). */
  selectedSlot = $state(2);
  /** .mo files in the user-chosen local folder ("COMPUTER" panel). */
  localFiles: { name: string; handle: FileSystemFileHandle }[] = $state([]);
  localSelected = $state('');
  private folder: FileSystemDirectoryHandle | null = null;

  /** A write of an arrangement to the pedal: its progress, or null when none ran. */
  writing: WriteProgress | null = $state(null);
  /** The locked original backup (the factory set), if this browser has one. */
  original: Layout | null = $state.raw(null);
  private origins = $derived(originsFrom(this.original));
  private stopWriting = false;

  /** A pedal is connected, or the demo runs. */
  get online() {
    return !!this.device || this.demo;
  }

  private setPreset(index: number, p: Preset) {
    if (!Number.isInteger(index) || index < 1 || index > PRESET_COUNT) return; // not a slot (a malformed report)
    this.presets = this.presets.with(index - 1, p);
  }

  get loaded() {
    return this.presets.filter(Boolean).length;
  }

  async connect(reuse = false) {
    this.error = '';
    try {
      this.status = 'connecting';
      const dev = reuse ? await GE150Pro.previouslyGranted() : await GE150Pro.request();
      if (!dev) {
        this.status = 'disconnected';
        this.settleReady(new Error('no pedal found'));
        return;
      }
      this.wire(dev);
      this.event(`connecting to ${dev.name}`);
      this.device = dev;
      this.pedalNotice = null;
      this.pedalWarned = false;
      this.status = 'loading';
      try {
        await dev.open();
      } catch (e) {
        this.device = null;
        throw new Error(`Could not open the GE150 Pro (${errorText(e)}). ${openHint()}`);
      }
    } catch (e) {
      this.fail(e);
    }
  }

  /** Offline mode (?demo): generated presets, nothing is sent to hardware. */
  async loadDemo() {
    const { demoPresets } = await import('./demo');
    const presets = demoPresets();
    // the demo's own "original": the generated set; two presets differ from it, to show the M and N marks
    this.demo = true;
    this.original = structuredClone(presets);
    presets[5].modules[2] = { ...presets[5].modules[2], values: presets[5].modules[2].values.map((v, k) => (k === 0 ? Math.max(0, v - 7) : v)) };
    presets[9] = { ...presets[9], name: 'My Tone' };
    this.presets = presets;
    this.status = 'ready';
    this.adoptCurrent(1);
  }

  async disconnect() {
    this.dropPendingSends();
    await this.device?.close();
    this.device = null;
    this.status = 'disconnected';
  }

  private wire(dev: GE150Pro) {
    dev.on('corrupt', (detail) => {
      this.corrupt++;
      this.event(`damaged report dropped: ${detail}`);
      if (this.status === 'loading' && !this.writing) console.warn(detail);
    });
    dev.on('preset', (p) => {
      this.lastPresetAt = Date.now();
      this.setPreset(p.index, p);
      if (p.index === this.current && !this.dirty) this.live = structuredClone(p);
      if (this.loaded === PRESET_COUNT && this.status === 'loading') {
        this.status = 'ready';
        this.settleReady();
        // The live-state answers to the connect sequence's B0 arrive before the preset dump has
        // finished, so ask again now that the stored copy exists to compare against.
        this.quiet();
        dev.requestCurrent();
      }
    });
    dev.on('switched', (index) => {
      const name = this.dirty && this.live ? trimName(this.live.name) || presetLabel(this.live.index) : null;
      this.pedalControlsUsed(name ? `The pedal switched presets itself, so the unsaved changes to "${name}" are gone.` : 'The pedal switched presets itself.', true);
      this.adoptCurrent(index);
    });
    dev.on('current', (index) => this.adoptCurrent(index));
    dev.on('system', (s) => (this.system = s));
    // Changed on the pedal itself: update the UI only, never echo back.
    dev.on('systemChange', (patch) => {
      if (this.system) this.system = { ...this.system, ...patch };
      this.pedalControlsUsed("A setting was changed in the pedal's menu.");
    });
    dev.on('exp', ({ FUN_SWITCH, ...rest }) => {
      if (FUN_SWITCH !== undefined) this.expMode = FUN_SWITCH; // the toe switch (or a report of the current mode)
      if (!this.live || Object.keys(rest).length === 0) return;
      const exp = this.live.exp;
      if (Object.entries(rest).some(([k, v]) => exp[k as keyof ExpSettings] !== v)) this.pedalControlsUsed("The EXP settings were changed in the pedal's menu.");
      this.live.exp = { ...this.live.exp, ...rest };
      this.markDirtyIfChanged();
    });
    dev.on('rhythm', (r) => (this.rhythm = r));
    dev.on('globalEq', (eq) => (this.globalEq = eq));
    dev.on('spillOver', (on) => (this.spillOver = on));
    dev.on('module', (slot, m) => {
      if (!this.live) return;
      if (turnedOnPedal(this.live, slot, m)) this.pedalControlsUsed("A knob or switch on the pedal was used.");
      this.live.modules[slot] = m;
      this.markDirtyIfChanged();
    });
    dev.on('message', (m: Message, dir) => {
      const hex = [...m.payload].map((b) => b.toString(16).padStart(2, '0'));
      const bytes = hex.slice(0, 24).join(' ');
      this.log = [{ seq: ++this.logSeq, t: Date.now(), dir, cmd: m.cmd, bytes, full: hex.join(' ') }, ...this.log.slice(0, 1499)];
    });
    dev.on('disconnect', () => {
      this.event('pedal disconnected');
      this.device = null;
      this.status = 'disconnected';
      this.settleReady(new Error('the pedal was disconnected'));
    });
    dev.on('error', (e) => this.fail(e));
  }

  /**
   * The live preset as Store keeps it. Where the expression pedal has moved its parameter, that is playing, not an
   * edit: the stored value stays (unless the parameter was changed here). The toe-switch mode never reaches `live`.
   */
  private storable(): Preset | null {
    if (!this.live) return null;
    const p = $state.snapshot(this.live) as Preset;
    return this.expEdited ? p : withoutPedalMove(p, this.presets[p.index - 1]);
  }

  /** Reports in the next QUIET_MS answer a request of ours. */
  private quiet() {
    this.quietUntil = Math.max(this.quietUntil, performance.now() + QUIET_MS);
  }

  /**
   * The pedal's own controls were used. `what` says how; the advice follows. Reports answering our own requests, a
   * write in progress and the loading at connect do not count. A preset switch with lost changes is always told; other
   * uses once per connection.
   */
  private pedalControlsUsed(what: string, always = false) {
    if (!always && (this.status !== 'ready' || this.busy || performance.now() < this.quietUntil || this.pedalWarned)) return;
    this.pedalWarned = true;
    this.pedalNotice = `${what} ${PEDAL_ADVICE}`;
  }

  dismissPedalNotice() {
    this.pedalNotice = null;
  }

  /** Live state reported by the pedal differs from the stored preset: unsaved changes exist. */
  private markDirtyIfChanged() {
    const live = this.storable();
    const stored = live && this.presets[live.index - 1];
    if (!live || !stored || this.dirty) return;
    const sig = (p: Preset) => JSON.stringify([p.modules, p.exp]);
    if (sig(live) !== sig(stored)) this.dirty = true;
  }

  private adoptCurrent(index: number) {
    if (index < 1 || index > PRESET_COUNT) return;
    if (index !== this.current) this.dropPendingSends(); // edits of the preset left behind must not reach the new one
    this.current = index;
    const p = this.presets[index - 1];
    this.live = p ? structuredClone(p) : null;
    this.expMode = p ? p.exp.FUN_SWITCH : null; // until the pedal reports otherwise
    this.expEdited = false;
    this.dirty = false;
  }

  async select(index: number) {
    if (!this.online) return;
    this.dropPendingSends();
    // the editor switches first, so edits made while the pedal loads the preset (SELECT_SETTLE_MS) belong to the new
    // preset, which is where the device queue delivers them
    if (this.ab && this.ab.index !== index) this.ab = null;
    this.adoptCurrent(index);
    this.quiet();
    await this.device?.selectPreset(index);
  }

  /** Fix the current sound as A; what you change from now on is B. */
  setA() {
    const p = this.storable();
    if (p) this.ab = { index: p.index, a: p, b: null, playing: 'b' };
  }

  /** Play A or B: the one playing now keeps its current state, the other is sent to the pedal (unsaved). */
  playAB(which: 'a' | 'b') {
    const ab = this.ab;
    if (!ab || !this.live || ab.index !== this.live.index || ab.playing === which) return;
    const target = which === 'a' ? ab.a : ab.b;
    if (!target) return;
    const now = this.storable()!;
    this.ab = { ...ab, [ab.playing]: now, playing: which };
    this.applyAsEdits(structuredClone($state.snapshot(target)) as Preset);
  }

  clearAB() {
    this.ab = null;
  }

  private event(text: string) {
    this.events = [...this.events.slice(-299), `${new Date().toISOString()} ${text}`];
  }

  /** Everything worth sending when something goes wrong: versions, settings as raw values, events, USB traffic. */
  logFile(): { filename: string; text: string } {
    const now = new Date();
    const lines = [
      'GE150 Pro editor - registro',
      `created: ${now.toISOString()}`,
      `editor: ${import.meta.env.VITE_APP_VERSION ?? 'development build'}`,
      `browser: ${typeof navigator === 'undefined' ? '' : navigator.userAgent}`,
      `device: ${this.device?.name ?? 'not connected'}; status: ${this.status}; presets loaded: ${this.loaded}; damaged reports: ${this.corrupt}`,
      `current preset: ${this.current} ${this.live?.name ?? ''}${this.dirty ? ' (unsaved changes)' : ''}`,
      `system: ${JSON.stringify($state.snapshot(this.system))}`,
      `global EQ (raw): ${JSON.stringify($state.snapshot(this.globalEq))}`,
      `spill-over: ${this.spillOver}`,
      `last error: ${this.error}`,
      `write: ${JSON.stringify($state.snapshot(this.writing))}`,
      '',
      '== events ==',
      ...this.events,
      '',
      '== USB messages, oldest first (direction, time, command, payload) ==',
      ...[...this.log].reverse().map((e) => `${e.dir === 'out' ? '->' : '<-'} ${new Date(e.t).toISOString().slice(11, 23)} ${e.cmd.toString(16).padStart(2, '0')} ${e.full}`),
    ];
    const stamp = now.toISOString().slice(0, 19).replace(/[T:]/g, '-');
    return { filename: `ge150-registro-${stamp}.txt`, text: lines.join('\n') + '\n' };
  }

  /** Real-time edit: update local state now, send at most once per interval per slot. */
  editModule(slot: number, m: ModuleState) {
    if (!this.live || !this.online) return;
    const t = expTarget(this.live.exp, this.live.modules);
    if (t?.spec && t.slot === slot && m.values[t.spec.pos] !== this.live.modules[slot].values[t.spec.pos]) this.expEdited = true;
    this.live.modules[slot] = m;
    this.dirty = true;
    const send = $state.snapshot(m) as ModuleState;
    this.throttled(`module${slot}`, () => this.device?.setModule(slot, send));
  }

  /** Set/read-back/restore checks against the pedal; leaves the live state and dirty flag as found. */
  async runSelfTest() {
    const dev = this.device;
    if (!dev || this.selfTest?.length === 0) return;
    const dirty = this.dirty;
    this.selfTest = [];
    try {
      await runSelfTest(dev, (r) => (this.selfTest = [...(this.selfTest ?? []), r]));
    } finally {
      this.dirty = dirty;
    }
  }

  /**
   * Play the expression pedal from the editor: set the parameter it moves, as the pedal would. Like the pedal, this is
   * playing, not an edit (no unsaved change; Store keeps the preset's value). Only in EXP mode, as on the pedal.
   */
  playExp(raw: number) {
    const live = this.live;
    if (!live || !this.online || this.expMode !== 1) return;
    const t = expTarget(live.exp, live.modules);
    if (!t?.spec) return;
    const m = { ...live.modules[t.slot], values: live.modules[t.slot].values.with(t.spec.pos, raw) };
    live.modules[t.slot] = m;
    const send = $state.snapshot(m) as ModuleState;
    this.throttled(`module${t.slot}`, () => this.device?.setModule(t.slot, send));
  }

  /** The toe switch from the editor: EXP or volume mode now. The preset keeps its own mode (FUNCTION). */
  toe() {
    const live = this.live;
    if (!live || !this.online) return;
    const mode = this.expMode === 1 ? 0 : 1;
    this.expMode = mode;
    this.device?.setExpFunction({ ...($state.snapshot(live.exp) as ExpSettings), FUN_SWITCH: mode });
  }

  /** Real-time EXP edit of the current preset (not stored until store()). */
  editExp(patch: Partial<ExpSettings>) {
    if (!this.live || !this.online) return;
    const exp = { ...this.live.exp, ...patch };
    this.live.exp = exp;
    if (patch.FUN_SWITCH !== undefined) this.expMode = patch.FUN_SWITCH;
    this.dirty = true;
    const d = this.device;
    if (!d) return;
    if ('MODULE_CTRL' in patch || 'PARA_CTRL' in patch || 'FUN_SWITCH' in patch) d.setExpFunction(exp);
    if ('VOL_SWITCH' in patch || 'VOL_MIN' in patch || 'VOL_MAX' in patch) {
      const send = $state.snapshot(exp) as ExpSettings;
      this.throttled('expvol', () => d.setExpVolume(send));
    }
  }

  /** Store the current preset; resolves once the pedal has acknowledged it. */
  async store(name?: string) {
    const dev = this.device;
    if (!this.live || (!dev && !this.demo)) return;
    if (name !== undefined) this.live.name = name.slice(0, NAME_LENGTH);
    const sent = this.storable()!;
    if (dev) await dev.storeConfirmed(sent); // (the demo has no pedal: keep the preset here, as a store would)
    this.commitStored(sent);
  }

  /**
   * `p` is stored: the saved copy of its slot. If it is still the live preset and nothing was edited since it was
   * sent, nothing is unsaved. Storing also loads the stored values into the sound (observed 2026-11-14): send back what
   * differs in the live state (the expression pedal's value, edits made meanwhile), so the sound stays as shown.
   */
  private commitStored(p: Preset) {
    this.setPreset(p.index, p);
    if (!this.live || this.live.index !== p.index) return;
    const sig = (x: Preset) => JSON.stringify([x.name, x.modules, x.exp]);
    if (sig(this.storable()!) === sig(p)) {
      this.expEdited = false;
      this.dirty = false;
    }
    const live = $state.snapshot(this.live) as Preset;
    live.modules.forEach((m, s) => {
      if (m.values.some((v, i) => v !== p.modules[s].values[i])) this.device?.setModule(s, m);
    });
  }

  async rename(name: string) {
    renamedHook?.(this.live?.name, name);
    if (!this.live || !this.device) return;
    const trimmed = name.slice(0, NAME_LENGTH);
    await this.device.renamePreset(this.live.index, trimmed);
    this.live.name = trimmed;
    const stored = this.presets[this.live.index - 1];
    if (stored) this.setPreset(this.live.index, { ...stored, name: trimmed });
  }

  exportMo(): { filename: string; json: string } | null {
    const p = this.storable();
    if (!p) return null;
    const mo = presetToMo(p);
    return { filename: moFileName(p), json: JSON.stringify(mo, null, 4) };
  }

  /** Load a .mo file into the current slot as live (unsaved) edits and send it to the device. */
  importMo(text: string) {
    if (!this.live) throw new Error('select a preset first');
    this.applyAsEdits(moToPreset(JSON.parse(text) as MoFile, this.live.index));
  }

  /** Another preset's sound and name into the current slot, as live (unsaved) edits sent to the device. */
  private applyAsEdits(p: Preset) {
    if (!this.live) return;
    p.modules.forEach((m, slot) => this.editModule(slot, structuredClone(m)));
    this.live.name = p.name;
    this.editExp({ ...p.exp });
  }

  /** The original preset with the current preset's name (null without an original set or such a name). */
  get originalPreset(): Preset | null {
    return this.live ? originalFor(this.live, this.original) : null;
  }

  /** The original preset's sound into the current slot as unsaved edits; Save stores it, Revert goes back. */
  restoreOriginal() {
    const o = this.originalPreset;
    if (o) this.applyAsEdits(o);
  }

  /** Apply one system setting locally and send it (system settings take effect immediately). */
  updateSystem(patch: Partial<SystemSettings>) {
    if (!this.system) return;
    const next = { ...this.system, ...patch };
    this.system = next;
    const d = this.device;
    if (!d) return;
    if (patch.inputLevel !== undefined) this.throttled('input', () => d.setInputLevel(next.inputLevel));
    if (patch.brightness !== undefined) this.throttled('bright', () => d.setBrightness(next.brightness));
    if (patch.otgLevel !== undefined) this.throttled('otg', () => d.setOtgLevel(next.otgLevel));
    if (patch.cabLeft !== undefined || patch.cabRight !== undefined) d.setCabOut(next.cabLeft, next.cabRight);
    if (patch.language !== undefined) d.setLanguage(next.language);
  }

  updateGlobalEq(eq: GlobalEq) {
    this.globalEq = eq;
    const d = this.device;
    if (d) this.throttled('eq', () => d.setGlobalEq($state.snapshot(this.globalEq!) as GlobalEq));
  }

  setSpillOver(on: boolean) {
    this.spillOver = on;
    this.device?.setSpillOver(on);
  }

  /** Latest pending send per key while that key is cooling down; null = cooling down, nothing pending. */
  private pendingSends = new Map<string, (() => void) | null>();

  /** Forget sends still waiting in the throttle (another preset, a revert, a disconnect). */
  private dropPendingSends() {
    this.pendingSends.clear();
    this.sendGeneration++;
  }
  private sendGeneration = 0;

  /** Send immediately, then at most once per interval with the latest value. */
  private throttled(key: string, send: () => void) {
    if (this.pendingSends.has(key)) {
      this.pendingSends.set(key, send);
      return;
    }
    send();
    this.pendingSends.set(key, null);
    const generation = this.sendGeneration;
    const tick = () => {
      if (generation !== this.sendGeneration) return; // dropped (dropPendingSends): this chain ends
      const next = this.pendingSends.get(key);
      if (next) {
        this.pendingSends.set(key, null);
        next();
        setTimeout(tick, SEND_INTERVAL_MS);
      } else this.pendingSends.delete(key);
    };
    setTimeout(tick, SEND_INTERVAL_MS);
  }

  /** Whole-device backup as JSON: every preset in .mo form plus system settings. */
  exportBackup(): { filename: string; json: string } | null {
    if (this.loaded === 0) return null;
    const created = new Date().toISOString();
    const name = 'Pedal and system settings';
    const data = {
      ...layoutToFile(this.pedalLayout(), name, created),
      system: $state.snapshot(this.system),
      globalEq: $state.snapshot(this.globalEq),
      spillOver: this.spillOver,
    };
    return { filename: backupFileName(name, created), json: JSON.stringify(data, null, 1) };
  }

  async loadOriginal() {
    let original: Layout | null = null;
    try {
      original = (await listBackups()).find((b) => b.id === ORIGINAL_ID)?.layout ?? null;
    } catch {
      // no IndexedDB (private window): no original
    }
    if (!this.demo) this.original = original; // the demo brings its own
  }

  /** How a preset relates to the original set: empty, original, modified or new (null without an original). */
  originOf(p: Preset | null | undefined): Origin | null {
    return this.origins(p);
  }

  /** A write to the pedal is running. */
  get busy() {
    return !!this.writing && ['backup', 'writing', 'verifying'].includes(this.writing.phase);
  }

  /** What the pedal holds now, as a layout. */
  pedalLayout(): Layout {
    return this.presets.map((p) => p ?? null);
  }

  /**
   * Write every slot whose preset differs in `target` (select it, store, wait for the acknowledgement), after saving
   * a backup of the pedal as it is. Then read every preset back and compare. Stops between presets on cancelWrite().
   */
  async writeLayout(target: Layout) {
    if (this.busy) return;
    const pedal = this.pedalLayout();
    if (pedal.some((p) => !p)) throw new Error('the presets have not all loaded yet');
    const slots = changedSlots(pedal, target);
    const total = slots.length;
    this.stopWriting = false;
    const back = this.current;
    const written: number[] = [];
    try {
      this.writing = { phase: 'backup', done: 0, total };
      // (demo mode has no pedal to back up, and shares this browser's backups with the real editor)
      if (this.device) await saveBackup({ name: 'Pedal before writing', source: 'pedal', locked: false, layout: pedal });
      for (const i of slots) {
        if (this.stopWriting) break;
        this.writing = { phase: 'writing', done: written.length, total, slot: i };
        const p = atSlot(target[i - 1]!, i);
        if (this.device) await this.device.writePreset(p);
        else await new Promise((r) => setTimeout(r, 25)); // demo: no pedal
        this.setPreset(i, p);
        written.push(i);
      }
      if (back >= 1) {
        // back to the preset that was selected before the write
        if (this.device) await this.device.selectPreset(back);
        this.adoptCurrent(back);
      }
      const cancelled = this.stopWriting;
      this.writing = { phase: 'verifying', done: written.length, total };
      const wrong = await this.verify(target, written);
      if (wrong.length) throw new Error(`read back differs in ${wrong.length} slot(s): ${wrong.slice(0, 8).join(', ')}`);
      this.writing = {
        phase: cancelled ? 'cancelled' : 'done',
        done: written.length,
        total,
        detail: cancelled ? `Stopped after ${written.length} of ${total}; the backup holds the pedal as it was.` : `${written.length} presets written and read back.`,
      };
      this.event(`write: ${this.writing.detail}`);
    } catch (e) {
      this.writing = { phase: 'failed', done: written.length, total, detail: errorText(e) };
      this.event(`write failed after ${written.length} of ${total}: ${errorText(e)}`);
    }
  }

  cancelWrite() {
    this.stopWriting = true;
  }

  /**
   * Read every preset again (the connect sequence) and list written slots that differ from the target. A preset that
   * arrives damaged is dropped; when the dump ends with some missing, the pedal is asked again (up to 3 times),
   * keeping what already arrived in this read-back.
   */
  private async verify(target: Layout, written: number[]): Promise<string[]> {
    if (this.device) {
      const inApp = 'AndroidHid' in window;
      this.presets = Array(PRESET_COUNT);
      for (let attempt = 1; ; attempt++) {
        const kept = this.presets;
        await this.disconnect();
        this.presets = kept;
        // The pedal needs a moment after its USB interface was released before it answers again.
        await sleep(inApp ? 800 : 50);
        this.lastPresetAt = Date.now();
        await this.connect(true);
        const outcome = await this.dumpFinished(inApp ? 6000 : 3000, inApp ? 180000 : 20000);
        if (outcome === 'ready') break;
        if (outcome !== 'stalled' || attempt >= 3) {
          const missing = PRESET_COUNT - this.loaded;
          throw new Error(
            outcome === 'stalled'
              ? `${missing} preset(s) arrived damaged over USB and could not be read back; the presets were written. Disconnect and connect the pedal to check them`
              : `could not read the presets back: ${outcome}`,
          );
        }
      }
    }
    return written.filter((i) => !samePreset(this.presets[i - 1], target[i - 1])).map((i) => presetLabel(i));
  }

  /** Waits until all presets have loaded ('ready'), none has come for `idleMs` ('stalled'), or an error text. */
  private async dumpFinished(idleMs: number, totalMs: number): Promise<string> {
    const start = Date.now();
    for (;;) {
      if (this.status === 'ready') return 'ready';
      if (this.status === 'error') return this.error || 'error';
      if (this.status === 'disconnected' && !this.device) return 'no pedal found';
      const now = Date.now();
      if (now - this.lastPresetAt > idleMs) return 'stalled';
      if (now - start > totalMs) return `not loaded within ${totalMs / 1000} s`;
      await sleep(200);
    }
  }

  /** The previous/next preset, wrapping around 1..200. */
  neighbor(delta: number) {
    const from = this.current || 1;
    return ((from - 1 + delta + PRESET_COUNT) % PRESET_COUNT) + 1;
  }

  async chooseFolder() {
    const dir = await pickDirectory('ge150-presets');
    if (!dir) return;
    this.folder = dir;
    await this.refreshFolder();
  }

  async refreshFolder() {
    if (!this.folder) return;
    const files: { name: string; handle: FileSystemFileHandle }[] = [];
    for await (const f of dirFiles(this.folder)) {
      if (f.name.toLowerCase().endsWith('.mo')) files.push({ name: f.name.replace(/\.mo$/i, ''), handle: f });
    }
    this.localFiles = files.sort((a, b) => a.name.localeCompare(b.name));
  }

  /** Load a local .mo into the current preset as live, unsaved edits. */
  async loadLocal(name: string) {
    const f = this.localFiles.find((x) => x.name === name);
    if (!f) return;
    this.importMo(await (await f.handle.getFile()).text());
    this.localSelected = name;
  }

  revert() {
    this.dropPendingSends();
    this.adoptCurrent(this.current);
    // Restore the device's live state to the stored preset.
    this.live?.modules.forEach((m, slot) => this.device?.setModule(slot, $state.snapshot(m) as ModuleState));
    if (this.live && this.device) {
      const exp = $state.snapshot(this.live.exp) as ExpSettings;
      this.device.setExpFunction(exp);
      this.device.setExpVolume(exp);
    }
  }

  /** Who waits for all presets to load (whenReady). */
  private readyWaiters: { resolve: () => void; reject: (e: Error) => void }[] = [];

  /** Resolves once all presets have loaded; rejects on a failure, a disconnect or after `timeoutMs`. */
  whenReady(timeoutMs: number): Promise<void> {
    if (this.status === 'ready') return Promise.resolve();
    return new Promise((resolve, reject) => {
      const waiter = {
        resolve: () => (clearTimeout(timer), resolve()),
        reject: (e: Error) => (clearTimeout(timer), reject(e)),
      };
      const timer = setTimeout(() => {
        this.readyWaiters = this.readyWaiters.filter((w) => w !== waiter); // only this waiter times out
        reject(new Error(`not loaded within ${timeoutMs / 1000} s`));
      }, timeoutMs);
      this.readyWaiters.push(waiter);
    });
  }

  private settleReady(error?: Error) {
    const waiters = this.readyWaiters;
    this.readyWaiters = [];
    for (const w of waiters) error ? w.reject(error) : w.resolve();
  }

  private fail(e: unknown) {
    this.event(`error: ${errorText(e)}`);
    this.error = errorText(e);
    this.status = 'error';
    this.settleReady(e instanceof Error ? e : new Error(this.error));
  }
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Called before a rename with the old and new name (notes and stars follow the preset). */
let renamedHook: ((from: string | undefined, to: string) => void) | null = null;
export const onRenamed = (f: (from: string | undefined, to: string) => void) => (renamedHook = f);

export const editor = new EditorState();
