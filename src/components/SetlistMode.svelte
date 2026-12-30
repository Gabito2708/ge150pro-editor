<script lang="ts">
  // Setlists for rehearsals: the presets of the songs in playing order, then a full-screen view with big
  // previous/next buttons that switch the pedal. Kept on this device; the pedal's banks are not moved.
  import { paddedLabel, PRESET_COUNT } from '../lib/protocol/preset';
  import { trimName } from '../lib/arrange';
  import { editor } from '../lib/store.svelte';
  import { entrySlot, newId, personal, type Setlist } from '../lib/personal.svelte';

  let { onselect, onclose }: { onselect: (index: number) => void; onclose: () => void } = $props();

  let view: 'lists' | 'edit' | 'play' = $state('lists');
  let draft = $state<Setlist>({ id: '', name: '', entries: [] });
  let playing = $state<Setlist | null>(null);
  let pos = $state(0);
  let addSlot = $state(editor.current || 1);

  const nameOf = (i: number) => trimName(editor.presets[i - 1]?.name ?? '');
  const slots = Array.from({ length: PRESET_COUNT }, (_, k) => k + 1);

  function create() {
    draft = { id: newId(), name: `Ensayo ${personal.setlists.length + 1}`, entries: [] };
    addSlot = editor.current || 1;
    view = 'edit';
  }
  function edit(s: Setlist) {
    draft = structuredClone($state.snapshot(s)) as Setlist;
    addSlot = editor.current || 1;
    view = 'edit';
  }
  function add(slot: number) {
    draft.entries = [...draft.entries, { slot, name: nameOf(slot), label: '' }];
  }
  function move(k: number, d: number) {
    const e = [...draft.entries];
    const j = k + d;
    if (j < 0 || j >= e.length) return;
    [e[k], e[j]] = [e[j], e[k]];
    draft.entries = e;
  }
  function remove(k: number) {
    draft.entries = draft.entries.filter((_, i) => i !== k);
  }
  function save() {
    personal.saveSetlist({ ...$state.snapshot(draft), name: draft.name.trim() || 'Sin nombre' } as Setlist);
    view = 'lists';
  }
  function del(s: Setlist) {
    if (confirm(`¿Borrar la lista "${s.name}"?`)) personal.deleteSetlist(s.id);
  }

  function play(s: Setlist) {
    playing = s;
    pos = 0;
    view = 'play';
    go(0);
  }
  function go(k: number) {
    if (!playing || k < 0 || k >= playing.entries.length) return;
    pos = k;
    const { slot } = entrySlot(playing.entries[k], editor.presets);
    if (editor.online) onselect(slot);
  }

  const entry = $derived(playing?.entries[pos]);
  const where = $derived(entry ? entrySlot(entry, editor.presets) : null);
  const next = $derived(playing?.entries[pos + 1]);

  function key(e: KeyboardEvent) {
    if (view !== 'play') {
      if (e.key === 'Escape') onclose();
      return;
    }
    if (e.key === 'Escape') view = 'lists';
    // page turners and Bluetooth pedals send these keys
    else if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) {
      e.preventDefault();
      go(pos + 1);
    } else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) {
      e.preventDefault();
      go(pos - 1);
    }
  }
</script>

<svelte:window onkeydown={key} />

<div class="setlist" role="dialog" aria-modal="true" aria-label="Setlist">
  {#if view === 'lists'}
    <header>
      <h2>Setlists</h2>
      <button class="close" onclick={onclose}>Cerrar</button>
    </header>
    <p class="hint">Arma el orden de las canciones del ensayo. Al tocar, avanzas con un botón grande y el pedal cambia de preset solo; tus bancos no se mueven.</p>
    <ul class="lists">
      {#each personal.setlists as s (s.id)}
        <li>
          <button class="play-list" disabled={s.entries.length === 0} onclick={() => play(s)}>
            <strong>{s.name}</strong><span>{s.entries.length} {s.entries.length === 1 ? 'canción' : 'canciones'}</span>
          </button>
          <button onclick={() => edit(s)}>Editar</button>
          <button onclick={() => del(s)}>Borrar</button>
        </li>
      {:else}
        <li class="empty">Todavía no tienes setlists.</li>
      {/each}
    </ul>
    <button class="primary" onclick={create}>Nueva setlist</button>
  {:else if view === 'edit'}
    <header>
      <input class="title-input" aria-label="Nombre de la setlist" bind:value={draft.name} maxlength="40" />
      <button class="close" onclick={() => (view = 'lists')}>Cancelar</button>
      <button class="primary" onclick={save}>Guardar</button>
    </header>
    <div class="add">
      <label>
        Preset
        <select bind:value={addSlot}>
          {#each slots as i (i)}<option value={i}>{paddedLabel(i)} {nameOf(i)}</option>{/each}
        </select>
      </label>
      <button class="primary" onclick={() => add(addSlot)}>Añadir</button>
      <button disabled={!editor.current} onclick={() => add(editor.current)}>Añadir el que suena</button>
    </div>
    <ol class="entries">
      {#each draft.entries as e, k (k)}
        <li>
          <span class="num">{k + 1}</span>
          <span class="pre">{paddedLabel(e.slot)} {e.name || 'Vacío'}</span>
          <input aria-label="Canción o parte {k + 1}" placeholder="Canción o parte" bind:value={e.label} maxlength="40" />
          <button aria-label="Subir {k + 1}" disabled={k === 0} onclick={() => move(k, -1)}>▲</button>
          <button aria-label="Bajar {k + 1}" disabled={k === draft.entries.length - 1} onclick={() => move(k, 1)}>▼</button>
          <button aria-label="Quitar {k + 1}" onclick={() => remove(k)}>✕</button>
        </li>
      {:else}
        <li class="empty">Elige un preset y toca Añadir. Puedes repetir un preset en varias canciones.</li>
      {/each}
    </ol>
  {:else if playing && entry}
    <header>
      <h2>{playing.name}</h2>
      <span class="count">{pos + 1} de {playing.entries.length}</span>
      <button class="close" onclick={() => (view = 'lists')}>Salir</button>
    </header>
    <div class="now" aria-live="polite">
      <span class="song">{entry.label || entry.name || 'Sin nombre'}</span>
      <span class="pre">{paddedLabel(where?.slot ?? entry.slot)} {nameOf(where?.slot ?? entry.slot) || 'Vacío'}{editor.dirty ? ' (sin guardar)' : ''}</span>
      {#if where?.missing}<span class="warn">El preset "{entry.name}" ya no está en el pedal; suena la posición {paddedLabel(entry.slot)}.</span>{/if}
      {#if personal.note(nameOf(where?.slot ?? entry.slot))}<p class="note">{personal.note(nameOf(where?.slot ?? entry.slot))}</p>{/if}
    </div>
    <div class="steps">
      <button class="step" disabled={pos === 0} onclick={() => go(pos - 1)}>◀ Anterior</button>
      <button class="step next" disabled={!next} onclick={() => go(pos + 1)}>
        Siguiente ▶{#if next}<small>{next.label || next.name}</small>{/if}
      </button>
    </div>
    <ol class="order">
      {#each playing.entries as e, k (k)}
        <li><button class:active={k === pos} onclick={() => go(k)}>{k + 1}. {e.label || e.name}</button></li>
      {/each}
    </ol>
    {#if !editor.online}<p class="warn">El pedal no está conectado: los presets no cambian.</p>{/if}
  {/if}
</div>

<style>
  .setlist {
    position: fixed;
    inset: 0;
    z-index: 5;
    background: var(--bg);
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 18px 24px 16px;
    overflow-y: auto;
  }
  header {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  h2 {
    margin: 0;
    flex: 1;
    font-size: 1.5rem;
  }
  button {
    min-height: 44px;
    padding: 0 16px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--panel);
    color: var(--text);
  }
  button:disabled {
    opacity: 0.45;
  }
  .primary {
    background: var(--accent);
    color: var(--on-accent);
    border-color: var(--accent);
    font-weight: 600;
  }
  .close {
    background: none;
    color: var(--muted);
  }
  .hint,
  .empty {
    color: var(--muted);
    margin: 0;
  }
  ul,
  ol {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .lists li,
  .entries li {
    display: flex;
    gap: 8px;
    align-items: center;
  }
  .play-list {
    flex: 1;
    display: flex;
    justify-content: space-between;
    align-items: center;
    min-height: 60px;
    text-align: left;
  }
  .play-list span {
    color: var(--muted);
  }
  .title-input {
    flex: 1;
    font-size: 1.3rem;
    min-height: 44px;
    padding: 0 12px;
    background: var(--well);
    color: var(--text);
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }
  .add {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: end;
  }
  .add label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    color: var(--muted);
    flex: 1;
    min-width: 200px;
  }
  select,
  .entries input {
    min-height: 44px;
    background: var(--well);
    color: var(--text);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 0 10px;
  }
  .entries .num {
    width: 2ch;
    color: var(--accent);
    font-weight: 700;
    text-align: right;
  }
  .entries .pre {
    width: 15ch;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .entries input {
    flex: 1;
    min-width: 0;
  }
  .entries button {
    padding: 0 12px;
  }
  .count {
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .now {
    background: var(--well);
    border-radius: var(--radius);
    padding: 20px 24px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    box-shadow: inset 0 2px 10px rgb(0 0 0 / 0.5);
  }
  .song {
    font-size: 2.6rem;
    font-weight: 700;
    color: var(--accent);
    text-shadow: 0 0 18px var(--glow);
    line-height: 1.1;
    overflow-wrap: anywhere;
  }
  .now .pre {
    font-size: 1.2rem;
  }
  .note {
    margin: 6px 0 0;
    color: var(--muted);
    white-space: pre-wrap;
  }
  .warn {
    color: var(--accent);
  }
  .steps {
    display: grid;
    grid-template-columns: 1fr 2fr;
    gap: 14px;
    min-height: 140px;
    flex: 1;
    max-height: 320px;
  }
  .step {
    font-size: 1.6rem;
    font-weight: 600;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
  }
  .step.next {
    border-color: var(--accent);
  }
  .step small {
    font-size: 1rem;
    font-weight: 400;
    color: var(--muted);
  }
  .order {
    flex-direction: row;
    flex-wrap: wrap;
  }
  .order button {
    min-height: 40px;
  }
  .order button.active {
    border-color: var(--accent);
    color: var(--accent);
  }
  @media (max-width: 700px) {
    .setlist {
      padding: 12px;
    }
    header {
      flex-wrap: wrap;
    }
    .title-input {
      flex-basis: 100%;
    }
    .steps {
      grid-template-columns: 1fr 1.6fr;
    }
    .song {
      font-size: 2rem;
    }
    .entries li {
      flex-wrap: wrap;
    }
    .entries .pre {
      width: auto;
      flex: 1;
    }
    .entries input {
      flex-basis: 100%;
      order: 5;
    }
  }
</style>
