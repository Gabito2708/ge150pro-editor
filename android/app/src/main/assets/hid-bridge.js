// WebHID for the Android app: the editor calls navigator.hid as in Chrome on a computer; this file answers those calls
// through the app's USB bridge (window.AndroidHid, in MainActivity.java). It only covers what src/lib/device.ts uses:
// requestDevice, getDevices, the disconnect event, open/close, sendReport and the inputreport event.
// It also saves downloads (backups, exported presets) to the tablet's Downloads folder, which a WebView cannot do alone.
(function () {
  'use strict';
  var bridge = window.AndroidHid;
  if (!bridge) return;

  function toBase64(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function fromBase64(b64) {
    var s = atob(b64);
    var out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  function asBytes(data) {
    if (data instanceof ArrayBuffer) return new Uint8Array(data);
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }

  // One object per plugged-in pedal, so `event.device === this.dev` in device.ts holds across events.
  var current = null;

  function HIDDevice(info) {
    var target = new EventTarget();
    this._target = target;
    this.vendorId = info.vendorId;
    this.productId = info.productId;
    this.productName = info.productName || 'GE150Pro';
    this.collections = [];
    this.opened = false;
    this.oninputreport = null;
  }
  HIDDevice.prototype.addEventListener = function (t, f, o) { this._target.addEventListener(t, f, o); };
  HIDDevice.prototype.removeEventListener = function (t, f, o) { this._target.removeEventListener(t, f, o); };
  HIDDevice.prototype.dispatchEvent = function (e) {
    var handler = this['on' + e.type];
    if (typeof handler === 'function') handler.call(this, e);
    return this._target.dispatchEvent(e);
  };
  HIDDevice.prototype.open = function () {
    var err = bridge.open();
    if (err) return Promise.reject(new DOMException(err, 'NotAllowedError'));
    this.opened = true;
    return Promise.resolve();
  };
  HIDDevice.prototype.close = function () {
    bridge.close();
    this.opened = false;
    return Promise.resolve();
  };
  HIDDevice.prototype.forget = function () { return this.close(); };
  HIDDevice.prototype.sendReport = function (reportId, data) {
    if (!this.opened) return Promise.reject(new DOMException('El pedal no está abierto', 'InvalidStateError'));
    // No report IDs on this pedal: the 64 bytes go out as they are (reportId is 0).
    var err = bridge.send(toBase64(asBytes(data)));
    if (err) return Promise.reject(new DOMException(err, 'NetworkError'));
    return Promise.resolve();
  };

  function info() {
    try {
      var list = JSON.parse(bridge.list());
      return list.length ? list[0] : null;
    } catch (e) {
      return null;
    }
  }
  function deviceFor(i) {
    if (!i) return null;
    if (!current || current.vendorId !== i.vendorId || current.productId !== i.productId) current = new HIDDevice(i);
    return current;
  }

  var hid = new EventTarget();
  var pendingPermission = null;

  hid.getDevices = function () {
    var i = info();
    return Promise.resolve(i && i.granted ? [deviceFor(i)] : []);
  };
  hid.requestDevice = function () {
    var i = info();
    if (!i) return Promise.reject(new DOMException('No hay un GE150 Pro conectado por USB. Conéctalo y vuelve a intentar.', 'NotFoundError'));
    if (i.granted) return Promise.resolve([deviceFor(i)]);
    return new Promise(function (resolve) {
      pendingPermission = function (granted) {
        resolve(granted ? [deviceFor(info() || i)] : []);
      };
      bridge.requestPermission();
    });
  };

  // Called by MainActivity.java.
  window.__androidHid = {
    report: function (b64) {
      if (!current || !current.opened) return;
      var bytes = fromBase64(b64);
      var e = new Event('inputreport');
      e.device = current;
      e.reportId = 0;
      e.data = new DataView(bytes.buffer);
      current.dispatchEvent(e);
    },
    permission: function (granted) {
      var p = pendingPermission;
      pendingPermission = null;
      if (p) p(granted);
    },
    connect: function () {
      var i = info();
      if (!i) return;
      var e = new Event('connect');
      e.device = deviceFor(i);
      hid.dispatchEvent(e);
    },
    disconnect: function () {
      if (!current) return;
      var d = current;
      d.opened = false;
      current = null;
      var e = new Event('disconnect');
      e.device = d;
      hid.dispatchEvent(e);
    },
  };

  Object.defineProperty(navigator, 'hid', { value: hid, configurable: true });
  // Lets the page's styles hide what the app cannot do (choosing a folder of .mo files).
  (function mark() {
    if (document.documentElement) document.documentElement.classList.add('android');
    else document.addEventListener('readystatechange', mark, { once: true });
  })();

  // Downloads: the editor offers files as <a download href="blob:…">; hand them to the app instead.
  var click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    var href = this.href || '';
    if (this.download && (href.indexOf('blob:') === 0 || href.indexOf('data:') === 0)) {
      var name = this.download;
      fetch(href)
        .then(function (r) { return r.blob(); })
        .then(function (b) {
          return b.arrayBuffer().then(function (buf) {
            bridge.saveFile(name, b.type || 'application/octet-stream', toBase64(new Uint8Array(buf)));
          });
        })
        .catch(function (e) { alert('No se pudo guardar ' + name + ': ' + e); });
      return;
    }
    return click.call(this);
  };
})();
