<script lang="ts">
  // Put one module (model and every value) into other presets. Nothing is sent yet: the result opens in
  // "Ordenar y respaldar", where the changes are written to the pedal with a backup first, as any other change.
  import Dialog from './Dialog.svelte';
  import { catalog } from '../lib/catalog';
  import { trimName, type Layout } from '../lib/arrange';
  import { paddedLabel, PRESET_COUNT, type ModuleState, type Preset } from '../lib/protocol/preset';
  import { editor } from '../lib/store.svelte';
  import { personal } from '../lib/personal.svelte';

  let {
    slot,
    mod,
    onclose,
    onprepared,
  }: { slot: number; mod: ModuleState; onclose: () => void; onprepared: (layout: Layout, what: string, note: string) => void } = $props();

  const slotName = $derived(catalog.slots[slot].name);
  const modelName = $derived(catalog.slots[slot].models[mod.type]?.name ?? `modelo ${mod.type + 1}`);
  let chosen: Set<number> = $state(new Set());
  let filter = $state('');

  const all = Array.from({ length: PRESET_COUNT }, (_, k) => k + 1);
  const nameOf = (i: number) => trimName(editor.presets[i - 1]?.name ?? '');
  const shown = $derived(all.filter((i) => i !== editor.current && (!filter.trim() || nameOf(i).toLowerCase().includes(filter.trim().toLowerCase()))));

  function toggle(i: number) {
    const next = new Set(chosen);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    chosen = next;
  }
  function choose(list: number[]) {
    chosen = new Set([...chosen, ...list]);
  }
  const favorites = $derived(all.filter((i) => i !== editor.current && personal.isFavorite(nameOf(i))));
  const sameModel = $derived(all.filter((i) => i !== editor.current && editor.presets[i - 1]?.modules[slot].type === mod.type));

  function prepare() {
    const layout: Layout = editor.pedalLayout().map((p, k) => {
      if (!p || !chosen.has(k + 1)) return p;
      const next = structuredClone($state.snapshot(p)) as Preset;
      next.modules[slot] = structuredClone($state.snapshot(mod)) as ModuleState;
      return next;
    });
    const n = chosen.size;
    onprepared(
      layout,
      `${slotName} ${modelName} copiado a ${n} preset${n === 1 ? '' : 's'}`,
      `Revisa y toca "Escribir … en el pedal" para guardarlo. Antes de escribir se guarda un respaldo del pedal.`,
    );
  }
</script>

<Dialog title="Copiar {slotName} a otros presets" wide {onclose}>
  <p>
    Se copiará <strong>{slotName} {modelName}</strong> ({mod.on ? 'encendido' : 'apagado'}) con todos sus valores tal como está ahora en el preset que suena. El resto de cada preset no cambia.
  </p>
  <div class="tools">
    <input aria-label="Buscar preset" placeholder="Buscar por nombre" bind:value={filter} />
    <button onclick={() => choose(shown)}>Marcar los mostrados</button>
    <button disabled={favorites.length === 0} onclick={() => choose(favorites)}>Marcar favoritos ({favorites.length})</button>
    <button disabled={sameModel.length === 0} onclick={() => choose(sameModel)}>Marcar los que usan {modelName} ({sameModel.length})</button>
    <button disabled={chosen.size === 0} onclick={() => (chosen = new Set())}>Desmarcar todo</button>
  </div>
  <ul class="grid">
    {#each shown as i (i)}
      <li>
        <label class:on={chosen.has(i)}>
          <input type="checkbox" checked={chosen.has(i)} onchange={() => toggle(i)} />
          <span>{paddedLabel(i)} {nameOf(i) || 'Vacío'}</span>
        </label>
      </li>
    {/each}
  </ul>
  <div class="choices">
    <button class="connect" disabled={chosen.size === 0} onclick={prepare}>Preparar {chosen.size} cambio{chosen.size === 1 ? '' : 's'}</button>
    <button onclick={onclose}>Cancelar</button>
  </div>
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
    margin: 8px 0;
  }
  .tools input {
    flex: 1;
    min-width: 180px;
    min-height: 40px;
    padding: 0 10px;
    background: var(--well);
    color: var(--text);
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }
  .grid {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
    gap: 4px;
    max-height: 46vh;
    overflow-y: auto;
  }
  .grid label {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 6px 8px;
    border-radius: 6px;
    background: var(--well);
    min-height: 40px;
  }
  .grid label.on {
    outline: 1px solid var(--accent);
    color: var(--accent);
  }
  .grid span {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .choices {
    display: flex;
    gap: 8px;
    margin-top: 12px;
  }
</style>
