<script lang="ts">
  import { onMount } from 'svelte';
  import ModuleIcon from './components/ModuleIcon.svelte';
  import ModulePanel from './components/ModulePanel.svelte';
  import SystemPanel from './components/SystemPanel.svelte';
  import ExpPanel from './components/ExpPanel.svelte';
  import DiffDialog from './components/DiffDialog.svelte';
  import { sameSound } from './lib/arrange';
  import Dialog from './components/Dialog.svelte';
  import ArrangeDialog from './components/ArrangeDialog.svelte';
  import WelcomeDialog, { firstInSession, termsAccepted } from './components/WelcomeDialog.svelte';
  import DesktopOnly, { isPhone } from './components/DesktopOnly.svelte';
  import Toggle from './components/Toggle.svelte';
  import LiveMode from './components/LiveMode.svelte';
  import SetlistMode from './components/SetlistMode.svelte';
  import LibraryDialog from './components/LibraryDialog.svelte';
  import LevelDialog from './components/LevelDialog.svelte';
  import CopyModuleDialog from './components/CopyModuleDialog.svelte';
  import { personal } from './lib/personal.svelte';
  import type { Layout } from './lib/arrange';
  import { catalog, expTarget, rawFraction } from './lib/catalog';
  import { GE150Pro } from './lib/device';
  import { paddedLabel, PRESET_COUNT, presetLabel, type Preset } from './lib/protocol/preset';
  import { RHYTHM_MODES, styleName } from './lib/protocol/rhythm';
  import { revealInList } from './lib/scroll';
  import { expLabel } from './lib/protocol/exp';
  import { editor, onRenamed } from './lib/store.svelte';
  import { askPresetName, downloadText, errorText, folderSupported } from './lib/files';
  import { trimName } from './lib/arrange';

  const supported = GE150Pro.supported();
  let showSettings = $state(false);
  let showSystem = $state(false);
  let showExp = $state(false);
  let showDiff = $state(false);
  /** What each step of the signal chain does (tooltips on the chain buttons). */
  const CHAIN_HELP = [
    'Wah, compressor and other effects that shape the raw guitar signal before any distortion.',
    'Overdrive, distortion, fuzz and boost pedals, in front of the amp.',
    'The amp model: its gain and tone stack. Most of the basic sound comes from here.',
    'The speaker cabinet the amp plays through: a cabinet model or a user IR.',
    'Noise gate: mutes hiss and hum while you are not playing.',
    'Equalizer after the amp: fine-tunes the tone of the whole sound.',
    'Modulation: chorus, phaser, flanger, tremolo, vibrato and similar.',
    'Delay: echoes of what you play.',
    'Reverb: the sound of a room, hall or spring, last in the chain.',
  ];
  const chainTitle = (slot: number, name: string, on: boolean) =>
    `${slot + 1} of 9 · ${name}${on ? '' : ' (off)'}: ${CHAIN_HELP[slot] ?? ''} The guitar signal runs through the chain from left to right; click to edit this step.`;
  /** The current preset's mark from its live values, so unsaved changes show at once (a snapshot: originOf caches per object). */
  const liveOrigin = $derived(editor.live ? editor.originOf($state.snapshot(editor.live) as Preset) : null);
  /** Differences worth reviewing: unsaved changes, or another sound than the original preset of the same name. */
  const differs = $derived(!!editor.live && (editor.dirty || (!!editor.originalPreset && !sameSound(editor.originalPreset, editor.live))));
  /** The pedal's mode now (toe switch): EXP moves the assigned parameter, VOL the volume, OFF when that one is off. */
  const expMode = $derived.by(() => {
    const exp = editor.live?.exp;
    if (!exp || editor.expMode === null) return 'EXP';
    if (editor.expMode === 1) return 'EXP';
    return exp.VOL_SWITCH === 1 ? 'VOL' : 'OFF';
  });
  /** Where the expression pedal stands, 0..100 (EXP mode only: in volume mode the pedal reports nothing). */
  const expFill = $derived.by(() => {
    const live = editor.live;
    const t = live && expMode === 'EXP' ? expTarget(live.exp, live.modules) : null;
    return t?.spec && live ? rawFraction(t.spec, live.modules[t.slot].values[t.spec.pos]) * 100 : 0;
  });
  let showArrange = $state(false);
  /** Changes prepared elsewhere (module copy, restore, levels) that open in Arrange to be written. */
  let arrangeInitial: { layout: Layout; what: string; note: string } | undefined = $state();
  function openArrange(layout: Layout, what: string, note: string) {
    arrangeInitial = { layout, what, note };
    showCopy = showLevel = showSystem = false;
    showArrange = true;
  }
  let showSetlist = $state(false);
  let showLibrary = $state(false);
  let showLevel = $state(false);
  let showCopy = $state(false);
  let showNote = $state(false);
  let onlyFavorites = $state(false);
  onRenamed((from, to) => personal.renamed(from, to));
  const liveName = $derived(editor.live ? trimName(editor.live.name) : '');
  /** The first-visit panel: what this is, the factory presets, the risk. */
  let showWelcome = $state(!termsAccepted());
  /** Opened from the About button after the terms were accepted: a plain dialog. */
  let welcomeAccepted = $state(false);
  function showAbout() {
    welcomeAccepted = termsAccepted();
    showWelcome = true;
  }
  let notice = $state('');
  /** On a phone, a notice instead of the editor, until "Show it anyway". */
  let phone = $state(isPhone());

  onMount(() => {
    if (phone) return;
    start();
  });

  async function start() {
    editor.loadOriginal();
    if (new URLSearchParams(location.search).has('demo')) return editor.loadDemo();
    if (supported) await editor.connect(true);
    // In the Android app, plugging the pedal back in reconnects by itself (the app already has the USB permission).
    if (inApp)
      navigator.hid.addEventListener('connect', () => {
        if (!editor.device && !editor.busy && editor.status !== 'connecting') editor.connect(true);
      });
    // no pedal at the start of a browser session: the About panel says what this is and what to do (the first-visit
    // panel, when it shows, counts as that)
    if (!editor.device && firstInSession() && !showWelcome) showAbout();
  }

  function showAnyway() {
    phone = false;
    start();
  }

  let presetList: HTMLOListElement | undefined = $state();
  $effect(() => {
    void editor.current;
    revealInList(presetList, presetList?.querySelector('.active'));
  });

  /** Store the current preset after asking for its name; true once the pedal has it. */
  async function store(): Promise<boolean> {
    if (!editor.live) return false;
    const name = askPresetName(`Store to ${presetLabel(editor.live.index)} on the device. Preset name`, trimName(editor.live.name));
    if (name === null) return false;
    try {
      // an empty or unchanged name keeps the preset's name as it is (its stored bytes included)
      await editor.store(name && name !== trimName(editor.live.name) ? name : undefined);
      return true;
    } catch (err) {
      notice = `The preset was not stored: ${errorText(err)}`;
      return false;
    }
  }

  /** A preset to switch to once the user decided about the unsaved changes (null: no question open). */
  let pendingSwitch: number | null = $state(null);

  /** Switch presets; with unsaved changes, ask first (switching discards them, on the pedal too). */
  // The Android app (android/): it shows a connect screen until the first connection.
  const inApp = typeof window !== 'undefined' && 'AndroidHid' in window;
  let showLive = $state(false);
  let importInput: HTMLInputElement | undefined = $state();

  function goTo(index: number) {
    if (editor.dirty) pendingSwitch = index;
    else editor.select(index);
  }

  async function saveAndSwitch() {
    const target = pendingSwitch;
    pendingSwitch = null;
    if (target !== null && (await store())) editor.select(target);
  }

  function discardAndSwitch() {
    const target = pendingSwitch;
    pendingSwitch = null;
    if (target !== null) editor.select(target);
  }

  async function rename() {
    if (!editor.live) return;
    const name = askPresetName('Rename preset', trimName(editor.live.name));
    if (!name || name === trimName(editor.live.name)) return;
    try {
      await editor.rename(name);
    } catch (err) {
      notice = `The preset was not renamed: ${errorText(err)}`;
    }
  }

  async function chooseFolder() {
    try {
      await editor.chooseFolder();
    } catch (err) {
      notice = errorText(err);
    }
  }

  function exportMo() {
    const out = editor.exportMo();
    if (out) downloadText(out.filename, out.json);
  }

  async function importFile(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    try {
      editor.importMo(await file.text());
    } catch (err) {
      notice = errorText(err);
    }
  }

  async function loadLocal(name: string) {
    notice = '';
    try {
      await editor.loadLocal(name);
    } catch (err) {
      notice = `${name}: ${errorText(err)}`;
    }
  }

</script>

{#if phone}
  <DesktopOnly oncontinue={showAnyway} />
{:else}
<div class="app" class:fresh={inApp && !editor.demo && !editor.device && editor.loaded === 0}>
  {#if inApp}
  <section class="hello" aria-labelledby="hello-title">
    <svg class="hello-pedal" viewBox="0 0 120 80" aria-hidden="true">
      <rect x="4" y="10" width="112" height="62" rx="8" />
      <rect class="scr" x="44" y="20" width="32" height="20" rx="2" />
      <circle class="led" cx="20" cy="24" r="4" /><circle cx="100" cy="24" r="4" />
      <circle class="sw" cx="24" cy="56" r="8" /><circle class="sw" cx="96" cy="56" r="8" />
      <path d="M60 10V2" />
    </svg>
    <h1 id="hello-title">Conecta tu GE150 Pro</h1>
    <p>Enciende el pedal y únelo a este dispositivo con un cable USB-C de datos.</p>
    {#if editor.status === 'connecting'}
      <p class="muted">Conectando…</p>
    {:else}
      <button class="connect big" onclick={() => editor.connect()}>Conectar pedal</button>
    {/if}
    {#if editor.error || notice}<p class="error" role="alert">{editor.error || notice}</p>{/if}
    <p class="hello-links"><a class="demo-link" href="./?demo">Probar sin pedal (demo)</a> <button class="linkish" onclick={showAbout}>Acerca de</button></p>
  </section>
  {/if}

  <header class="top">
    <span class="brand">GE150 Pro</span>
    <div class="box preset-nav">
      <button class="arrow" aria-label="Previous preset" disabled={!editor.online} onclick={() => goTo(editor.neighbor(-1))}>◀</button>
      <button class="pname" title="Rename" disabled={!editor.live} onclick={rename}>{editor.live?.name ?? 'GE150 PRO'}{editor.dirty ? ' *' : ''}</button>
      <button class="arrow" aria-label="Next preset" disabled={!editor.online} onclick={() => goTo(editor.neighbor(1))}>▶</button>
    </div>
    <button class="box icon" title="Store preset to device" aria-label="Store preset" disabled={!editor.live} onclick={store}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 4h13l3 3v13H4z" /><path d="M8 4v5h8V4M7 20v-6h10v6" /></svg>
    </button>
    <button class="box labeled" title="Cargar un archivo .mo en el preset actual (no se guarda hasta que guardes)" disabled={!editor.live} onclick={() => importInput?.click()}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
      <span>Importar</span>
    </button>
    <input bind:this={importInput} type="file" accept=".mo,application/json" hidden onchange={importFile} />
    <button class="box labeled live-btn" title="Botones grandes para cambiar de preset mientras tocas" disabled={!editor.online} onclick={() => (showLive = true)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="7.5" height="6" rx="1" /><rect x="13.5" y="5" width="7.5" height="6" rx="1" /><rect x="3" y="14" width="7.5" height="6" rx="1" /><rect x="13.5" y="14" width="7.5" height="6" rx="1" /></svg>
      <span>En vivo</span>
    </button>
    <button class="box labeled" title="Orden de canciones para el ensayo, con botón grande de siguiente" onclick={() => (showSetlist = true)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 6h11M9 12h11M9 18h11" /><path d="M4 5l1.5 1.5L4 8M4 11l1.5 1.5L4 14M4 17l1.5 1.5L4 20" /></svg>
      <span>Setlist</span>
    </button>
    <button class="box labeled" title="Presets listos para cargar, por estilo" disabled={!editor.live} onclick={() => (showLibrary = true)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 4h4v16H5zM10 4h4v16h-4z" /><path d="M15.5 5.2l3.8-1 3.2 14.6-3.8 1z" /></svg>
      <span>Biblioteca</span>
    </button>

    <div
      class="box rhythm"
      class:off={!editor.rhythm}
      class:playing={editor.rhythm?.playing}
      title={editor.rhythm
        ? `Drum machine ${editor.rhythm.playing ? 'playing' : 'stopped'}: ${RHYTHM_MODES[editor.rhythm.mode] ?? 'mode ' + editor.rhythm.mode}, ${styleName(editor.rhythm)}. Change it with the RHYTHM button and menu on the pedal; the official editor cannot set it either.`
        : 'Drum machine information appears here once the pedal is connected.'}
    >
      <span class="rlabel">{editor.rhythm ? styleName(editor.rhythm) : 'RHYTHM'}</span>
      <dl><dt>BPM</dt><dd>{editor.rhythm?.bpm ?? '–'}</dd><dt>VOL</dt><dd>{editor.rhythm?.volume ?? '–'}</dd></dl>
    </div>
    <div class="cabs" class:off={!editor.system} title="Cab simulation on the left/right outputs (system setting)">
      <span>CAB-L</span><Toggle checked={editor.system?.cabLeft ?? false} disabled={!editor.system} label="CAB-L" onchange={(v) => editor.updateSystem({ cabLeft: v })} />
      <span>CAB-R</span><Toggle checked={editor.system?.cabRight ?? false} disabled={!editor.system} label="CAB-R" onchange={(v) => editor.updateSystem({ cabRight: v })} />
    </div>
    <button class="box exp" title="Expression pedal assignment of this preset, and the pedal's mode now (EXP or VOL, set by its toe switch)" disabled={!editor.live} onclick={() => (showExp = true)}>
      <span>EXP: {editor.live ? expLabel(editor.live.exp) : '–'}</span>
      <span class="mini" class:idle={expMode !== 'EXP'} style="--fill: {expFill}%" aria-hidden="true"></span>
      <span class="chip" class:vol={expMode === 'VOL'} title="Mode of the pedal now; the toe switch changes it">{expMode}</span>
    </button>

    <span class="grow"></span>
    {#if editor.demo}
      <span class="muted" title="Made-up presets; nothing is sent to a pedal">Demo</span>
      <a class="demo-link" href="./">Leave</a>
    {:else if !supported}
      <span class="warn">WebHID needs Chrome or Edge on a computer</span>
      <a class="demo-link" href="./?demo">Try the demo</a>
    {:else if !editor.device}
      <a class="demo-link" href="./?demo">Try the demo</a>
      <button class="connect" onclick={() => editor.connect()}>Connect device</button>
    {:else if editor.status === 'loading'}
      <span class="muted">Loading {editor.loaded}/{PRESET_COUNT}</span>
    {/if}
    <button class="box icon sys" aria-label="About, factory presets and terms of use" title="About, factory presets and terms of use" onclick={showAbout}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></svg>
    </button>
    <button class="box icon sys" aria-label="Tools and USB log" title="Tools and USB log" aria-expanded={showSettings} onclick={() => (showSettings = !showSettings)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
    </button>
    <button class="box icon sys" aria-label="System settings" title="System settings" onclick={() => (showSystem = true)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path stroke-linejoin="round" d="M19.26 9.75 L21.80 10.01 L21.80 13.99 L19.26 14.25 L18.72 15.55 L20.33 17.53 L17.53 20.33 L15.55 18.72 L14.25 19.26 L13.99 21.80 L10.01 21.80 L9.75 19.26 L8.45 18.72 L6.47 20.33 L3.67 17.53 L5.28 15.55 L4.74 14.25 L2.20 13.99 L2.20 10.01 L4.74 9.75 L5.28 8.45 L3.67 6.47 L6.47 3.67 L8.45 5.28 L9.75 4.74 L10.01 2.20 L13.99 2.20 L14.25 4.74 L15.55 5.28 L17.53 3.67 L20.33 6.47 L18.72 8.45 Z" /><circle cx="12" cy="12" r="3" /></svg>
    </button>
  </header>

  {#if showLive}
    <LiveMode onselect={goTo} onclose={() => (showLive = false)} />
  {/if}
  {#if showSetlist}
    <SetlistMode onselect={goTo} onclose={() => (showSetlist = false)} />
  {/if}
  {#if showLibrary}
    <LibraryDialog onclose={() => (showLibrary = false)} />
  {/if}
  {#if showLevel}
    <LevelDialog onclose={() => (showLevel = false)} onprepared={openArrange} />
  {/if}
  {#if showCopy && editor.live}
    <CopyModuleDialog slot={editor.selectedSlot} mod={editor.live.modules[editor.selectedSlot]} onclose={() => (showCopy = false)} onprepared={openArrange} />
  {/if}
  {#if showSystem}
    <SystemPanel onclose={() => (showSystem = false)} onrestore={openArrange} />
  {/if}
  {#if showDiff}
    <DiffDialog onclose={() => (showDiff = false)} />
  {/if}
  {#if showExp}
    <ExpPanel onclose={() => (showExp = false)} />
  {/if}
  {#if showWelcome}
    <WelcomeDialog accepted={welcomeAccepted} onconfirm={() => (showWelcome = false)} />
  {/if}
  {#if showArrange}
    <ArrangeDialog initial={arrangeInitial} onclose={() => ((showArrange = false), (arrangeInitial = undefined))} />
  {/if}

  {#if showSettings}
    <section class="settings">
      <div class="row">
        <span>Device: {editor.device?.name ?? 'not connected'}</span>
        <span class="muted">Editor {import.meta.env.VITE_APP_VERSION ?? 'development build'} · <a href="https://github.com/klaushofrichter/ge150pro-editor">source</a></span>
        {#if editor.device}<button onclick={() => editor.disconnect()}>Disconnect</button>{/if}
        <button disabled={!editor.dirty} onclick={() => editor.revert()}>Revert unsaved changes</button>
        <button disabled={!editor.live} onclick={exportMo}>Export .mo</button>
        <label class="btn">Import .mo<input type="file" accept=".mo,application/json" hidden onchange={importFile} /></label>
        <button disabled={!editor.device || editor.selfTest?.length === 0} title="Set a few silent values, read them back from the pedal, restore them. Nothing is stored." onclick={() => editor.runSelfTest()}>Device self-test</button>
        <button disabled={editor.log.length === 0} title="Empty the USB message log below" onclick={() => (editor.log = [])}>Clear USB log</button>
        <button disabled={editor.status !== 'ready'} title="Medir y emparejar el volumen de varios presets" onclick={() => (showLevel = true)}>Nivelar volumen</button>
        <button onclick={() => { const out = editor.logFile(); downloadText(out.filename, out.text, 'text/plain'); }}>Guardar registro</button>
      </div>
      {#if editor.selfTest}
        <ul class="selftest">
          {#if editor.selfTest.length === 0}<li>Running…</li>{/if}
          {#each editor.selfTest as r (r.name)}
            <li class={r.status}><strong>{r.status.toUpperCase()}</strong> {r.name}: {r.detail}</li>
          {/each}
        </ul>
      {/if}
      <ol class="log">
        {#each editor.log as e (e.seq)}
          <li class={e.dir}><code>{e.dir === 'out' ? '→' : '←'} {e.cmd.toString(16).padStart(2, '0')} {e.bytes}</code></li>
        {/each}
      </ol>
    </section>
  {/if}

  {#if pendingSwitch !== null && editor.live}
    <Dialog title="Unsaved changes" onclose={() => (pendingSwitch = null)}>
      {@const reload = pendingSwitch === editor.live.index}
      <p>"{trimName(editor.live.name) || presetLabel(editor.live.index)}" has unsaved changes. {reload ? 'Reloading' : 'Switching to'} {paddedLabel(pendingSwitch)} discards them, on the pedal too.</p>
      <div class="choices">
        <button class="connect" onclick={saveAndSwitch}>{reload ? 'Save' : 'Save and switch'}</button>
        <button onclick={discardAndSwitch}>{reload ? 'Discard and reload' : 'Discard and switch'}</button>
        <button onclick={() => (pendingSwitch = null)}>Cancel</button>
      </div>
    </Dialog>
  {/if}

  {#if editor.pedalNotice}
    <div class="pedal-notice" role="alert">
      <span>{editor.pedalNotice}</span>
      <button onclick={() => editor.dismissPedalNotice()}>OK</button>
    </div>
  {/if}

  {#if !editor.demo && !editor.device && editor.status !== 'connecting'}
    <div class="pedal-notice" role="alert">
      <span>The pedal is not connected.{editor.loaded ? ' The presets shown are from the last connection and may not match the pedal; nothing can be changed until it is connected again.' : ''}</span>
      {#if supported}<button onclick={() => editor.connect()}>Connect device</button>{/if}
    </div>
  {/if}

  {#if editor.error || notice}
    <p class="error" role="alert">{editor.error || notice}</p>
  {/if}

  <div class="body">
    <aside class="side">
      <section class="list presets">
        <h2>
          PRESET
          <span class="tools">
            <button class="icon-sm fav-filter" class:on={onlyFavorites} aria-pressed={onlyFavorites} aria-label="Mostrar solo favoritos" title="Mostrar solo favoritos" onclick={() => (onlyFavorites = !onlyFavorites)}>★</button>
            <button class="icon-sm" aria-label="Arrange and back up presets" title="Arrange and back up presets" disabled={editor.status !== 'ready'} onclick={() => (showArrange = true)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><path d="M14 17.5h7M17.5 14v7" /></svg>
            </button>
          </span>
        </h2>
        <ol bind:this={presetList}>
          {#each Array.from({ length: PRESET_COUNT }, (_, k) => k + 1) as i (i)}
            {@const unsaved = i === editor.current && editor.dirty}
            {@const origin = unsaved && editor.live ? liveOrigin : editor.originOf(editor.presets[i - 1])}
            {@const mTitle = [origin === 'modified' ? 'Modified: the original set has this name with another sound' : '', unsaved ? 'Unsaved changes: differs from the preset stored on the pedal' : ''].filter(Boolean).join('. ')}
            {@const fav = personal.isFavorite(editor.presets[i - 1]?.name)}
            <li hidden={onlyFavorites && !fav}>
              <button class:active={i === editor.current} class:unused={origin === 'empty'} disabled={!editor.online} onclick={() => goTo(i)}>
                {#if fav}<span class="star" aria-label="favorito">★</span>{/if}
                {paddedLabel(i)}&nbsp; {editor.presets[i - 1]?.name ?? ''}
                {#if origin === 'new'}<span class="mark new" title="New: not in the original set">N</span>{/if}
                {#if mTitle}<span class="mark modified" title={mTitle}>M</span>{/if}
              </button>
            </li>
          {/each}
        </ol>
      </section>
      <section class="list computer">
        <h2>
          COMPUTER
          <span class="tools">
            <button class="icon-sm" aria-label="Choose preset folder" title={folderSupported() ? 'Choose a folder with .mo files' : 'Folder access needs Chrome or Edge'} disabled={!folderSupported()} onclick={chooseFolder}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 6h7l2 2h9v11H3z" /></svg>
            </button>
            <button class="icon-sm" aria-label="Refresh folder" onclick={() => editor.refreshFolder()}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" /></svg>
            </button>
          </span>
        </h2>
        <ol>
          {#each editor.localFiles as f (f.name)}
            <li>
              <button class:active={f.name === editor.localSelected} disabled={!editor.live} title="Load into the current preset (not stored until you save)" onclick={() => loadLocal(f.name)}>{f.name}</button>
            </li>
          {:else}
            <li class="hint">Click the folder icon to list .mo presets from your computer.</li>
          {/each}
        </ol>
      </section>
    </aside>

    <main class="main">
      <p class="banner">
        {#if editor.dirty}Changes are live on the device. Use the save button to store them.{:else if editor.live}{presetLabel(editor.live.index)} · {editor.live.name}{:else}Connect the GE150 Pro over USB and select a preset.{/if}
        {#if differs}<button class="review" onclick={() => (showDiff = true)}>Review differences</button>{/if}
      </p>
      {#if editor.live && liveName}
        <div class="preset-tools">
          <button class="star-btn" class:on={personal.isFavorite(liveName)} aria-pressed={personal.isFavorite(liveName)} title="Marcar como favorito" onclick={() => personal.toggleFavorite(liveName)}>
            {personal.isFavorite(liveName) ? '★' : '☆'} Favorito
          </button>
          <button aria-expanded={showNote} onclick={() => (showNote = !showNote)}>{personal.note(liveName) ? '📝 Notas' : 'Agregar notas'}</button>
          {#if editor.ab && editor.ab.index === editor.live.index}
            <span class="ab" role="group" aria-label="Comparar A y B">
              <button class:on={editor.ab.playing === 'a'} aria-pressed={editor.ab.playing === 'a'} onclick={() => editor.playAB('a')}>A</button>
              <button class:on={editor.ab.playing === 'b'} aria-pressed={editor.ab.playing === 'b'} disabled={editor.ab.playing === 'a' && !editor.ab.b} onclick={() => editor.playAB('b')}>B</button>
              <button aria-label="Terminar la comparación" title="Terminar la comparación (se queda lo que suena)" onclick={() => editor.clearAB()}>✕</button>
            </span>
            <span class="muted ab-hint">{editor.ab.playing === 'b' ? 'Editando B. Toca A para escuchar la versión fijada.' : 'Suena A. Toca B para volver a tus cambios.'}</span>
          {:else}
            <button title="Fija cómo suena ahora como A; lo que cambies después es B, y puedes alternar para comparar" onclick={() => editor.setA()}>Comparar A/B</button>
          {/if}
        </div>
        {#if showNote}
          <textarea
            class="note-box"
            aria-label="Notas de {liveName}"
            placeholder="Canción, pastilla, tempo, qué cambiar en vivo…"
            value={personal.note(liveName)}
            oninput={(e) => personal.setNote(liveName, e.currentTarget.value)}
          ></textarea>
        {/if}
      {/if}

      <nav class="chain" aria-label="Signal chain">
        {#each catalog.slots as s, slot (slot)}
          {@const on = editor.live?.modules[slot]?.on ?? false}
          <button class="mod" class:on class:selected={editor.selectedSlot === slot} aria-pressed={editor.selectedSlot === slot} title={chainTitle(slot, s.name, on)} onclick={() => (editor.selectedSlot = slot)}>
            <span>{s.name.replace('/', ' / ')}</span>
            <ModuleIcon {slot} />
          </button>
        {/each}
      </nav>

      <div class="panel-wrap">
        {#if editor.live}
          <ModulePanel
            slot={editor.selectedSlot}
            mod={editor.live.modules[editor.selectedSlot]}
            onchange={(m) => editor.editModule(editor.selectedSlot, m)}
            oncopy={editor.status === 'ready' ? () => (showCopy = true) : undefined}
          />
        {:else}
          <div class="empty">{editor.device ? 'Select a preset.' : 'Quit the official GE150PRO app, then click Connect device.'}</div>
        {/if}
      </div>
    </main>
  </div>
</div>
{/if}

<style>
  .app {
    display: flex;
    flex-direction: column;
    height: 100%;
    background: var(--bg);
  }
  button {
    font: inherit;
    color: inherit;
    cursor: pointer;
  }
  button:disabled {
    cursor: default;
  }
  .top {
    display: flex;
    align-items: center;
    gap: 18px;
    padding: 14px 24px;
    flex-wrap: wrap;
  }
  .box {
    background: var(--well);
    border-radius: var(--radius);
    border: none;
    height: 56px;
    display: flex;
    align-items: center;
  }
  .hello,
  .brand {
    display: none;
  }
  .fresh .top,
  .fresh .body,
  .fresh .pedal-notice,
  .fresh .settings,
  .fresh > .error {
    display: none;
  }
  .fresh .hello {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 14px;
    padding: 32px 24px;
    text-align: center;
  }
  .hello h1 {
    margin: 8px 0 0;
    font-size: 2.2rem;
    font-weight: 700;
    line-height: 1.1;
  }
  .hello p {
    margin: 0;
    max-width: 30em;
    color: var(--muted);
    font-size: 1.1rem;
  }
  .hello-pedal {
    width: 160px;
    fill: var(--panel);
    stroke: var(--line);
    stroke-width: 2;
  }
  .hello-pedal .scr {
    fill: var(--well);
  }
  .hello-pedal .led {
    fill: var(--accent);
    stroke: none;
    filter: drop-shadow(0 0 4px var(--accent));
  }
  .hello-pedal .sw {
    fill: var(--well);
  }
  .connect.big {
    font-size: 1.25rem;
    padding: 14px 34px;
    border-radius: var(--radius);
    margin-top: 6px;
  }
  .hello-links {
    display: flex;
    gap: 22px;
    align-items: center;
    margin-top: 8px !important;
  }
  .linkish {
    background: none;
    border: none;
    color: var(--muted);
    text-decoration: underline;
    padding: 0;
  }
  .labeled {
    gap: 8px;
    padding: 0 16px;
    color: var(--text);
    font-weight: 600;
  }
  .labeled svg {
    width: 22px;
    height: 22px;
  }
  .live-btn:not(:disabled) {
    background: var(--accent);
    color: var(--on-accent);
  }
  .preset-nav {
    width: min(460px, 100%);
    justify-content: space-between;
    padding: 0 12px;
  }
  .preset-nav .pname {
    background: none;
    border: none;
    font-size: 1.7rem;
    font-weight: 600;
    flex: 1;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .arrow {
    background: none;
    border: none;
    font-size: 1.2rem;
    padding: 8px;
  }
  .icon {
    width: 56px;
    justify-content: center;
    color: var(--text);
  }
  .icon svg {
    width: 30px;
    height: 30px;
  }
  .rhythm {
    gap: 28px;
    padding: 0 20px;
    font-size: 1.15rem;
  }
  .rhythm.off {
    opacity: 0.55;
  }
  .rhythm.playing .rlabel {
    color: var(--accent);
  }
  .rhythm dl {
    display: grid;
    grid-template-columns: auto 2.5em;
    gap: 0 12px;
    margin: 0;
    font-size: 0.85rem;
  }
  .rhythm dd {
    margin: 0;
    text-align: right;
  }
  .selftest {
    list-style: none;
    margin: 8px 0;
    padding: 0;
    font-size: 0.85rem;
  }
  .selftest .pass strong {
    color: var(--accent);
  }
  .selftest .fail strong {
    color: var(--danger);
  }
  .selftest .skip strong {
    color: var(--muted);
  }
  .cabs {
    display: grid;
    grid-template-columns: auto auto;
    gap: 4px 14px;
    align-items: center;
    font-size: 0.85rem;
  }
  .cabs.off {
    opacity: 0.55;
  }
  .exp {
    gap: 18px;
    padding: 0 10px 0 20px;
    font: inherit;
    font-size: 1.05rem;
    color: var(--text);
    cursor: pointer;
  }
  .exp:hover:not(:disabled) .chip {
    color: var(--accent);
  }
  .chip {
    background: var(--panel);
    padding: 6px 12px;
    border-radius: 3px;
  }
  .mini {
    width: 8px;
    height: 28px;
    border-radius: 3px;
    background: linear-gradient(to top, var(--accent) var(--fill), var(--well) var(--fill));
    border: 1px solid var(--line);
  }
  .mini.idle {
    opacity: 0.4;
  }
  .chip.vol {
    color: var(--accent);
  }
  .grow {
    flex: 1;
  }
  .connect {
    background: var(--accent);
    color: var(--on-accent);
    border: none;
    border-radius: 4px;
    padding: 10px 18px;
    font-weight: 600;
  }
  .warn {
    color: var(--warn);
  }
  .muted {
    color: var(--muted);
  }
  .choices {
    display: flex;
    gap: 10px;
    justify-content: flex-end;
    margin-top: 16px;
  }
  .pedal-notice {
    display: flex;
    align-items: center;
    gap: 20px;
    margin: 4px 24px 12px;
    padding: 14px 20px;
    background: var(--panel);
    color: var(--text);
    font-size: 1.05rem;
    font-weight: 500;
    border-left: 4px solid var(--accent);
    border-radius: var(--radius);
  }
  .pedal-notice::before {
    content: '⚠';
    font-size: 1.4rem;
    color: var(--accent);
  }
  .pedal-notice span {
    flex: 1;
  }
  .pedal-notice button {
    min-width: 5rem;
    font-weight: 600;
    background: var(--accent);
    color: var(--on-accent);
    border: none;
    border-radius: var(--radius);
    padding: 8px 16px;
  }
  .error {
    color: var(--danger);
    margin: 0 24px 8px;
  }
  .settings {
    margin: 0 24px 12px;
    background: var(--panel);
    border-radius: 6px;
    padding: 12px 16px;
  }
  .settings .row {
    display: flex;
    gap: 10px;
    align-items: center;
    flex-wrap: wrap;
  }
  .settings button,
  .btn {
    background: var(--well);
    border: 1px solid var(--line);
    border-radius: 4px;
    padding: 6px 12px;
    cursor: pointer;
  }
  .log {
    list-style: none;
    margin: 10px 0 0;
    padding: 0;
    max-height: 160px;
    overflow-y: auto;
    font-size: 0.75rem;
  }
  .log .out {
    color: var(--accent);
  }
  .body {
    display: grid;
    grid-template-columns: minmax(240px, 460px) 1fr;
    gap: 24px;
    padding: 0 24px 24px;
    flex: 1;
    min-height: 0;
  }
  .side {
    display: grid;
    grid-template-rows: 3fr 2fr;
    gap: 16px;
    min-height: 0;
  }
  .list {
    background: var(--well);
    display: flex;
    flex-direction: column;
    min-height: 0;
    border-radius: 4px;
  }
  .list h2 {
    margin: 0;
    background: var(--panel);
    font-size: 1.3rem;
    font-weight: 500;
    padding: 8px 26px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .tools {
    display: flex;
    gap: 14px;
  }
  .icon-sm {
    background: none;
    border: none;
    padding: 0;
    color: var(--text);
  }
  .icon-sm svg {
    width: 26px;
    height: 26px;
  }
  .list ol {
    list-style: none;
    margin: 0;
    padding: 6px;
    overflow-y: auto;
    flex: 1;
  }
  .list li button {
    display: block;
    width: 100%;
    text-align: left;
    background: none;
    border: none;
    padding: 6px 8px;
    font-size: 1.1rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .list li button:hover:not(:disabled) {
    background: var(--hover);
  }
  .list li button.active {
    background: var(--accent);
    color: var(--on-accent);
  }
  .hint {
    color: var(--muted);
    padding: 10px;
  }
  .main {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .review {
    margin-left: 12px;
    padding: 2px 10px;
    font-size: 0.85rem;
  }
  .banner {
    text-align: center;
    font-size: 1.1rem;
    margin: 4px 0 18px;
    color: var(--text);
    min-height: 1.4em;
  }
  .chain {
    display: flex;
    gap: 14px;
    justify-content: center;
    position: relative;
    padding: 4px 0 28px;
    overflow-x: auto;
  }
  .chain::before {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    top: 58px;
    border-top: 2px solid var(--line);
    z-index: 0;
  }
  .mod {
    position: relative;
    z-index: 1;
    flex: none;
    width: 120px;
    height: 140px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-evenly;
    background: var(--tab);
    border: 3px solid transparent;
    border-radius: var(--radius);
    color: var(--muted);
    font-weight: 600;
    font-size: 1.05rem;
    box-shadow: 0 2px 6px rgb(0 0 0 / 0.35);
  }
  .mod.on {
    color: var(--accent);
  }
  .mod::after {
    content: '';
    position: absolute;
    top: 8px;
    right: 8px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--line);
  }
  .mod.on::after {
    background: var(--accent);
    box-shadow: 0 0 8px 1px var(--glow);
  }
  .mod.selected {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--glow);
  }
  .panel-wrap {
    flex: 1;
    min-height: 0;
  }
  .empty {
    background: var(--panel);
    border-radius: 6px;
    height: 100%;
    display: grid;
    place-items: center;
    color: var(--muted);
    font-size: 1.1rem;
    min-height: 240px;
  }
  @media (max-width: 1100px) {
    /* Tablets: one scrolling column (a fixed-height page made the preset list run over the editor), the editor
       first and the preset list below it. */
    .app {
      height: auto;
      min-height: 100%;
    }
    .body {
      grid-template-columns: 1fr;
      flex: none;
    }
    .main {
      order: -1;
    }
    .panel-wrap {
      flex: none;
    }
    .side {
      grid-template-rows: 300px 180px;
    }
    .chain {
      justify-content: flex-start;
    }
    .mod {
      width: 96px;
      height: 116px;
      font-size: 0.9rem;
    }
    .chain::before {
      top: 48px;
    }
  }
  :global(html.android) .list.computer {
    display: none;
  }
  :global(html.android) .side {
    grid-template-rows: auto;
  }
  .preset-tools {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    justify-content: center;
    align-items: center;
    margin: -8px 0 14px;
  }
  .preset-tools button {
    min-height: 36px;
    padding: 0 12px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--tab);
    color: var(--muted);
  }
  .preset-tools .star-btn.on {
    color: var(--accent);
    border-color: var(--accent);
  }
  .ab {
    display: inline-flex;
    gap: 2px;
  }
  .ab button.on {
    background: var(--accent);
    color: var(--on-accent);
    border-color: var(--accent);
    font-weight: 700;
  }
  .ab-hint {
    font-size: 0.9rem;
  }
  .note-box {
    display: block;
    width: min(640px, 100%);
    margin: -4px auto 14px;
    min-height: 70px;
    background: var(--well);
    color: var(--text);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 8px 10px;
    resize: vertical;
  }
  .presets .star {
    color: var(--accent);
    margin-right: 4px;
  }
  .fav-filter.on {
    color: var(--accent);
  }
  .presets .mark {
    float: right;
    margin-right: 4px;
  }
  .unused {
    opacity: 0.5;
    font-style: italic;
  }
  .demo-link {
    color: var(--accent);
  }
  /* Phones: one scrolling column; the editor first, the preset list below it. */
  @media (max-width: 600px) {
    .app {
      height: auto;
      min-height: 100%;
    }
    .top {
      gap: 8px;
      padding: 10px 12px;
    }
    .box {
      height: 48px;
    }
    .icon {
      width: 48px;
    }
    .brand {
      display: block;
      order: -2;
      flex: 1;
      font-size: 1.35rem;
      font-weight: 700;
      color: var(--accent);
    }
    .sys {
      order: -1;
      width: 44px;
      height: 44px;
    }
    .preset-nav {
      width: 100%;
    }
    .rhythm {
      flex: 1 1 140px;
      padding-inline: 12px;
    }
    .exp {
      flex: 1 1 200px !important;
    }
    .rhythm dl {
      font-size: 0.85rem;
    }
    .cabs {
      grid-template-columns: repeat(4, auto);
      gap: 4px 8px;
      font-size: 0.85rem;
    }
    .exp {
      flex: 1 1 100%;
      justify-content: space-between;
    }
    .grow {
      display: none;
    }
    .body {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 0 12px 16px;
    }
    .main {
      order: -1;
    }
    .side {
      display: block;
    }
    .list.presets ol {
      max-height: 45vh;
    }
    .list li button {
      padding-block: 9px;
    }
    /* Choosing a folder of .mo files is not possible on a phone. */
    .list.computer {
      display: none;
    }
    .banner {
      font-size: 0.95rem;
      margin: 2px 0 8px;
    }
    .chain {
      gap: 8px;
      padding: 2px 0 12px;
      scroll-snap-type: x proximity;
    }
    .chain::before {
      top: 38px;
    }
    .mod {
      width: 74px;
      height: 84px;
      font-size: 0.72rem;
      border-width: 2px;
      scroll-snap-align: start;
    }
    .mod :global(svg) {
      width: 30px;
      height: 30px;
    }
    .panel-wrap {
      flex: none;
    }
    .empty {
      min-height: 140px;
    }
  }
</style>
