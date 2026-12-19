// Browser tests of the Android app (project 'android' in playwright.config.ts): plays MainActivity.java's part
// (window.AndroidHid) on top of the simulated pedal, so the editor runs through android/app/src/main/assets/hid-bridge.js.
(() => {
  const real = Object.getOwnPropertyDescriptor(Navigator.prototype, 'hid').get.call(navigator);
  let dev = null;
  let granted = window.__grantAtStart !== false;
  let opened = false;
  real.getDevices().then((d) => (dev = d[0] || null));
  // Like Handler.post to Android's main looper: a strict FIFO queue (setTimeout(0) is not: nested timers get clamped).
  const queue = [];
  const channel = new MessageChannel();
  channel.port1.onmessage = () => queue.shift()();
  const post = (fn) => {
    queue.push(fn);
    channel.port2.postMessage(0);
  };
  real.addEventListener('disconnect', () => {
    dev = null;
    opened = false;
    post(() => window.__androidHid.disconnect());
  });
  real.addEventListener('connect', () => {
    real.getDevices().then((d) => {
      dev = d[0] || null;
      post(() => window.__androidHid.connect());
    });
  });
  const b64 = (bytes) => btoa(String.fromCharCode(...bytes));
  window.__javaLog = [];
  window.AndroidHid = {
    list() {
      return dev ? JSON.stringify([{ vendorId: dev.vendorId, productId: dev.productId, productName: dev.productName, granted }]) : '[]';
    },
    requestPermission() {
      window.__javaLog.push('requestPermission');
      // The Android dialog: the user taps Allow.
      setTimeout(() => {
        granted = true;
        window.__androidHid.permission(true);
      }, 50);
    },
    open() {
      if (!dev) return 'No GE150 Pro is connected by USB.';
      if (!granted) return 'Permission to use the GE150 Pro was not given.';
      if (opened) return '';
      dev.opened = true; // claimInterface is synchronous in Java
      opened = true;
      window.__javaLog.push('open');
      if (dev.__bridged) return '';
      dev.__bridged = true;
      dev.addEventListener('inputreport', (e) => {
        if (!opened) return;
        const bytes = new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength);
        const s = b64(bytes);
        post(() => window.__androidHid.report(s));
      });
      return '';
    },
    close() {
      opened = false;
      if (dev) dev.opened = false;
    },
    send(s) {
      if (!dev || !opened) return 'The GE150 Pro is not open.';
      const bytes = Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
      if (bytes.length !== 64) return 'bad report length ' + bytes.length;
      dev.sendReport(0, bytes).catch((e) => window.__javaLog.push('send error ' + e));
      return '';
    },
    saveFile(name, mime, s) {
      window.__javaLog.push('saveFile ' + name + ' ' + mime + ' ' + atob(s).length);
    },
  };
})();
