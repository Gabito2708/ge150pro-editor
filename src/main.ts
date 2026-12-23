import { mount } from 'svelte';
import App from './App.svelte';
import '@fontsource/barlow-semi-condensed/latin-400.css';
import '@fontsource/barlow-semi-condensed/latin-500.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import '@fontsource/barlow-semi-condensed/latin-700.css';
import './app.css';

mount(App, { target: document.getElementById('app')! });

// Dev builds only: expose state for protocol investigation from the browser console.
if (import.meta.env.DEV) {
  import('./lib/store.svelte').then(({ editor }) => ((window as unknown as { ge150: unknown }).ge150 = editor));
}
