<script lang="ts">
  // A rotary knob for one parameter. Drag up or down to turn it (a finger turns a real knob the same way); the ◀ ▶
  // buttons step it by one for exact values. A plain range input sits on top, invisible, so the keyboard, screen
  // readers and the tests use the knob like any slider.
  import { formatValue, rawFraction, rawRange, type ParamSpec } from '../lib/catalog';

  let {
    p,
    value,
    id,
    look = 'pedal',
    onset,
  }: {
    p: ParamSpec;
    value: number;
    id: string;
    look?: 'pedal' | 'amp' | 'small';
    onset: (raw: number) => void;
  } = $props();

  const range = $derived(rawRange(p));
  // -135° at the minimum, +135° at the maximum, like a real pot.
  const angle = $derived(-135 + rawFraction(p, value) * 270);

  let drag: { y: number; v: number; id: number } | null = null;
  function down(e: PointerEvent) {
    if (e.button !== 0) return;
    drag = { y: e.clientY, v: value, id: e.pointerId };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    e.preventDefault();
  }
  function move(e: PointerEvent) {
    if (!drag || e.pointerId !== drag.id) return;
    // A full turn takes about 220px of movement, whatever the range.
    const span = range[1] - range[0];
    const next = Math.round(drag.v + ((drag.y - e.clientY) / 220) * span);
    onset(Math.max(range[0], Math.min(range[1], next)));
  }
  function up(e: PointerEvent) {
    if (drag && e.pointerId === drag.id) drag = null;
  }
  function wheel(e: WheelEvent) {
    e.preventDefault();
    onset(Math.max(range[0], Math.min(range[1], value + (e.deltaY < 0 ? 1 : -1))));
  }
</script>

<div class="knob {look}">
  <label for={id}>{p.name}</label>
  <div class="dial" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onwheel={wheel}>
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <g class="ticks">
        {#each Array(11) as _, i (i)}
          <line x1="50" y1="3" x2="50" y2="9" transform="rotate({-135 + i * 27} 50 50)" />
        {/each}
      </g>
      <circle class="skirt" cx="50" cy="50" r="38" />
      <g transform="rotate({angle} 50 50)">
        {#if look === 'amp'}
          <path class="chicken" d="M50 14 L60 50 Q50 64 40 50 Z" />
        {/if}
        <circle class="cap" cx="50" cy="50" r={look === 'amp' ? 24 : 30} />
        <line class="pointer" x1="50" y1="50" x2="50" y2={look === 'amp' ? 16 : 24} />
      </g>
    </svg>
    <input
      {id}
      type="range"
      min={range[0]}
      max={range[1]}
      {value}
      aria-valuetext={formatValue(p, value)}
      oninput={(e) => onset(Number(e.currentTarget.value))}
    />
  </div>
  <div class="stepper">
    <button aria-label="Decrease {p.name}" onclick={() => onset(Math.max(range[0], value - 1))}>◀</button>
    <output for={id}>{formatValue(p, value)}</output>
    <button aria-label="Increase {p.name}" onclick={() => onset(Math.min(range[1], value + 1))}>▶</button>
  </div>
</div>

<style>
  .knob {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    width: 104px;
  }
  label {
    font-size: 0.82rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    color: var(--ink, var(--text));
    text-align: center;
    white-space: nowrap;
  }
  .dial {
    position: relative;
    width: 78px;
    height: 78px;
    touch-action: none;
    cursor: ns-resize;
  }
  svg {
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .ticks line {
    stroke: var(--ink, var(--muted));
    stroke-width: 2.5;
    stroke-linecap: round;
    opacity: 0.7;
  }
  .skirt {
    fill: #0c0b0a;
    stroke: #3a3632;
    stroke-width: 2;
  }
  .cap {
    fill: #26231f;
    stroke: #4a4540;
    stroke-width: 1.5;
  }
  .pointer {
    stroke: #f4ead8;
    stroke-width: 5;
    stroke-linecap: round;
  }
  /* Amp heads: black chicken-head knobs with a cream pointer. */
  .amp .skirt {
    fill: #1a1816;
    stroke: #8a7650;
  }
  .amp .chicken,
  .amp .cap {
    fill: #121110;
    stroke: #2c2925;
  }
  .amp .pointer {
    stroke: #efe1bf;
    stroke-width: 4;
  }
  .small {
    width: 92px;
  }
  .small .dial {
    width: 62px;
    height: 62px;
  }
  /* The range input covers the dial, invisible: it takes focus and keys, the dial takes the dragging. */
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    pointer-events: none;
  }
  .dial:has(input:focus-visible) svg {
    outline: 3px solid var(--accent);
    outline-offset: 2px;
    border-radius: 50%;
  }
  .stepper {
    display: grid;
    grid-template-columns: 28px 1fr 28px;
    align-items: center;
    width: 100%;
    background: rgb(0 0 0 / 0.45);
    border-radius: 6px;
  }
  .stepper button {
    background: none;
    border: none;
    color: var(--text);
    font-size: 0.85rem;
    padding: 6px 0;
    min-height: 0;
  }
  output {
    text-align: center;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    color: #fff4dc;
    white-space: nowrap;
    font-size: 0.95rem;
  }
  @media (pointer: coarse) {
    .stepper button {
      padding: 9px 0;
    }
  }
  /* Phones: three knobs to a row. */
  @media (max-width: 600px) {
    .knob,
    .small {
      width: 92px;
    }
    .dial {
      width: 66px;
      height: 66px;
    }
  }
</style>
