package org.ajdapp.wirelessrepairs;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * Downloads the newest build of this app and hands it to Android's installer.
 * The address is fixed at build time, so a web page can start an update but cannot choose the file.
 */
final class AppUpdater {
    static final int INSTALL_PERMISSION_REQUEST = 1013;
    private static final long MAX_BYTES = 80L * 1024 * 1024;

    interface Listener {
        /** Always called on the main thread. */
        void onUpdateStatus(String state, int percent, String message);
    }

    /** A failure whose message is written for the person using the app. */
    private static final class UpdateException extends Exception {
        UpdateException(String message) { super(message); }
    }

    private final Activity activity;
    private final Listener listener;
    private boolean running;
    private File ready;

    AppUpdater(Activity activity, Listener listener) {
        this.activity = activity;
        this.listener = listener;
    }

    /** Main thread only. */
    void start() {
        if (running) return;
        running = true;
        report("downloading", 0, "");
        new Thread(() -> {
            String problem;
            try {
                File apk = download();
                check(apk);
                activity.runOnUiThread(() -> {
                    running = false;
                    if (gone()) return;
                    ready = apk;
                    install();
                });
                return;
            } catch (UpdateException error) {
                problem = error.getMessage();
            } catch (Exception error) {
                problem = "The update did not download. Check your connection and try again.";
            }
            final String message = problem;
            activity.runOnUiThread(() -> {
                running = false;
                report("error", 0, message);
            });
        }, "ajd-update").start();
    }

    /** Called when the person returns from Android's "install unknown apps" screen. */
    void onPermissionResult() {
        if (ready == null) return;
        if (mayInstall()) install();
        else report("error", 0, "Android needs permission to install updates from this app. Tap Update now to try again.");
    }

    private boolean gone() {
        return activity.isFinishing() || activity.isDestroyed();
    }

    private void report(String state, int percent, String message) {
        if (!gone()) listener.onUpdateStatus(state, percent, message);
    }

    private File download() throws IOException, UpdateException {
        File folder = new File(activity.getCacheDir(), "updates");
        if (!folder.isDirectory() && !folder.mkdirs()) {
            throw new UpdateException("There is no space to download the update.");
        }
        File apk = new File(folder, "update.apk");
        HttpURLConnection connection = (HttpURLConnection) new URL(BuildConfig.UPDATE_URL).openConnection();
        connection.setConnectTimeout(20_000);
        connection.setReadTimeout(30_000);
        connection.setUseCaches(false);
        try {
            if (connection.getResponseCode() != HttpURLConnection.HTTP_OK) {
                throw new IOException("HTTP " + connection.getResponseCode());
            }
            long total = connection.getContentLength();
            long done = 0;
            int shown = 0;
            try (InputStream input = connection.getInputStream();
                    OutputStream output = new FileOutputStream(apk)) {
                byte[] buffer = new byte[32 * 1024];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    done += count;
                    if (done > MAX_BYTES) throw new IOException("Unexpected size");
                    output.write(buffer, 0, count);
                    int percent = total > 0 ? (int) (done * 100 / total) : 0;
                    if (percent > shown) {
                        shown = percent;
                        activity.runOnUiThread(() -> report("downloading", percent, ""));
                    }
                }
            }
            if (total > 0 && done != total) throw new IOException("Incomplete download");
            return apk;
        } finally {
            connection.disconnect();
        }
    }

    // Android repeats these checks, but only says "App not installed" when one fails.
    private void check(File apk) throws UpdateException, PackageManager.NameNotFoundException {
        PackageManager manager = activity.getPackageManager();
        PackageInfo update = manager.getPackageArchiveInfo(apk.getPath(), signingFlag());
        if (update == null || !activity.getPackageName().equals(update.packageName)) {
            throw new UpdateException("The downloaded file is not a valid update. Try again in a few minutes.");
        }
        if (update.versionCode <= BuildConfig.VERSION_CODE) {
            throw new UpdateException("This is already the newest version.");
        }
        Set<Signature> current = signatures(manager.getPackageInfo(activity.getPackageName(), signingFlag()));
        Set<Signature> next = signatures(update);
        // Some Android versions cannot read the signature of a file. Their installer still checks it.
        if (!next.isEmpty() && !next.equals(current)) {
            throw new UpdateException("This update cannot replace the installed app. "
                    + "Uninstall the app, then install it again from repair.ajdapp.org/download.");
        }
    }

    @SuppressWarnings("deprecation")
    private static int signingFlag() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
    }

    @SuppressWarnings("deprecation")
    private static Set<Signature> signatures(PackageInfo info) {
        Signature[] found = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? (info.signingInfo == null ? null : info.signingInfo.getApkContentsSigners())
                : info.signatures;
        return found == null ? new HashSet<>() : new HashSet<>(Arrays.asList(found));
    }

    private boolean mayInstall() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.O
                || activity.getPackageManager().canRequestPackageInstalls();
    }

    private void install() {
        try {
            if (!mayInstall()) {
                report("permission", 100, "");
                activity.startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + activity.getPackageName())), INSTALL_PERMISSION_REQUEST);
                return;
            }
            Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".files", ready);
            Intent installer = new Intent(Intent.ACTION_VIEW);
            installer.setDataAndType(uri, "application/vnd.android.package-archive");
            installer.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            activity.startActivity(installer);
            report("installing", 100, "");
        } catch (ActivityNotFoundException error) {
            report("error", 0, "This device blocks app installs. Download the app from repair.ajdapp.org/download instead.");
        }
    }
}
