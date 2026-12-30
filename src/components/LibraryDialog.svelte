<script lang="ts">
  // Presets that come with the app, by style. Loading one puts it into the current preset as unsaved changes:
  // it sounds at once, and the save button stores it in that slot.
  import { onMount } from 'svelte';
  import Dialog from './Dialog.svelte';
  import { editor } from '../lib/store.svelte';
  import { errorText } from '../lib/files';
  import { paddedLabel } from '../lib/protocol/preset';

  interface Item {
    file: string;
    name: string;
    style: string;
    description: string;
  }

  let { onclose }: { onclose: () => void } = $props();
  let items: Item[] = $state([]);
  let error = $state('');
  let done = $state('');
  let filter = $state('');
  let style = $state('');

  onMount(async () => {
    try {
      const r = await fetch('./library/index.json');
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      items = await r.json();
    } catch (e) {
      error = `No se pudo abrir la biblioteca: ${errorText(e)}`;
    }
  });

  const styles = $derived([...new Set(items.map((i) => i.style))].sort());
  const shown = $derived(
    items.filter((i) => (!style || i.style === style) && (!filter.trim() || `${i.name} ${i.description} ${i.style}`.toLowerCase().includes(filter.trim().toLowerCase()))),
  );

  async function load(item: Item) {
    error = done = '';
    try {
      const r = await fetch(`./library/${item.file}`);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      editor.importMo(await r.text());
      done = `"${item.name}" suena ahora en ${paddedLabel(editor.current)} (sin guardar). Toca el botón de guardar para dejarlo en esa posición, o cambia de preset para descartarlo.`;
    } catch (e) {
      error = `${item.name}: ${errorText(e)}`;
    }
  }
</script>

<Dialog title="Biblioteca de presets" wide {onclose}>
  <p class="muted">Se cargan en el preset actual{editor.current ? ` (${paddedLabel(editor.current)})` : ''} como cambios sin guardar.</p>
  <div class="tools">
    <input aria-label="Buscar en la biblioteca" placeholder="Buscar (canción, artista, estilo)" bind:value={filter} />
    <div class="styles" role="group" aria-label="Estilo">
      <button class:active={!style} onclick={() => (style = '')}>Todos</button>
      {#each styles as s (s)}<button class:active={style === s} onclick={() => (style = s)}>{s}</button>{/each}
    </div>
  </div>
  {#if done}<p class="ok" role="status">{done}</p>{/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  <ul class="items">
    {#each shown as item (item.file)}
      <li>
        <div>
          <strong>{item.name}</strong> <span class="style">{item.style}</span>
          <p>{item.description}</p>
        </div>
        <button class="connect" disabled={!editor.live} onclick={() => load(item)}>Cargar</button>
      </li>
    {:else}
      {#if items.length}<li class="muted">Nada coincide con la búsqueda.</li>{/if}
    {/each}
  </ul>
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
    flex-direction: column;
    gap: 8px;
  }
  .tools input {
    min-height: 40px;
    padding: 0 10px;
    background: var(--well);
    color: var(--text);
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }
  .styles {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .styles button.active {
    border-color: var(--accent);
    color: var(--accent);
  }
  .items {
    list-style: none;
    padding: 0;
    margin: 12px 0 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .items li {
    display: flex;
    align-items: center;
    gap: 12px;
    background: var(--well);
    border-radius: var(--radius);
    padding: 10px 12px;
  }
  .items li > div {
    flex: 1;
    min-width: 0;
  }
  .items p {
    margin: 2px 0 0;
    color: var(--muted);
  }
  .style {
    font-size: 0.85rem;
    color: var(--accent);
    margin-left: 6px;
  }
  .ok {
    color: var(--accent);
  }
</style>
