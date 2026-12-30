<script lang="ts">
  // Level the volume of several presets: measure each one while the same riff is played (the pedal's USB audio in
  // the Android app), then bring them to the same level with the amp's MST. Nothing is stored until the changes are
  // written from "Ordenar y respaldar", with a backup first.
  import Dialog from './Dialog.svelte';
  import { catalog } from '../lib/catalog';
  import { trimName, type Layout } from '../lib/arrange';
  import { paddedLabel, PRESET_COUNT, type Preset } from '../lib/protocol/preset';
  import { editor } from '../lib/store.svelte';
  import { entrySlot, personal } from '../lib/personal.svelte';
  import { audioMeter, loudness, median, PermissionNeeded, suggestMst } from '../lib/level';
  import { errorText } from '../lib/files';

  let { onclose, onprepared }: { onclose: () => void; onprepared: (layout: Layout, what: string, note: string) => void } = $props();

  const AMP = 2;
  const meter = audioMeter();
  const nameOf = (i: number) => trimName(editor.presets[i - 1]?.name ?? '');
  const bankOf = (i: number) => Math.ceil(i / 4);

  // Which presets: a setlist, the favourites or a bank.
  const sources = $derived([
    ...personal.setlists.map((s) => ({ key: `set:${s.id}`, label: `Setlist: ${s.name}` })),
    { key: 'fav', label: 'Favoritos' },
    ...Array.from({ length: PRESET_COUNT / 4 }, (_, k) => ({ key: `bank:${k + 1}`, label: `Banco ${k + 1}` })),
  ]);
  let source = $state(personal.setlists[0] ? `set:${personal.setlists[0].id}` : `bank:${bankOf(editor.current || 1)}`);
  const slots = $derived.by(() => {
    if (source === 'fav') return Array.from({ length: PRESET_COUNT }, (_, k) => k + 1).filter((i) => personal.isFavorite(nameOf(i)));
    if (source.startsWith('bank:')) {
      const b = Number(source.slice(5));
      return [1, 2, 3, 4].map((k) => (b - 1) * 4 + k);
    }
    const list = personal.setlists.find((s) => `set:${s.id}` === source);
    return [...new Set((list?.entries ?? []).map((e) => entrySlot(e, editor.presets).slot))];
  });

  const mstSpec = (p: Preset | undefined) => catalog.slots[AMP].models[p?.modules[AMP].type ?? -1]?.params.find((q) => q.name === 'MST');
  const mstOf = (p: Preset | undefined) => {
    const spec = mstSpec(p);
    return spec && p ? p.modules[AMP].values[spec.pos] : null;
  };

  /** Measured level (dB) and the MST each preset gets, per slot. */
  let measured: Record<number, number | null> = $state({});
  let newMst: Record<number, number> = $state({});
  let busy = $state(false);
  let countdown = $state(0);
  let message = $state('');
  let input = $state('');
  let reference: number | null = $state(null);

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  async function measure(slot: number): Promise<boolean> {
    if (!meter) return false;
    if (editor.current !== slot) {
      await editor.select(slot);
      await sleep(900); // the pedal loads the preset
    }
    try {
      input = await meter.start();
    } catch (e) {
      message = e instanceof PermissionNeeded ? e.message : `No se pudo medir: ${errorText(e)}`;
      return false;
    }
    for (countdown = 4; countdown > 0; countdown--) await sleep(1000);
    const level = loudness(await meter.stop());
    measured = { ...measured, [slot]: level };
    if (level === null) message = `${paddedLabel(slot)}: casi no se escuchó nada. Toca más fuerte o revisa el NIVEL USB (OTG) en SISTEMA.`;
    return true;
  }

  async function measureOne(slot: number) {
    if (busy) return;
    busy = true;
    message = '';
    await measure(slot);
    busy = false;
  }

  let stopAll = false;
  async function measureAll() {
    if (busy) return;
    busy = true;
    stopAll = false;
    message = '';
    for (const slot of slots) {
      if (stopAll || !(await measure(slot))) break;
    }
    busy = false;
  }

  const target = $derived.by(() => {
    if (reference !== null && measured[reference] != null) return measured[reference]!;
    const v = slots.map((s) => measured[s]).filter((x): x is number => x != null);
    return v.length ? median(v) : null;
  });

  function propose() {
    if (target === null) return;
    const next = { ...newMst };
    for (const s of slots) {
      const m = measured[s];
      const now = mstOf(editor.presets[s - 1]);
      if (m == null || now === null) continue;
      next[s] = suggestMst(now, target - m);
    }
    newMst = next;
  }

  /** Changes MST of one preset; when it is the one playing, it is heard right away (unsaved). */
  function setMst(slot: number, v: number) {
    const value = Math.max(0, Math.min(100, v));
    newMst = { ...newMst, [slot]: value };
    if (editor.current === slot && editor.live) {
      const spec = mstSpec(editor.live);
      if (!spec) return;
      const mod = editor.live.modules[AMP];
      const values = [...mod.values];
      values[spec.pos] = value;
      editor.editModule(AMP, { ...mod, values });
    }
  }

  const changes = $derived(slots.filter((s) => newMst[s] !== undefined && newMst[s] !== mstOf(editor.presets[s - 1])));

  function prepare() {
    const layout: Layout = editor.pedalLayout().map((p, k) => {
      const s = k + 1;
      if (!p || !changes.includes(s)) return p;
      const spec = mstSpec(p)!;
      const next = structuredClone($state.snapshot(p)) as Preset;
      next.modules[AMP].values[spec.pos] = newMst[s];
      return next;
    });
    if (editor.dirty) editor.revert();
    onprepared(layout, `el volumen nivelado de ${changes.length} preset${changes.length === 1 ? '' : 's'}`, 'Revisa y toca "Escribir … en el pedal". Después vuelve a medir: el cambio de MST es una estimación.');
  }

  const fmt = (db: number | null | undefined) => (db == null ? '–' : `${db.toFixed(1)} dB`);
  const diff = (s: number) => {
    const m = measured[s];
    if (m == null || target === null) return '';
    const d = target - m;
    return Math.abs(d) < 1 ? 'parejo' : d > 0 ? `sube ${d.toFixed(1)} dB` : `baja ${(-d).toFixed(1)} dB`;
  };
</script>

<Dialog title="Nivelar volumen" wide {onclose}>
  <p>
    Toca <strong>siempre el mismo acorde o riff, con la misma fuerza</strong>, mientras la app mide cada preset 4 segundos. Luego la app propone el MST
    del amplificador de cada uno para que suenen igual de fuerte.
  </p>
  {#if !meter}
    <p class="warn">Este navegador no permite medir audio. Igual puedes ajustar el MST de cada preset a oído con los botones ◀ ▶.</p>
  {/if}
  {#if editor.dirty}<p class="warn">El preset que suena tiene cambios sin guardar: al medir otro preset se descartan.</p>{/if}
  <div class="tools">
    <label>Presets <select bind:value={source} disabled={busy}>{#each sources as o (o.key)}<option value={o.key}>{o.label}</option>{/each}</select></label>
    {#if meter}
      {#if busy}
        <button onclick={() => (stopAll = true)}>Parar después de este</button>
      {:else}
        <button class="connect" disabled={!editor.online || slots.length === 0} onclick={measureAll}>Medir todos</button>
      {/if}
    {/if}
    <button disabled={target === null || busy} onclick={propose}>Calcular ajustes</button>
  </div>
  {#if busy && countdown}<p class="count" aria-live="polite">Toca ahora… {countdown}</p>{/if}
  {#if input}<p class="muted">Midiendo desde: {input.slice(4)}{input.startsWith('mic:') ? ' (no se encontró el audio USB del pedal: la medición incluye el ruido de la sala)' : ''}</p>{/if}
  {#if message}<p class="warn" role="status">{message}</p>{/if}
  <table>
    <thead><tr><th>Preset</th><th>Medido</th><th></th><th>MST</th><th></th></tr></thead>
    <tbody>
      {#each slots as s (s)}
        {@const now = mstOf(editor.presets[s - 1])}
        <tr class:playing={editor.current === s}>
          <td>{paddedLabel(s)} {nameOf(s) || 'Vacío'}</td>
          <td>{fmt(measured[s])} <small>{diff(s)}</small></td>
          <td><label class="ref"><input type="radio" name="ref" aria-label="Usar {nameOf(s)} como referencia" checked={reference === s} disabled={measured[s] == null} onchange={() => (reference = s)} /> <small>referencia</small></label></td>
          <td class="mst">
            {#if now === null}
              <small>sin amplificador</small>
            {:else}
              <button aria-label="Bajar MST de {nameOf(s)}" onclick={() => setMst(s, (newMst[s] ?? now) - 1)}>◀</button>
              <output class:changed={newMst[s] !== undefined && newMst[s] !== now}>{newMst[s] ?? now}</output>
              <button aria-label="Subir MST de {nameOf(s)}" onclick={() => setMst(s, (newMst[s] ?? now) + 1)}>▶</button>
              {#if newMst[s] !== undefined && newMst[s] !== now}<small>antes {now}</small>{/if}
            {/if}
          </td>
          <td class="acts">
            <button disabled={!editor.online || busy} onclick={() => editor.select(s)}>Escuchar</button>
            {#if meter}<button disabled={!editor.online || busy} onclick={() => measureOne(s)}>Medir</button>{/if}
          </td>
        </tr>
      {:else}
        <tr><td colspan="5" class="muted">No hay presets en esta selección.</td></tr>
      {/each}
    </tbody>
  </table>
  <div class="choices">
    <button class="connect" disabled={changes.length === 0 || busy} onclick={prepare}>Preparar {changes.length} cambio{changes.length === 1 ? '' : 's'}</button>
    <button onclick={onclose}>Cerrar</button>
  </div>
  <p class="muted small">
    La referencia es el preset que marques (o el nivel del medio). El MST cambia el volumen del amp, pero también un poco su carácter. El cálculo es una
    estimación: después de escribir, vuelve a medir.
  </p>
</Dialog>

<style>
  .connect {
    background: var(--accent);
    color: var(--on-accent);
    border-color: var(--accent);
    font-weight: 600;
  }
  .connect:disabled {
    opacity: 0.45;
  }
  .tools {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: end;
    margin: 8px 0;
  }
  .tools label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    color: var(--muted);
  }
  select {
    min-height: 40px;
    background: var(--well);
    color: var(--text);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 0 8px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  th,
  td {
    text-align: left;
    padding: 6px 4px;
    border-bottom: 1px solid var(--line);
  }
  th {
    color: var(--muted);
    font-weight: 500;
  }
  tr.playing td:first-child {
    color: var(--accent);
  }
  .mst {
    white-space: nowrap;
  }
  .mst output {
    display: inline-block;
    min-width: 3ch;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }
  .mst output.changed {
    color: var(--accent);
    font-weight: 700;
  }
  .mst button,
  .acts button {
    min-height: 36px;
    padding: 0 10px;
  }
  .acts {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  small {
    color: var(--muted);
  }
  .warn {
    color: var(--accent);
  }
  .count {
    font-size: 1.6rem;
    font-weight: 700;
    color: var(--accent);
    margin: 4px 0;
  }
  .choices {
    display: flex;
    gap: 8px;
    margin-top: 12px;
  }
  .small {
    font-size: 0.9rem;
  }
  @media (max-width: 600px) {
    thead {
      display: none;
    }
    tr {
      display: grid;
      grid-template-columns: 1fr auto;
      border-bottom: 1px solid var(--line);
      padding: 6px 0;
    }
    td {
      border: none;
      padding: 2px 4px;
    }
  }
</style>
