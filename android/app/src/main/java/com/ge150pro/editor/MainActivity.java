package com.ge150pro.editor;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.hardware.usb.UsbConstants;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbEndpoint;
import android.hardware.usb.UsbInterface;
import android.hardware.usb.UsbManager;
import android.hardware.usb.UsbRequest;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.concurrent.TimeoutException;

/**
 * Runs the GE150 Pro Editor (the web app, bundled in assets/www) in a WebView and gives it the pedal over USB.
 * The web app talks WebHID; assets/hid-bridge.js turns those calls into calls to {@link Bridge}.
 */
public class MainActivity extends Activity {
    static final int VENDOR_ID = 0x0483;
    static final int PRODUCT_ID = 0x5703;
    static final int REPORT_SIZE = 64;
    /** The pedal's control channel (docs/protocol.md): HID interface 5. */
    static final int CONTROL_INTERFACE = 5;

    private static final String HOST = "appassets.local";
    private static final String START = "https://" + HOST + "/index.html";
    private static final String ACTION_PERMISSION = "com.ge150pro.editor.USB_PERMISSION";
    private static final int PICK_FILE = 1;

    private final Handler main = new Handler(Looper.getMainLooper());
    private WebView web;
    private UsbManager usb;
    private ValueCallback<Uri[]> fileCallback;

    // The open connection; guarded by `this`.
    private UsbDeviceConnection conn;
    private UsbInterface intf;
    private UsbEndpoint in;
    private UsbEndpoint out;
    private volatile Thread reader;
    private volatile boolean reading;
    /** Goes up on every close, so reports read by an old connection are dropped instead of reaching the new one. */
    private volatile int generation;

    private final BroadcastReceiver usbReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            String action = intent.getAction();
            UsbDevice dev = intent.getParcelableExtra(UsbManager.EXTRA_DEVICE);
            if (ACTION_PERMISSION.equals(action)) {
                boolean granted = findPedal() != null && usb.hasPermission(findPedal());
                js("window.__androidHid && window.__androidHid.permission(" + granted + ")");
            } else if (UsbManager.ACTION_USB_DEVICE_DETACHED.equals(action)) {
                if (dev == null || isPedal(dev)) {
                    closeConnection();
                    js("window.__androidHid && window.__androidHid.disconnect()");
                }
            } else if (UsbManager.ACTION_USB_DEVICE_ATTACHED.equals(action)) {
                if (dev != null && isPedal(dev)) js("window.__androidHid && window.__androidHid.connect()");
            }
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        usb = (UsbManager) getSystemService(Context.USB_SERVICE);

        IntentFilter filter = new IntentFilter();
        filter.addAction(ACTION_PERMISSION);
        filter.addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED);
        filter.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(usbReceiver, filter, Context.RECEIVER_EXPORTED);
        else registerReceiver(usbReceiver, filter);

        web = new WebView(this);
        web.setBackgroundColor(0xFF1B1A18);
        // Android 15 draws apps under the status and navigation bars: pad the page by their size.
        android.widget.FrameLayout root = new android.widget.FrameLayout(this);
        root.setBackgroundColor(0xFF1B1A18);
        root.addView(web, new android.widget.FrameLayout.LayoutParams(-1, -1));
        if (Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets b = insets.getInsets(android.view.WindowInsets.Type.systemBars()
                        | android.view.WindowInsets.Type.displayCutout() | android.view.WindowInsets.Type.ime());
                v.setPadding(b.left, b.top, b.right, b.bottom);
                return android.view.WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setSupportMultipleWindows(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        web.addJavascriptInterface(new Bridge(), "AndroidHid");
        meter = new AudioMeter(this);
        web.addJavascriptInterface(new AudioBridge(), "AndroidAudio");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl(START);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        // Launched again by plugging in the pedal (USB_DEVICE_ATTACHED, see AndroidManifest.xml).
        if (UsbManager.ACTION_USB_DEVICE_ATTACHED.equals(intent.getAction())) {
            js("window.__androidHid && window.__androidHid.connect()");
        }
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (meter != null) meter.stop();
        closeConnection();
        try {
            unregisterReceiver(usbReceiver);
        } catch (IllegalArgumentException ignored) {
        }
        web.destroy();
        super.onDestroy();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == PICK_FILE && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            fileCallback = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    // --- USB -----------------------------------------------------------------------------------------------------

    static boolean isPedal(UsbDevice d) {
        return d.getVendorId() == VENDOR_ID && d.getProductId() == PRODUCT_ID;
    }

    UsbDevice findPedal() {
        for (UsbDevice d : usb.getDeviceList().values()) if (isPedal(d)) return d;
        return null;
    }

    /** The HID interface that carries the editor protocol: interface 5, or else the first HID interface. */
    static UsbInterface controlInterface(UsbDevice d) {
        UsbInterface firstHid = null;
        for (int i = 0; i < d.getInterfaceCount(); i++) {
            UsbInterface f = d.getInterface(i);
            if (f.getInterfaceClass() != UsbConstants.USB_CLASS_HID) continue;
            if (f.getId() == CONTROL_INTERFACE) return f;
            if (firstHid == null) firstHid = f;
        }
        return firstHid;
    }

    /** Opens the pedal; returns an error message, or "" when it is open. */
    synchronized String openConnection() {
        if (conn != null) return "";
        UsbDevice d = findPedal();
        if (d == null) return "No hay un GE150 Pro conectado por USB.";
        if (!usb.hasPermission(d)) return "No se dio permiso para usar el GE150 Pro.";
        UsbInterface f = controlInterface(d);
        if (f == null) return "No se encontró la interfaz de control del GE150 Pro.";
        UsbEndpoint epIn = null, epOut = null;
        for (int i = 0; i < f.getEndpointCount(); i++) {
            UsbEndpoint e = f.getEndpoint(i);
            if (e.getType() != UsbConstants.USB_ENDPOINT_XFER_INT) continue;
            if (e.getDirection() == UsbConstants.USB_DIR_IN) epIn = e;
            else epOut = e;
        }
        if (epIn == null) return "No se encontró la entrada USB del GE150 Pro.";
        UsbDeviceConnection c = usb.openDevice(d);
        if (c == null) return "Android no pudo abrir el GE150 Pro.";
        if (!c.claimInterface(f, true)) {
            c.close();
            return "Otra app está usando el GE150 Pro.";
        }
        conn = c;
        intf = f;
        in = epIn;
        out = epOut;
        startReader();
        keepScreenOn(true);
        return "";
    }

    synchronized void closeConnection() {
        reading = false;
        // Wait for the reader to leave bulkTransfer before closing: closing a connection that another thread is still
        // reading from can block inside Android's USB code, and the whole app then freezes (seen after writing presets,
        // when the editor closes and reopens the pedal to read every preset back).
        Thread r = reader;
        reader = null;
        generation++;
        if (r != null && r != Thread.currentThread()) {
            r.interrupt();
            try {
                r.join(1500);
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }
        }
        if (conn != null) {
            try {
                conn.releaseInterface(intf);
            } catch (Exception ignored) {
            }
            conn.close();
        }
        conn = null;
        intf = null;
        in = null;
        out = null;
        keepScreenOn(false);
    }

    /** While the pedal is open the screen stays on, so a long write or read-back is not cut off by the screen lock. */
    private void keepScreenOn(boolean on) {
        main.post(() -> {
            if (on) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
    }

    private void startReader() {
        final UsbDeviceConnection c = conn;
        final UsbEndpoint ep = in;
        reading = true;
        final int gen = generation;
        reader = new Thread(() -> {
            if (Build.VERSION.SDK_INT >= 26 && readQueued(c, ep, gen)) return;
            readBlocking(c, ep, gen);
        }, "ge150-usb-reader");
        reader.start();
    }

    private boolean stillReading() {
        return reading && reader == Thread.currentThread();
    }

    private void deliver(byte[] buf, int n, int gen) {
        final String script = "window.__androidHid && window.__androidHid.report('"
                + Base64.encodeToString(Arrays.copyOf(buf, n), Base64.NO_WRAP) + "')";
        main.post(() -> {
            if (gen == generation && web != null) web.evaluateJavascript(script, null);
        });
    }

    /**
     * Android 8+: one queued request that stays queued across the 250 ms waits. A blocking bulkTransfer that times out
     * can lose a report that arrives just then, which broke a preset in the middle (bad CRC for cmd 0x20) while the
     * pedal sent all 200 presets. Returns false when the request API cannot be used, so the caller falls back.
     */
    @android.annotation.TargetApi(26)
    private boolean readQueued(UsbDeviceConnection c, UsbEndpoint ep, int gen) {
        UsbRequest req = new UsbRequest();
        if (!req.initialize(c, ep)) return false;
        ByteBuffer buf = ByteBuffer.allocate(Math.max(REPORT_SIZE, ep.getMaxPacketSize()));
        try {
            while (stillReading()) {
                buf.clear();
                if (!req.queue(buf)) return true;
                UsbRequest done = null;
                while (done == null) {
                    if (!stillReading()) {
                        req.cancel();
                        try {
                            c.requestWait(200);
                        } catch (Exception ignored) {
                        }
                        return true;
                    }
                    try {
                        done = c.requestWait(250);
                    } catch (TimeoutException e) {
                        // nothing yet; the request stays queued
                    } catch (Exception e) {
                        return true;
                    }
                }
                int n = buf.position();
                if (n > 0) deliver(buf.array(), n, gen);
            }
            return true;
        } finally {
            req.close();
        }
    }

    private void readBlocking(UsbDeviceConnection c, UsbEndpoint ep, int gen) {
        byte[] buf = new byte[Math.max(REPORT_SIZE, ep.getMaxPacketSize())];
        while (stillReading()) {
            int n;
            try {
                n = c.bulkTransfer(ep, buf, buf.length, 250);
            } catch (Exception e) {
                break;
            }
            if (n > 0) deliver(buf, n, gen);
        }
    }

    /** Sends one output report; returns an error message, or "". */
    synchronized String sendReport(byte[] data) {
        if (conn == null) return "El GE150 Pro no está abierto.";
        byte[] report = data.length == REPORT_SIZE ? data : Arrays.copyOf(data, REPORT_SIZE);
        int r;
        if (out != null) {
            r = conn.bulkTransfer(out, report, report.length, 1000);
        } else {
            // No interrupt OUT endpoint: HID SET_REPORT (output report, no report ID) on the control pipe.
            r = conn.controlTransfer(0x21, 0x09, 0x0200, intf.getId(), report, report.length, 1000);
        }
        return r < 0 ? "Falló el envío al GE150 Pro." : "";
    }

    private void js(String script) {
        main.post(() -> {
            if (web != null) web.evaluateJavascript(script, null);
        });
    }

    // --- Files ---------------------------------------------------------------------------------------------------

    /** Saves a download from the editor (a backup or a preset) to Downloads; returns where it went. */
    String saveDownload(String name, String mime, byte[] bytes) throws IOException {
        String safe = name.replaceAll("[\\\\/:*?\"<>|]", "_");
        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, safe);
            v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/GE150 Pro");
            Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (uri == null) throw new IOException("no hay espacio en Descargas");
            try (OutputStream os = getContentResolver().openOutputStream(uri)) {
                if (os == null) throw new IOException("no se puede escribir");
                os.write(bytes);
            }
            return "Descargas/GE150 Pro/" + safe;
        }
        File dir = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "GE150 Pro");
        if (!dir.exists() && !dir.mkdirs()) throw new IOException("cannot create " + dir);
        File f = new File(dir, safe);
        try (FileOutputStream os = new FileOutputStream(f)) {
            os.write(bytes);
        }
        return f.getAbsolutePath();
    }

    // --- JavaScript interface ------------------------------------------------------------------------------------

    /** Called from assets/hid-bridge.js on the WebView's JavaBridge thread. */
    class Bridge {
        @JavascriptInterface
        public String list() {
            UsbDevice d = findPedal();
            if (d == null) return "[]";
            String name = d.getProductName() == null ? "GE150Pro" : d.getProductName().replace("\"", "");
            return "[{\"vendorId\":" + d.getVendorId() + ",\"productId\":" + d.getProductId()
                    + ",\"productName\":\"" + name + "\",\"granted\":" + usb.hasPermission(d) + "}]";
        }

        @JavascriptInterface
        public void requestPermission() {
            UsbDevice d = findPedal();
            if (d == null) {
                js("window.__androidHid && window.__androidHid.permission(false)");
                return;
            }
            if (usb.hasPermission(d)) {
                js("window.__androidHid && window.__androidHid.permission(true)");
                return;
            }
            Intent i = new Intent(ACTION_PERMISSION).setPackage(getPackageName());
            int flags = Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0;
            usb.requestPermission(d, PendingIntent.getBroadcast(MainActivity.this, 0, i, flags));
        }

        @JavascriptInterface
        public String open() {
            return openConnection();
        }

        @JavascriptInterface
        public void close() {
            closeConnection();
        }

        @JavascriptInterface
        public String send(String b64) {
            return sendReport(Base64.decode(b64, Base64.DEFAULT));
        }

        @JavascriptInterface
        public void saveFile(String name, String mime, String b64) {
            try {
                String where = saveDownload(name, mime, Base64.decode(b64, Base64.DEFAULT));
                main.post(() -> Toast.makeText(MainActivity.this, "Guardado en " + where, Toast.LENGTH_LONG).show());
            } catch (Exception e) {
                main.post(() -> Toast.makeText(MainActivity.this, "No se pudo guardar " + name + ": " + e.getMessage(), Toast.LENGTH_LONG).show());
            }
        }
    }

    // --- WebView -------------------------------------------------------------------------------------------------

    /** Serves assets/www at https://appassets.local/ (a real origin, so browser storage keeps the backups). */
    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri u = request.getUrl();
            if (HOST.equals(u.getHost())) return false;
            // Links to Mooer's site and the like open in the tablet's browser.
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, u));
            } catch (Exception ignored) {
            }
            return true;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri u = request.getUrl();
            if (!HOST.equals(u.getHost())) return null;
            String path = u.getPath();
            if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
            try {
                if (path.equals("/hid-bridge.js")) return response("hid-bridge.js", path);
                if (path.equals("/es.js")) return response("es.js", path);
                if (path.endsWith(".html")) {
                    // Spanish interface on every page; the USB bridge on the editor. Both load before the editor's
                    // own scripts (those are modules, which run later).
                    String html = new String(readAll(getAssets().open("www" + path)), StandardCharsets.UTF_8);
                    String scripts = "<script src=\"/es.js\"></script>";
                    if (path.equals("/index.html")) scripts = "<script src=\"/hid-bridge.js\"></script>" + scripts;
                    html = html.replaceFirst("<head>", "<head>" + scripts);
                    return new WebResourceResponse("text/html", "utf-8", new ByteArrayInputStream(html.getBytes(StandardCharsets.UTF_8)));
                }
                return response("www" + path, path);
            } catch (IOException e) {
                WebResourceResponse r = new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
                r.setStatusCodeAndReasonPhrase(404, "Not Found");
                return r;
            }
        }

        private WebResourceResponse response(String asset, String path) throws IOException {
            InputStream is = getAssets().open(asset);
            return new WebResourceResponse(mimeType(path), "utf-8", is);
        }
    }

    /** Keeps alert/confirm/prompt (WebChromeClient's defaults) and adds file picking for imports. */
    private class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = callback;
            Intent i = new Intent(Intent.ACTION_GET_CONTENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            // The editor's types (.mo, .json, .zip, .dmg, .mr) have no reliable MIME types on Android: allow any file.
            i.setType("*/*");
            try {
                startActivityForResult(Intent.createChooser(i, "Elige un archivo"), PICK_FILE);
            } catch (Exception e) {
                fileCallback = null;
                return false;
            }
            return true;
        }
    }

    static String mimeType(String path) {
        String p = path.toLowerCase();
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".ico")) return "image/x-icon";
        if (p.endsWith(".woff2")) return "font/woff2";
        if (p.endsWith(".wasm")) return "application/wasm";
        return "application/octet-stream";
    }

    static byte[] readAll(InputStream is) throws IOException {
        try (InputStream s = is) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = s.read(buf)) > 0) b.write(buf, 0, n);
            return b.toByteArray();
        }
    }

    private AudioMeter meter;

    /** Level meter for "Nivelar volumen" (the pedal's USB audio, or the microphone). */
    private final class AudioBridge {
        @JavascriptInterface
        public String start() {
            if (Build.VERSION.SDK_INT >= 23 && checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                main.post(() -> requestPermissions(new String[] {android.Manifest.permission.RECORD_AUDIO}, 41));
                return "permission";
            }
            return meter.start();
        }

        @JavascriptInterface
        public String stop() {
            return meter.stop();
        }
    }
}
