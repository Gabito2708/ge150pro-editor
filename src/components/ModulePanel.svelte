<script lang="ts">
  import { revealInList } from '../lib/scroll';
  import { catalog, formatValue, rawFraction, rawRange, type ParamSpec } from '../lib/catalog';
  import type { ModuleState } from '../lib/protocol/preset';
  import Toggle from './Toggle.svelte';
  import Knob from './Knob.svelte';
  import Fader from './Fader.svelte';
  import { paramHelp } from '../lib/paramhelp';
  import ParamEq from './ParamEq.svelte';

  let { slot, mod, onchange, oncopy }: { slot: number; mod: ModuleState; onchange: (m: ModuleState) => void; oncopy?: () => void } = $props();

  const slotCatalog = $derived(catalog.slots[slot]);
  const model = $derived(slotCatalog.models[mod.type]);
  const pad = (n: number) => String(n).padStart(2, '0');

  // The parameter last touched, for the explanation under the title.
  let helpPos: number | null = $state(null);
  const helpParam = $derived(helpPos === null ? null : (model?.params.find((q) => q.pos === helpPos) ?? null));
  let helpKey = '';
  $effect(() => {
    const k = `${slot}:${mod.type}`;
    if (k !== helpKey) {
      helpKey = k;
      helpPos = null;
    }
  });
  function pick(e: Event) {
    const box = (e.target as Element | null)?.closest('.knob, .fader, .selector');
    const ctl = box?.querySelector('[id^="p-"]');
    if (ctl) helpPos = Number(ctl.id.split('-')[2]);
  }


  function setValue(p: ParamSpec, raw: number) {
    const [min, max] = rawRange(p);
    const values = [...mod.values];
    values[p.pos] = Math.max(min, Math.min(max, raw));
    if (values[p.pos] !== mod.values[p.pos]) onchange({ ...mod, values });
  }

  // What the controls look like: a stompbox for effects, an amp head for amps, a speaker cabinet for cabs.
  const SLOT_FACE = ['pedal', 'pedal', 'amp', 'cab', 'pedal', 'eq', 'pedal', 'pedal', 'pedal'] as const;
  const face = $derived(SLOT_FACE[slot] ?? 'pedal');
  // Enclosure colour per kind of effect, as stompboxes are coloured by what they do.
  const PEDAL_COLOR = ['#2f7f8a', '#c4521d', '', '', '#5b5f66', '#9aa0a6', '#6d4aa3', '#2f5fa8', '#2c7a5a'];
  const pedalColor = $derived(PEDAL_COLOR[slot] || '#5b5f66');
  const knobs = $derived((model?.params ?? []).filter((p) => p.kind !== 'enum'));
  const selectors = $derived((model?.params ?? []).filter((p) => p.kind === 'enum'));
  // Speakers in the cabinet's name: "412" is four 12-inch speakers, "112" one.
  const speakers = $derived.by(() => {
    const m = /(\d)(1[02])\b/.exec(model?.name ?? '');
    return m ? Math.min(4, Number(m[1])) : 2;
  });
  const idOf = (p: ParamSpec) => `p-${slot}-${p.pos}`;
  // Graphic EQ: the boost/cut bands are faders; anything else (the custom EQ's frequencies) stays a knob.
  const bands = $derived(knobs.filter((p) => p.min < 0));
  const others = $derived(knobs.filter((p) => p.min >= 0));
  // A parametric EQ (CUSTOM EQ): each GAINn has a FREQn, shown as points to drag on a curve.
  const peqBands = $derived(
    bands.flatMap((g) => {
      const n = /^GAIN(\d+)$/.exec(g.name)?.[1];
      const f = n ? others.find((p) => p.name === `FREQ${n}`) : undefined;
      return f ? [{ gain: g, freq: f }] : [];
    }),
  );
  // The EQ curve on the little screen: a smooth line through the bands' levels.
  const curve = $derived.by(() => {
    const n = bands.length;
    if (!n) return '';
    const pts = bands.map((p, i) => [((i + 0.5) / n) * 300, 70 - rawFraction(p, mod.values[p.pos]) * 60 + 0] as const);
    const all = [[0, pts[0][1]] as const, ...pts, [300, pts[n - 1][1]] as const];
    let d = `M${all[0][0]},${all[0][1]}`;
    for (let i = 0; i < all.length - 1; i++) {
      const p0 = all[Math.max(0, i - 1)], p1 = all[i], p2 = all[i + 1], p3 = all[Math.min(all.length - 1, i + 2)];
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0]},${p2[1].toFixed(1)}`;
    }
    return d;
  });

  let list: HTMLOListElement | undefined = $state();
  $effect(() => {
    // Keep the selected model visible when the preset or module changes.
    revealInList(list, list?.querySelector('[aria-selected="true"]'));
  });
</script>

<div class="panel">
  <div class="models">
    <div class="models-head">
      <h2>{slotCatalog.name}</h2>
      <Toggle checked={mod.on} label="{slotCatalog.name} on" onchange={(on) => onchange({ ...mod, on })} />
    </div>
    <ol bind:this={list} role="listbox" aria-label="{slotCatalog.name} models">
      {#each slotCatalog.models as m (m.index)}
        <li role="option" aria-selected={m.index === mod.type}>
          <button onclick={() => onchange({ ...mod, type: m.index })}>
            {pad(m.index + 1)}: {m.name}
          </button>
        </li>
      {/each}
    </ol>
  </div>

  <div class="params" onpointerdowncapture={pick} onfocusin={pick} role="group" aria-label="Controles">
    <div class="params-head">
      <h3>{slotCatalog.name} &nbsp;-&nbsp; {model ? `${pad(mod.type + 1)}: ${model.name}` : `unknown model ${mod.type}`}</h3>
      {#if oncopy}<button class="copy-mod" title="Poner este módulo, con sus valores, en otros presets" onclick={oncopy}>Copiar a otros presets…</button>{/if}
    </div>
    <p class="help" aria-live="polite">
      {#if helpParam && paramHelp(helpParam.name)}<strong>{helpParam.name}:</strong> {paramHelp(helpParam.name)}{:else}Toca una perilla para ver qué hace.{/if}
    </p>

    {#snippet selectorList()}
      {#each selectors as p (p.name)}
        <label class="selector">
          <span>{p.name}</span>
          <select id={idOf(p)} value={mod.values[p.pos]} onchange={(e) => setValue(p, Number(e.currentTarget.value))}>
            {#each p.options as opt, oi (oi)}
              <option value={oi}>{opt}</option>
            {/each}
          </select>
        </label>
      {/each}
    {/snippet}

    {#if face === 'amp'}
      <div class="amp" class:off={!mod.on}>
        <div class="amp-top"><span class="amp-logo">{model?.name ?? ''}</span></div>
        <div class="amp-plate">
          <div class="knob-row">
            {#each knobs as p (p.name)}
              <Knob {p} value={mod.values[p.pos]} id={idOf(p)} look="amp" onset={(v) => setValue(p, v)} />
            {/each}
          </div>
          <button class="jewel-switch" aria-pressed={mod.on} aria-label="Encender o apagar {slotCatalog.name}" onclick={() => onchange({ ...mod, on: !mod.on })}>
            <span class="jewel" aria-hidden="true"></span>
            <span>{mod.on ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      </div>
    {:else if face === 'cab'}
      <div class="cab" class:off={!mod.on}>
        <div class="grille" style="--n: {speakers}">
          {#each Array(speakers) as _, i (i)}<span class="speaker" aria-hidden="true"></span>{/each}
        </div>
        <div class="cab-plate">
          {@render selectorList()}
          {#each knobs as p (p.name)}
            <Knob {p} value={mod.values[p.pos]} id={idOf(p)} look="small" onset={(v) => setValue(p, v)} />
          {/each}
        </div>
        <span class="cab-badge">{model?.name ?? ''}</span>
      </div>
    {:else if face === 'eq'}
      <div class="geq" class:off={!mod.on}>
        {#if peqBands.length}
          <ParamEq bands={peqBands} values={mod.values} off={!mod.on} name={model?.name ?? ''} onset={setValue} />
          <p class="peq-hint">Arrastra los puntos: a los lados cambia la frecuencia, arriba o abajo la ganancia.</p>
        {:else}
        <div class="geq-screen" aria-hidden="true">
            <svg viewBox="0 0 300 80" preserveAspectRatio="none">
              <line class="grid0" x1="0" y1="40" x2="300" y2="40" />
              <line class="grid" x1="0" y1="10" x2="300" y2="10" /><line class="grid" x1="0" y1="70" x2="300" y2="70" />
              <path class="curve" d={curve} />
            </svg>
            <span class="geq-name">{model?.name ?? ''}</span>
          </div>
        {/if}
        <div class="geq-faders">
          {#each bands as p (p.name)}
            <Fader {p} value={mod.values[p.pos]} id={idOf(p)} onset={(v) => setValue(p, v)} />
          {/each}
        </div>
        {#if others.length}
          <div class="knob-row geq-knobs">
            {#each others as p (p.name)}
              <Knob {p} value={mod.values[p.pos]} id={idOf(p)} look="small" onset={(v) => setValue(p, v)} />
            {/each}
          </div>
        {/if}
        <div class="pedal-foot">
          <span class="led" aria-hidden="true"></span>
          <button class="footswitch" aria-pressed={mod.on} aria-label="Encender o apagar {slotCatalog.name}" onclick={() => onchange({ ...mod, on: !mod.on })}></button>
        </div>
      </div>
    {:else}
      <div class="pedal" class:off={!mod.on} style="--enc: {pedalColor}">
        <div class="knob-row">
          {#each knobs as p (p.name)}
            <Knob {p} value={mod.values[p.pos]} id={idOf(p)} onset={(v) => setValue(p, v)} />
          {/each}
        </div>
        {#if selectors.length}<div class="selectors">{@render selectorList()}</div>{/if}
        <div class="pedal-name">{model?.name ?? ''}</div>
        <div class="pedal-foot">
          <span class="led" aria-hidden="true"></span>
          <button class="footswitch" aria-pressed={mod.on} aria-label="Encender o apagar {slotCatalog.name}" onclick={() => onchange({ ...mod, on: !mod.on })}></button>
        </div>
      </div>
    {/if}
  </div>
</div>

<style>
  .params-head {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .params-head h3 {
    flex: 1;
  }
  .copy-mod {
    min-height: 36px;
    padding: 0 12px;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    background: var(--tab);
    color: var(--muted);
  }
  .help {
    margin: 0 0 10px;
    min-height: 2.6em;
    color: var(--muted);
    font-size: 0.95rem;
    line-height: 1.3;
  }
  .help strong {
    color: var(--accent);
  }
  .panel {
    display: grid;
    grid-template-columns: minmax(220px, 300px) 1fr;
    gap: 28px;
    background: var(--panel);
    border-radius: 6px;
    padding: 24px 28px;
    min-height: 0;
    height: 100%;
  }
  .models {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .models-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 6px 12px 22px;
  }
  h2 {
    font-size: 1.35rem;
    font-weight: 500;
    margin: 0;
  }
  ol {
    list-style: none;
    margin: 0;
    padding: 12px;
    background: var(--well);
    overflow-y: auto;
    flex: 1;
    min-height: 200px;
  }
  li button {
    display: block;
    width: 100%;
    text-align: left;
    background: none;
    border: none;
    color: var(--text);
    padding: 6px 10px;
    font-size: 1.05rem;
    border-radius: 0;
  }
  li button:hover {
    background: var(--hover);
  }
  li[aria-selected='true'] button {
    background: var(--accent);
    color: var(--on-accent);
  }
  .params {
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  h3 {
    text-align: center;
    font-size: 1.35rem;
    font-weight: 500;
    margin: 0 0 6px;
  }
  .sliders {
    display: flex;
    flex-direction: column;
    gap: 22px;
    max-width: 680px;
    width: 100%;
    margin: 0 auto;
  }
  .param {
    display: grid;
    grid-template-columns: 7.5rem 1fr 9.5rem;
    align-items: center;
    gap: 16px;
  }
  .param label {
    font-size: 1.05rem;
    letter-spacing: 0.02em;
  }
  .param select {
    background: var(--well);
    color: var(--text);
    border: 1px solid var(--line);
    padding: 6px 8px;
    border-radius: 4px;
    font: inherit;
  }
  .stepper {
    display: grid;
    grid-template-columns: 1.6rem 1fr 1.6rem;
    align-items: center;
  }
  .stepper button {
    background: none;
    border: none;
    color: var(--text);
    font-size: 0.9rem;
    padding: 4px 0;
  }
  .stepper button:hover {
    color: var(--accent);
  }
  output {
    text-align: center;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  input[type='range'] {
    appearance: none;
    width: 100%;
    height: 6px;
    border-radius: 3px;
    background: linear-gradient(to right, var(--accent) var(--fill), var(--line) var(--fill));
    cursor: pointer;
  }
  input[type='range']::-webkit-slider-thumb {
    appearance: none;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--knob);
    border: 3px solid var(--accent);
    box-shadow: 0 1px 4px rgb(0 0 0 / 0.5);
  }
  input[type='range']::-moz-range-thumb {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: var(--knob);
    border: 3px solid var(--accent);
  }
  @media (max-width: 900px) {
    .panel {
      grid-template-columns: 1fr;
    }
    ol {
      max-height: 240px;
    }
    .param {
      grid-template-columns: 6rem 1fr 8rem;
      gap: 10px;
    }
  }
  /* Phones: models above the knobs; each knob is its name and value, with the slider under them. */
  @media (max-width: 600px) {
    .panel {
      grid-template-columns: 1fr;
      gap: 14px;
      padding: 14px 12px;
      height: auto;
    }
    .models-head {
      padding: 0 4px 8px 8px;
    }
    ol {
      min-height: 0;
      max-height: 32vh;
      padding: 6px;
    }
    li button {
      padding: 9px 10px;
    }
    h3 {
      font-size: 1.1rem;
      margin-bottom: 10px;
    }
    .sliders {
      gap: 18px;
    }
    .param {
      grid-template-columns: 1fr auto;
      gap: 8px 10px;
    }
    .param label {
      grid-row: 1;
      grid-column: 1;
    }
    .param input[type='range'],
    .param select {
      grid-row: 2;
      grid-column: 1 / -1;
    }
    .param input[type='range'] {
      height: 8px;
    }
    .param input[type='range']::-webkit-slider-thumb {
      width: 28px;
      height: 28px;
    }
    .stepper {
      grid-row: 1;
      grid-column: 2;
      grid-template-columns: 2.6rem 4.5rem 2.6rem;
    }
    .stepper button {
      font-size: 1.1rem;
      padding: 8px 0;
    }
  }
  /* Touch screens: a bigger knob and track to grab with a finger. */
  @media (pointer: coarse) {
    input[type='range'] {
      height: 8px;
    }
    input[type='range']::-webkit-slider-thumb {
      width: 30px;
      height: 30px;
      border-width: 4px;
    }
  }
  /* --- Device faces ------------------------------------------------------------------------------------- */
  .knob-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 14px 10px;
  }
  .selector {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 0.82rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    color: var(--ink, var(--text));
  }
  .selector select {
    background: #0e0d0c;
    color: #fff4dc;
    border: 1px solid #3d3933;
    border-radius: 6px;
    padding: 8px 10px;
    font-weight: 600;
    min-width: 7rem;
  }
  .off {
    filter: saturate(0.35) brightness(0.7);
  }

  /* Stompbox: a coloured metal box, the knobs on top, the name printed, LED and footswitch at the bottom. */
  .pedal {
    --ink: #fff7e8;
    align-self: center;
    width: min(100%, 520px);
    background:
      linear-gradient(160deg, rgb(255 255 255 / 0.16), transparent 40%),
      var(--enc);
    border-radius: 18px;
    padding: 22px 18px 18px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    box-shadow:
      inset 0 2px 0 rgb(255 255 255 / 0.25),
      inset 0 -6px 12px rgb(0 0 0 / 0.35),
      0 10px 24px rgb(0 0 0 / 0.45);
  }
  .selectors {
    display: flex;
    gap: 12px;
  }
  .pedal-name {
    font-size: 1.7rem;
    font-weight: 700;
    letter-spacing: 0.06em;
    color: var(--ink);
    text-shadow: 0 1px 0 rgb(0 0 0 / 0.35);
    text-align: center;
    line-height: 1.1;
  }
  .pedal-foot {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
  }
  .led {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #3b1210;
    border: 1px solid rgb(0 0 0 / 0.5);
  }
  .pedal:not(.off) .led {
    background: #ff3b2f;
    box-shadow: 0 0 12px 3px rgb(255 59 47 / 0.6);
  }
  .footswitch {
    width: 64px;
    height: 64px;
    border-radius: 50%;
    border: 3px solid #8e9296;
    background: radial-gradient(circle at 35% 30%, #f2f3f4, #a8acb0 45%, #6c7074);
    box-shadow:
      0 4px 0 #3d4044,
      0 6px 12px rgb(0 0 0 / 0.5);
    min-height: 0;
  }
  .footswitch:active {
    transform: translateY(3px);
    box-shadow: 0 1px 0 #3d4044;
  }

  /* Amp head: tolex frame, a dark strip with the model name, a gold control plate. */
  .amp {
    --ink: #2a2116;
    align-self: center;
    width: min(100%, 760px);
    background: repeating-linear-gradient(45deg, #1b1a18 0 2px, #151412 2px 4px);
    border-radius: 14px;
    padding: 14px;
    box-shadow: 0 10px 24px rgb(0 0 0 / 0.5);
  }
  .amp-top {
    background: repeating-linear-gradient(90deg, #2b2620 0 3px, #221e19 3px 6px);
    border: 2px solid #3c352c;
    border-radius: 6px;
    height: 70px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .amp-logo {
    font-size: 2rem;
    font-weight: 700;
    font-style: italic;
    color: #efe1bf;
    letter-spacing: 0.03em;
    text-shadow: 0 2px 0 #000;
  }
  .amp-plate {
    margin-top: 12px;
    background: linear-gradient(180deg, #e3cf98, #c9ad6d 55%, #b39457);
    border-radius: 6px;
    padding: 16px 14px 12px;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 14px 24px;
    box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.6);
  }
  .amp-plate :global(.stepper) {
    background: rgb(30 22 10 / 0.75);
  }
  .jewel-switch {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    background: none;
    border: none;
    color: var(--ink);
    font-weight: 700;
    min-height: 0;
  }
  .jewel {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: radial-gradient(circle at 40% 35%, #8a2a20, #3a0d08);
    border: 3px solid #8a7650;
  }
  .amp:not(.off) .jewel {
    background: radial-gradient(circle at 40% 35%, #ffd27a, #ff4a1c 60%, #a31b05);
    box-shadow: 0 0 16px 4px rgb(255 90 30 / 0.55);
  }

  /* Speaker cabinet: grille cloth with the speakers showing through, a plate for the mic and power amp. */
  .cab {
    --ink: #efe6d6;
    position: relative;
    align-self: center;
    width: min(100%, 620px);
    background: #161513;
    border-radius: 12px;
    padding: 14px;
    box-shadow: 0 10px 24px rgb(0 0 0 / 0.5);
  }
  .grille {
    display: grid;
    grid-template-columns: repeat(min(var(--n), 2), 1fr);
    gap: 12px;
    padding: 16px;
    border-radius: 6px;
    background:
      repeating-linear-gradient(45deg, rgb(255 255 255 / 0.06) 0 2px, transparent 2px 5px),
      repeating-linear-gradient(-45deg, rgb(0 0 0 / 0.25) 0 2px, transparent 2px 5px),
      #4b4437;
    justify-items: center;
  }
  .speaker {
    width: min(100%, 150px);
    aspect-ratio: 1;
    border-radius: 50%;
    background: radial-gradient(circle, #1b1a18 0 12%, #2c2a26 13% 22%, rgb(0 0 0 / 0.35) 23% 70%, rgb(0 0 0 / 0.15) 71%);
    opacity: 0.8;
  }
  .cab-plate {
    margin-top: 12px;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: flex-end;
    gap: 14px;
    background: #222;
    border-radius: 6px;
    padding: 12px;
  }
  .cab-badge {
    position: absolute;
    top: 22px;
    left: 26px;
    background: #d8cbb0;
    color: #1d1a15;
    font-weight: 700;
    font-size: 0.85rem;
    padding: 3px 8px;
    border-radius: 3px;
  }
  @media (max-width: 600px) {
    .pedal {
      padding: 18px 10px 14px;
    }
    .pedal-name {
      font-size: 1.35rem;
    }
    .amp-logo {
      font-size: 1.5rem;
    }
    .amp-plate {
      gap: 12px 8px;
      padding: 12px 6px 10px;
    }
  }
  /* Tablets and phones: the page scrolls, so the model list gets its own height instead of the whole list's. */
  @media (max-width: 1100px) {
    .panel {
      height: auto;
      align-items: start;
    }
    ol {
      flex: none;
      max-height: 420px;
    }
  }
  /* Graphic EQ: a light metal pedal with a little screen showing the curve, and one fader per band. */
  .geq {
    --ink: #1f1d1a;
    align-self: center;
    width: min(100%, 620px);
    background: linear-gradient(160deg, #e9e6e0, #bdb9b1 60%, #a9a59d);
    border-radius: 18px;
    padding: 18px 16px 16px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    box-shadow:
      inset 0 2px 0 rgb(255 255 255 / 0.6),
      inset 0 -6px 12px rgb(0 0 0 / 0.2),
      0 10px 24px rgb(0 0 0 / 0.45);
  }
  .geq-screen {
    position: relative;
    width: 100%;
    height: 96px;
    background: #10100f;
    border-radius: 8px;
    border: 3px solid #4a4743;
    overflow: hidden;
  }
  .geq-screen svg {
    width: 100%;
    height: 100%;
  }
  .geq-screen .grid,
  .geq-screen .grid0 {
    stroke: #2f2d29;
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }
  .geq-screen .grid0 {
    stroke: #4a4640;
  }
  .geq-screen .curve {
    fill: none;
    stroke: var(--accent);
    stroke-width: 3;
    vector-effect: non-scaling-stroke;
    filter: drop-shadow(0 0 4px var(--glow));
  }
  .geq-name {
    position: absolute;
    left: 10px;
    top: 6px;
    font-size: 0.8rem;
    font-weight: 700;
    color: #8e877b;
    letter-spacing: 0.05em;
  }
  .peq-hint {
    margin: -8px 0 0;
    font-size: 0.85rem;
    color: #5d574e;
  }
  .geq-faders {
    display: flex;
    width: 100%;
    justify-content: space-around;
    gap: 4px;
  }
  .geq .led {
    background: #3b1210;
  }
  .geq:not(.off) .led {
    background: #ff3b2f;
    box-shadow: 0 0 12px 3px rgb(255 59 47 / 0.6);
  }
  .geq-knobs :global(.stepper) {
    background: rgb(0 0 0 / 0.6);
  }
</style>
