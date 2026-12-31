<script lang="ts">
  // A parametric EQ drawn as a curve with a point per band: drag a point sideways for its frequency and up or down
  // for its gain. The knobs and faders under it set the same values (and work with the keyboard and screen readers).
  import { rawOf, valueOf, type ParamSpec } from '../lib/catalog';
  import { F_MAX, F_MIN, fToX, responseDb, xToF } from '../lib/eqcurve';

  let {
    bands,
    values,
    off = false,
    name = '',
    onset,
  }: {
    bands: { freq: ParamSpec; gain: ParamSpec }[];
    values: number[];
    off?: boolean;
    name?: string;
    onset: (p: ParamSpec, raw: number) => void;
  } = $props();

  const W = 600;
  const H = 220;
  const DB = 18; // the graph shows ±18 dB
  const COLORS = ['#c48bff', '#5aa9ff', '#4fd1c5', '#7ee081'];

  const yOf = (db: number) => H / 2 - (db / DB) * (H / 2 - 12);
  const dbOf = (y: number) => ((H / 2 - y) / (H / 2 - 12)) * DB;

  const points = $derived(
    bands.map((b) => {
      const hz = Math.max(F_MIN, valueOf(b.freq, values[b.freq.pos]));
      const db = valueOf(b.gain, values[b.gain.pos]);
      return { hz, db, x: fToX(hz) * W, y: yOf(db) };
    }),
  );

  const curve = $derived.by(() => {
    const bs = points.map((p) => ({ hz: p.hz, db: p.db }));
    let d = '';
    for (let i = 0; i <= 150; i++) {
      const x = i / 150;
      const y = yOf(Math.max(-DB, Math.min(DB, responseDb(bs, xToF(x)))));
      d += `${i ? 'L' : 'M'}${(x * W).toFixed(1)},${y.toFixed(1)}`;
    }
    return d;
  });

  const FREQ_MARKS = [50, 100, 200, 500, 1000, 2000, 5000, 10000];
  const label = (f: number) => (f >= 1000 ? `${f / 1000}k` : `${f}`);

  let svg: SVGSVGElement | undefined = $state();
  let dragging = $state(-1);

  function toGraph(e: PointerEvent) {
    const r = svg!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  function down(e: PointerEvent) {
    if (!svg) return;
    const g = toGraph(e);
    // the nearest point within reach of a finger; of points on top of each other, the one drawn on top (the last),
    // so stacked points can be pulled apart one by one
    let best = -1;
    let dist = Infinity;
    points.forEach((p, i) => {
      const d = Math.hypot(p.x - g.x, p.y - g.y);
      if (d <= dist + 2) [best, dist] = [i, Math.min(d, dist)];
    });
    if (best < 0 || dist > 60) return;
    dragging = best;
    svg.setPointerCapture(e.pointerId);
    e.preventDefault();
  }

  function move(e: PointerEvent) {
    if (dragging < 0) return;
    const g = toGraph(e);
    const b = bands[dragging];
    const hz = xToF(g.x / W);
    // round to steps a player can read: 1 Hz below 1 kHz, 10 Hz above
    const f = hz < 1000 ? Math.round(hz) : Math.round(hz / 10) * 10;
    const fr = rawOf(b.freq, f);
    const gr = rawOf(b.gain, Math.round(dbOf(g.y)));
    if (fr !== values[b.freq.pos]) onset(b.freq, fr);
    if (gr !== values[b.gain.pos]) onset(b.gain, gr);
  }

  function up() {
    dragging = -1;
  }
</script>

<div class="peq" class:off>
  <svg
    bind:this={svg}
    viewBox="0 0 {W} {H}"
    preserveAspectRatio="none"
    role="img"
    aria-label="Curva del ecualizador {name}: {points.map((p, i) => `banda ${i + 1} ${Math.round(p.hz)} Hz ${p.db > 0 ? '+' : ''}${p.db} dB`).join(', ')}"
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={up}
  >
    {#each FREQ_MARKS as f (f)}
      <line class="grid" x1={fToX(f) * W} y1="0" x2={fToX(f) * W} y2={H} />
    {/each}
    {#each [-12, -6, 6, 12] as db (db)}
      <line class="grid" x1="0" y1={yOf(db)} x2={W} y2={yOf(db)} />
    {/each}
    <line class="grid0" x1="0" y1={yOf(0)} x2={W} y2={yOf(0)} />
    <path class="fill" d="{curve} L{W},{H} L0,{H} Z" />
    <path class="curve" d={curve} />
  </svg>
  <!-- labels outside the stretched SVG, so the text is not distorted -->
  {#each points as p, i (i)}
    <span class="handle" class:active={dragging === i} style="left: {(p.x / W) * 100}%; top: {(p.y / H) * 100}%; --c: {COLORS[i % COLORS.length]}">{i + 1}</span>
  {/each}
  {#each FREQ_MARKS as f (f)}
    <span class="fl" style="left: {fToX(f) * 100}%">{label(f)}</span>
  {/each}
  <span class="dl" style="top: {(yOf(12) / H) * 100}%">+12</span>
  <span class="dl" style="top: {(yOf(0) / H) * 100}%">0</span>
  <span class="dl" style="top: {(yOf(-12) / H) * 100}%">-12</span>
  {#if name}<span class="name">{name}</span>{/if}
  <span class="sr">Rango {F_MIN} Hz a {F_MAX / 1000} kHz</span>
</div>

<style>
  .peq {
    position: relative;
    width: 100%;
    height: 220px;
    background: #10100f;
    border: 3px solid #4a4743;
    border-radius: 8px;
    overflow: hidden;
    touch-action: none;
    user-select: none;
  }
  svg {
    width: 100%;
    height: 100%;
    display: block;
    cursor: pointer;
  }
  .grid,
  .grid0 {
    stroke: #2a2825;
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }
  .grid0 {
    stroke: #4a4640;
  }
  .fill {
    fill: rgb(255 178 60 / 0.12);
  }
  .curve {
    fill: none;
    stroke: var(--accent);
    stroke-width: 3;
    vector-effect: non-scaling-stroke;
    filter: drop-shadow(0 0 4px var(--glow));
  }
  .handle {
    position: absolute;
    width: 30px;
    height: 30px;
    display: grid;
    place-items: center;
    border-radius: 50%;
    transform: translate(-50%, -50%);
    pointer-events: none;
    font-weight: 700;
    font-size: 0.85rem;
    color: var(--text);
    background: rgb(16 16 15 / 0.85);
    border: 3px solid var(--c);
    box-shadow: 0 0 10px color-mix(in srgb, var(--c) 50%, transparent);
  }
  .handle.active {
    background: var(--c);
    color: #111;
  }
  .fl,
  .dl {
    position: absolute;
    pointer-events: none;
    font-size: 0.7rem;
    color: #7b756b;
  }
  .fl {
    bottom: 2px;
    transform: translateX(-50%);
  }
  .dl {
    left: 4px;
    transform: translateY(-50%);
  }
  .name {
    position: absolute;
    right: 10px;
    top: 6px;
    font-size: 0.8rem;
    font-weight: 700;
    color: #8e877b;
    letter-spacing: 0.05em;
  }
  .off {
    opacity: 0.55;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }
</style>
