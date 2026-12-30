package com.ge150pro.editor;

import android.content.Context;
import android.media.AudioDeviceInfo;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Build;

import java.util.ArrayList;
import java.util.List;

/**
 * Measures how loud the pedal plays, for levelling presets. The GE150 Pro is also a USB audio interface: its sound
 * comes in as a USB input, which is preferred over the phone's own microphone. Records levels only (one dBFS value
 * per 100 ms); no audio is kept.
 */
final class AudioMeter {
    private static final int RATE = 48000;
    private static final int BLOCK = RATE / 10;

    private final Context context;
    private AudioRecord rec;
    private Thread thread;
    private volatile boolean running;
    private final List<Double> levels = new ArrayList<>();

    AudioMeter(Context context) {
        this.context = context;
    }

    /** The pedal's USB input, if Android lists one. */
    private AudioDeviceInfo usbInput() {
        if (Build.VERSION.SDK_INT < 23) return null;
        AudioManager am = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
        for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_INPUTS)) {
            int t = d.getType();
            if (t == AudioDeviceInfo.TYPE_USB_DEVICE || t == AudioDeviceInfo.TYPE_USB_HEADSET) return d;
        }
        return null;
    }

    /** Starts measuring. Returns "usb:<name>", "mic:<name>" (no USB input found), or "error:<why>". */
    synchronized String start() {
        stopRecording();
        levels.clear();
        int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        if (min <= 0) return "error:el celular no puede grabar a 48 kHz";
        int source = Build.VERSION.SDK_INT >= 24 ? MediaRecorder.AudioSource.UNPROCESSED : MediaRecorder.AudioSource.MIC;
        try {
            rec = new AudioRecord(source, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, BLOCK * 4));
        } catch (Exception e) {
            return "error:" + e.getMessage();
        }
        if (rec.getState() != AudioRecord.STATE_INITIALIZED) {
            // some phones offer no unprocessed source
            rec.release();
            rec = new AudioRecord(MediaRecorder.AudioSource.MIC, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, BLOCK * 4));
            if (rec.getState() != AudioRecord.STATE_INITIALIZED) {
                rec.release();
                rec = null;
                return "error:no se pudo abrir la entrada de audio";
            }
        }
        AudioDeviceInfo usb = usbInput();
        if (usb != null && Build.VERSION.SDK_INT >= 23) rec.setPreferredDevice(usb);
        try {
            rec.startRecording();
        } catch (Exception e) {
            rec.release();
            rec = null;
            return "error:" + e.getMessage();
        }
        running = true;
        final AudioRecord r = rec;
        thread = new Thread(() -> {
            short[] buf = new short[BLOCK];
            while (running) {
                int n = 0;
                while (running && n < BLOCK) {
                    int got = r.read(buf, n, BLOCK - n);
                    if (got <= 0) break;
                    n += got;
                }
                if (n < BLOCK / 2) continue;
                double sum = 0;
                for (int i = 0; i < n; i++) sum += (double) buf[i] * buf[i];
                double rms = Math.sqrt(sum / n) / 32768.0;
                double db = rms > 0 ? 20 * Math.log10(rms) : -120;
                synchronized (levels) {
                    levels.add(db);
                }
            }
        }, "ge150-meter");
        thread.start();
        AudioDeviceInfo routed = Build.VERSION.SDK_INT >= 24 ? rec.getRoutedDevice() : null;
        AudioDeviceInfo used = routed != null ? routed : usb;
        boolean isUsb = used != null && (used.getType() == AudioDeviceInfo.TYPE_USB_DEVICE || used.getType() == AudioDeviceInfo.TYPE_USB_HEADSET);
        String name = used != null && used.getProductName() != null ? used.getProductName().toString() : "micrófono";
        return (isUsb ? "usb:" : "mic:") + name;
    }

    /** Stops and returns the levels as a JSON array of dBFS values, one per 100 ms. */
    synchronized String stop() {
        stopRecording();
        StringBuilder sb = new StringBuilder("[");
        synchronized (levels) {
            for (int i = 0; i < levels.size(); i++) {
                if (i > 0) sb.append(',');
                sb.append(String.format(java.util.Locale.ROOT, "%.2f", levels.get(i)));
            }
        }
        return sb.append(']').toString();
    }

    private void stopRecording() {
        running = false;
        if (thread != null) {
            try {
                thread.join(500);
            } catch (InterruptedException ignored) {
                Thread.currentThread().interrupt();
            }
            thread = null;
        }
        if (rec != null) {
            try {
                rec.stop();
            } catch (Exception ignored) {
            }
            rec.release();
            rec = null;
        }
    }
}
