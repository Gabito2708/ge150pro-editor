<script lang="ts">
  // A vertical fader for one band of a graphic EQ. Drag the cap (or anywhere on the slot) up or down; ▲ ▼ step by
  // one. An invisible range input keeps the keyboard, screen readers and the tests working, as with the knobs.
  import { formatValue, rawFraction, rawRange, type ParamSpec } from '../lib/catalog';

  let { p, value, id, onset }: { p: ParamSpec; value: number; id: string; onset: (raw: number) => void } = $props();

  const range = $derived(rawRange(p));
  const frac = $derived(rawFraction(p, value));
  const shown = $derived.by(() => {
    const t = formatValue(p, value);
    return Number(t) > 0 ? `+${t}` : t;
  });

  let slot: HTMLDivElement | undefined = $state();
  let drag: { y: number; v: number; id: number } | null = null;
  function down(e: PointerEvent) {
    if (e.button !== 0) return;
    drag = { y: e.clientY, v: value, id: e.pointerId };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    e.preventDefault();
  }
  function move(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id || !slot) return;
    // The cap follows the finger: the slot's height is the whole range.
    const span = range[1] - range[0];
    const next = Math.round(drag.v + ((drag.y - e.clientY) / slot.clientHeight) * span);
    onset(Math.max(range[0], Math.min(range[1], next)));
  }
  function up(e: PointerEvent) {
    if (drag && e.pointerId === drag.id) drag = null;
  }
  const step = (d: number) => onset(Math.max(range[0], Math.min(range[1], value + d)));
</script>

<div class="fader">
  <output for={id} class:boost={frac > 0.5} class:cut={frac < 0.5}>{shown}</output>
  <button class="nudge" aria-label="Increase {p.name}" onclick={() => step(1)}>▲</button>
  <div class="slot" bind:this={slot} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
    <span class="zero" aria-hidden="true"></span>
    <span class="cap" style="bottom: calc({frac} * (100% - 22px))" aria-hidden="true"></span>
    <input
      {id}
      type="range"
      min={range[0]}
      max={range[1]}
      {value}
      aria-valuetext={shown}
      oninput={(e) => onset(Number(e.currentTarget.value))}
    />
  </div>
  <button class="nudge" aria-label="Decrease {p.name}" onclick={() => step(-1)}>▼</button>
  <label for={id}>{p.name}</label>
</div>

<style>
  .fader {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    flex: 1;
    min-width: 0;
  }
  output {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: #1f1d1a;
    min-width: 2.5em;
    text-align: center;
  }
  output.boost {
    color: #8a4b00;
  }
  output.cut {
    color: #1d4f7a;
  }
  .slot {
    position: relative;
    width: 44px;
    height: 180px;
    touch-action: none;
    cursor: ns-resize;
  }
  /* The groove in the panel. */
  .slot::before {
    content: '';
    position: absolute;
    left: 50%;
    top: 0;
    bottom: 0;
    width: 6px;
    transform: translateX(-50%);
    background: #151412;
    border-radius: 3px;
    box-shadow: inset 0 1px 2px rgb(0 0 0 / 0.8);
  }
  .zero {
    position: absolute;
    left: 4px;
    right: 4px;
    top: 50%;
    height: 2px;
    background: rgb(0 0 0 / 0.35);
  }
  .cap {
    position: absolute;
    left: 50%;
    width: 40px;
    height: 22px;
    transform: translateX(-50%);
    border-radius: 4px;
    background: linear-gradient(180deg, #4a4642, #1e1c1a 45%, #2c2926);
    box-shadow:
      0 3px 6px rgb(0 0 0 / 0.5),
      inset 0 1px 0 rgb(255 255 255 / 0.2);
  }
  .cap::after {
    content: '';
    position: absolute;
    left: 6px;
    right: 6px;
    top: 50%;
    height: 2px;
    background: #f2e9d8;
  }
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    pointer-events: none;
  }
  .slot:has(input:focus-visible) {
    outline: 3px solid var(--accent);
    outline-offset: 3px;
    border-radius: 6px;
  }
  .nudge {
    background: rgb(0 0 0 / 0.55);
    border: none;
    color: #f2e9d8;
    border-radius: 6px;
    width: 40px;
    padding: 4px 0;
    font-size: 0.75rem;
    min-height: 0;
  }
  label {
    font-size: 0.8rem;
    font-weight: 700;
    color: #1f1d1a;
    white-space: nowrap;
  }
  @media (max-width: 600px) {
    .slot {
      height: 150px;
      width: 36px;
    }
    .cap {
      width: 32px;
    }
    .nudge {
      width: 34px;
    }
    label {
      font-size: 0.72rem;
    }
  }
  @media (pointer: coarse) {
    .nudge {
      padding: 8px 0;
    }
  }
</style>
