<script lang="ts">
  import { editor } from '../lib/store.svelte';
  import { downloadText, errorText } from '../lib/files';
  import { changedSlots, fileToLayout, type Layout } from '../lib/arrange';
  import type { GlobalEq, SystemSettings } from '../lib/protocol/system';
  import { BRIGHTNESS_MAX, GLOBAL_EQ_PARAMS, LEVEL_LABELS, eqRawMax, formatEq } from '../lib/protocol/system';
  import Dialog from './Dialog.svelte';
  import SliderRow from './SliderRow.svelte';
  import Toggle from './Toggle.svelte';

  let { onclose, onrestore }: { onclose: () => void; onrestore?: (layout: Layout, what: string, note: string) => void } = $props();

  let showRaw = $state(false);
  let restoreError = $state('');
  /** A backup file read for restoring, waiting for confirmation. */
  let pending: { name: string; layout: Layout; changed: number; system: SystemSettings | null; globalEq: GlobalEq | null; spillOver: boolean | null } | null =
    $state(null);
  let withSettings = $state(true);

  async function readRestore(e: Event & { currentTarget: HTMLInputElement }) {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    restoreError = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const { layout, name } = fileToLayout(data);
      // slots the backup leaves empty keep what the pedal has
      const full = layout.map((p, k) => p ?? editor.presets[k] ?? null);
      pending = {
        name: name || file.name,
        layout: full,
        changed: changedSlots(editor.pedalLayout(), full).length,
        system: data.system ?? null,
        globalEq: data.globalEq ?? null,
        spillOver: typeof data.spillOver === 'boolean' ? data.spillOver : null,
      };
      withSettings = !!(pending.system || pending.globalEq);
    } catch (err) {
      restoreError = `${file.name}: ${errorText(err)}`;
    }
  }

  function restore() {
    const r = pending;
    if (!r) return;
    pending = null;
    if (withSettings) {
      if (r.system) editor.updateSystem(r.system);
      if (r.globalEq) editor.updateGlobalEq(r.globalEq);
      if (r.spillOver !== null) editor.setSpillOver(r.spillOver);
    }
    if (r.changed > 0)
      onrestore?.(r.layout, `el respaldo "${r.name}"`, `${withSettings ? 'Los ajustes del sistema ya se aplicaron. ' : ''}Toca "Escribir … en el pedal" para restaurar los presets; antes se guarda un respaldo del pedal como está.`);
    else onclose();
  }

  function saveLog() {
    const out = editor.logFile();
    downloadText(out.filename, out.text, 'text/plain');
  }

  const sys = $derived(editor.system);
  const eq = $derived(editor.globalEq);

  function setEq(i: number, raw: number) {
    if (!eq) return;
    const values = [...eq.values];
    values[i] = raw;
    editor.updateGlobalEq({ ...eq, values });
  }

  function exportBackup() {
    const out = editor.exportBackup();
    if (out) downloadText(out.filename, out.json);
  }

  const levels = [
    { key: 'inputLevel', label: 'INPUT LEVEL' },
    { key: 'otgLevel', label: 'OTG LEVEL' },
  ] as const;
  const levelLabel = (v: number) => LEVEL_LABELS[v] ?? String(v);
</script>

<Dialog title="SYSTEM" {onclose} footer="Settings take effect on the pedal immediately. Factory RESET is intentionally not offered here.">
  {#if !sys}
    <p class="muted">Connect the device to load its system settings.</p>
  {:else}
    <section class="rows">
      {#each levels as l (l.key)}
        <SliderRow id={l.key} label={l.label} value={sys[l.key]} max={LEVEL_LABELS.length - 1} format={levelLabel}
          onchange={(v) => editor.updateSystem({ [l.key]: v })} />
      {/each}
      <SliderRow id="brightness" label="BRIGHTNESS" value={sys.brightness} max={BRIGHTNESS_MAX}
        onchange={(v) => editor.updateSystem({ brightness: v })} />
    </section>

    <section class="inline">
      <h3>CAB SIM THRU</h3>
      <span>LEFT OUT CAB</span>
      <Toggle checked={sys.cabLeft} label="Left out cab" onchange={(v) => editor.updateSystem({ cabLeft: v })} />
      <span>RIGHT OUT CAB</span>
      <Toggle checked={sys.cabRight} label="Right out cab" onchange={(v) => editor.updateSystem({ cabRight: v })} />
    </section>

    {#if eq}
      <section>
        <div class="inline">
          <h3>GLOBAL EQ</h3>
          <Toggle checked={eq.on} label="Global EQ" onchange={(on) => editor.updateGlobalEq({ ...eq, on })} />
        </div>
        <p class="note">
          Compara estos valores con el menú GLOBAL EQ del pedal antes de encenderlo. Cómo el pedal guarda este ecualizador se dedujo sin documentación de
          Mooer: si no coinciden, guarda el registro (abajo) y envíalo.
          <button class="linkish" onclick={() => (showRaw = !showRaw)}>{showRaw ? 'Ocultar' : 'Ver'} valores crudos</button>
        </p>
        {#if showRaw}
          <p class="raw"><code>{eq.on ? 1 : 0} · {eq.values.join(' · ')}</code></p>
        {/if}
        <div class="rows" class:dim={!eq.on}>
          {#each GLOBAL_EQ_PARAMS as p, i (p.name)}
            <SliderRow id="eq-{i}" label={p.name} value={eq.values[i]} max={eqRawMax(p)} format={(v) => formatEq(p, v)}
              onchange={(v) => setEq(i, v)} />
          {/each}
        </div>
      </section>
    {/if}

    {#if editor.spillOver !== null}
      <section class="inline">
        <h3>SPILL-OVER</h3>
        <Toggle checked={editor.spillOver} label="Spill-over" onchange={(on) => editor.setSpillOver(on)} />
      </section>
    {/if}

    <section class="inline">
      <h3>BACKUP</h3>
      <button class="btn" onclick={exportBackup} disabled={editor.loaded === 0}>BACKUP</button>
      <span class="muted">Guarda todos los presets y los ajustes del sistema en un archivo JSON.</span>
      <label class="btn">RESTAURAR<input type="file" accept=".json,application/json" hidden onchange={readRestore} /></label>
    </section>
    {#if restoreError}<p class="error" role="alert">{restoreError}</p>{/if}
    {#if pending}
      <section class="confirm" role="alertdialog" aria-label="Restaurar respaldo">
        <p><strong>{pending.name}</strong>: {pending.changed} preset{pending.changed === 1 ? '' : 's'} distinto{pending.changed === 1 ? '' : 's'} de lo que tiene el pedal.</p>
        {#if pending.system || pending.globalEq}
          <label><input type="checkbox" bind:checked={withSettings} /> Restaurar también los ajustes del sistema (niveles, brillo, gabinetes, ecualizador global, cola)</label>
        {/if}
        <div class="choices">
          <button class="btn primary" disabled={pending.changed === 0 && !withSettings} onclick={restore}>{pending.changed > 0 ? 'Revisar y escribir…' : 'Restaurar ajustes'}</button>
          <button class="btn" onclick={() => (pending = null)}>Cancelar</button>
        </div>
      </section>
    {/if}

    <section class="inline">
      <h3>REGISTRO</h3>
      <button class="btn" onclick={saveLog}>GUARDAR REGISTRO</button>
      <span class="muted">Un archivo de texto con los últimos mensajes USB y errores, para enviarlo si algo falla. No incluye nada personal más que los nombres de tus presets.</span>
    </section>

    <section class="inline">
      <h3>LANGUAGE</h3>
      <span class="muted">Pedal display</span>
      <button class="btn" class:selected={sys.language === 0} onclick={() => editor.updateSystem({ language: 0 })}>中文</button>
      <button class="btn" class:selected={sys.language === 1} onclick={() => editor.updateSystem({ language: 1 })}>ENGLISH</button>
    </section>
  {/if}
</Dialog>

<style>
  .note {
    color: var(--muted);
    font-size: 0.92rem;
    margin: 4px 0 8px;
  }
  .linkish {
    background: none;
    border: none;
    color: var(--accent);
    text-decoration: underline;
    padding: 0 4px;
    min-height: 0;
  }
  .raw code {
    font-size: 0.9rem;
  }
  .confirm {
    background: var(--well);
    border: 1px solid var(--accent);
    border-radius: var(--radius);
    padding: 10px 14px;
  }
  .confirm label {
    display: flex;
    gap: 8px;
    align-items: center;
  }
  .choices {
    display: flex;
    gap: 8px;
    margin-top: 8px;
  }
  .primary {
    border-color: var(--accent);
    color: var(--accent);
  }
</style>
