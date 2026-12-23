<script lang="ts">
  // Live mode: the four presets of a bank as big pads, like the pedal's footswitches, to switch sounds while playing.
  import { paddedLabel, PRESET_COUNT } from '../lib/protocol/preset';
  import { trimName } from '../lib/arrange';
  import { editor } from '../lib/store.svelte';

  let { onselect, onclose }: { onselect: (index: number) => void; onclose: () => void } = $props();

  const BANKS = PRESET_COUNT / 4;
  const bankOf = (index: number) => Math.ceil(index / 4);
  // The bank shown; it follows the current preset, and the arrows browse banks without switching sound.
  let bank = $state(bankOf(editor.current || 1));
  let lastCurrent = editor.current;
  $effect(() => {
    if (editor.current !== lastCurrent) {
      lastCurrent = editor.current;
      if (editor.current) bank = bankOf(editor.current);
    }
  });

  const pads = $derived([0, 1, 2, 3].map((k) => (bank - 1) * 4 + k + 1));
  const letter = ['A', 'B', 'C', 'D'];
  const currentName = $derived(editor.current ? trimName(editor.presets[editor.current - 1]?.name ?? '') : '');

  function step(d: number) {
    bank = ((bank - 1 + d + BANKS) % BANKS) + 1;
  }

  // Swipe left or right on the pads to change bank.
  let startX = 0;
  function down(e: PointerEvent) {
    startX = e.clientX;
  }
  function up(e: PointerEvent) {
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 80) step(dx < 0 ? 1 : -1);
  }

  function key(e: KeyboardEvent) {
    if (e.key === 'Escape') onclose();
    else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
  }
</script>

<svelte:window onkeydown={key} />

<div class="live" role="dialog" aria-modal="true" aria-label="En vivo">
  <header>
    <button class="bank-arrow" aria-label="Banco anterior" onclick={() => step(-1)}>◀</button>
    <div class="screen" aria-live="polite">
      <span class="bank">{String(bank).padStart(2, '0')}</span>
      <span class="now">
        {#if editor.current}
          Sonando: {paddedLabel(editor.current)} {currentName}{editor.dirty ? ' (sin guardar)' : ''}
        {:else}
          Ningún preset elegido
        {/if}
      </span>
    </div>
    <button class="bank-arrow" aria-label="Banco siguiente" onclick={() => step(1)}>▶</button>
    <button class="close" onclick={onclose}>Salir de En vivo</button>
  </header>

  <div class="pads" onpointerdown={down} onpointerup={up} role="group" aria-label="Presets del banco {bank}">
    {#each pads as i, k (i)}
      {@const name = trimName(editor.presets[i - 1]?.name ?? '')}
      <button class="pad" class:active={i === editor.current} disabled={!editor.online} onclick={() => onselect(i)}>
        <span class="led" aria-hidden="true"></span>
        <span class="letter">{letter[k]}</span>
        <span class="name">{name || 'Vacío'}</span>
      </button>
    {/each}
  </div>
  <p class="hint">Desliza a los lados o usa las flechas para cambiar de banco. Toca un pad para que suene.</p>
</div>

<style>
  .live {
    position: fixed;
    inset: 0;
    z-index: 5;
    background: var(--bg);
    display: flex;
    flex-direction: column;
    gap: 18px;
    padding: 18px 24px 16px;
  }
  header {
    display: grid;
    grid-template-columns: auto 1fr auto auto;
    align-items: center;
    gap: 14px;
  }
  .bank-arrow {
    width: 72px;
    height: 96px;
    border: none;
    border-radius: var(--radius);
    background: var(--panel);
    font-size: 1.8rem;
  }
  .screen {
    background: var(--well);
    border-radius: var(--radius);
    height: 96px;
    display: flex;
    align-items: center;
    gap: 22px;
    padding: 0 24px;
    min-width: 0;
    box-shadow: inset 0 2px 10px rgb(0 0 0 / 0.5);
  }
  .bank {
    font-size: 4.6rem;
    font-weight: 700;
    line-height: 1;
    color: var(--accent);
    text-shadow: 0 0 18px var(--glow);
    font-variant-numeric: tabular-nums;
  }
  .now {
    font-size: 1.25rem;
    color: var(--text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .close {
    height: 56px;
    padding: 0 18px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: none;
    color: var(--muted);
  }
  .pads {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 16px;
    min-height: 0;
    touch-action: pan-y;
  }
  .pad {
    position: relative;
    border: 2px solid var(--line);
    border-radius: var(--radius);
    background: var(--panel);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 12px;
    min-height: 0;
    transition: border-color 0.12s, background 0.12s;
  }
  .pad:active:not(:disabled) {
    background: var(--hover);
  }
  .pad.active {
    border-color: var(--accent);
    background: var(--tab);
    box-shadow: 0 0 0 4px var(--glow);
  }
  .led {
    position: absolute;
    top: 14px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--well);
    border: 1px solid var(--line);
  }
  .pad.active .led {
    background: var(--accent);
    border-color: var(--accent);
    box-shadow: 0 0 12px 2px var(--glow);
  }
  .letter {
    font-size: 3.2rem;
    font-weight: 700;
    line-height: 1;
    color: var(--muted);
  }
  .pad.active .letter {
    color: var(--accent);
  }
  .name {
    font-size: 1.3rem;
    font-weight: 500;
    text-align: center;
    overflow-wrap: anywhere;
  }
  .hint {
    margin: 0;
    color: var(--muted);
    text-align: center;
    font-size: 0.95rem;
  }
  @media (max-width: 700px) {
    .live {
      padding: 12px;
      gap: 12px;
    }
    header {
      grid-template-columns: auto 1fr auto;
    }
    .close {
      grid-column: 1 / -1;
      height: 44px;
    }
    .bank-arrow {
      width: 54px;
      height: 80px;
    }
    .screen {
      height: 80px;
      flex-direction: column;
      align-items: flex-start;
      justify-content: center;
      gap: 4px;
      padding: 0 14px;
    }
    .bank {
      font-size: 3rem;
    }
    .now {
      font-size: 1rem;
      max-width: 100%;
    }
    .pads {
      grid-template-columns: 1fr 1fr;
    }
    .letter {
      font-size: 2.4rem;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .pad {
      transition: none;
    }
  }
</style>
