package org.ajdapp.wirelessrepairs;

import android.app.Activity;
import android.content.ClipData;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.Context;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintDocumentAdapter;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.ProgressBar;
import android.widget.Toast;
import android.util.Base64;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.io.IOException;
import java.io.ByteArrayInputStream;
import org.json.JSONObject;
import org.json.JSONTokener;

public class MainActivity extends Activity {
    private static final String HOME_URL = BuildConfig.HOME_URL;
    private static final String TRUSTED_HOST = "repair.ajdapp.org";
    private static final int FILE_CHOOSE_REQUEST = 1011;
    private static final int PDF_SAVE_REQUEST = 1012;

    private WebView webView;
    private ProgressBar progressBar;
    private ValueCallback<Uri[]> pendingFileChooser;
    private String pendingPdfBase64;
    private WebView receiptPrintView;
    private AppUpdater updater;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.BLACK);
        getWindow().setNavigationBarColor(Color.BLACK);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        webView = new WebView(this);
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));

        progressBar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progressBar.setMax(100);
        progressBar.setProgressTintList(android.content.res.ColorStateList.valueOf(
                Color.rgb(37, 99, 235)));
        FrameLayout.LayoutParams progressParams = new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, dp(3));
        root.addView(progressBar, progressParams);
        progressBar.setVisibility(View.GONE);

        setContentView(root);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setUserAgentString(settings.getUserAgentString() + " AJD-Android-App/" + BuildConfig.VERSION_NAME);

        // Keep printing inside the native app: Android WebView doesn't always
        // support JavaScript window.print() like Chrome does.
        webView.addJavascriptInterface(new ReceiptPrintBridge(), "AJDNativePrint");
        updater = new AppUpdater(this, this::updateStatus);
        webView.addJavascriptInterface(new UpdateBridge(), "AJDNativeUpdate");
        WebView.setWebContentsDebuggingEnabled(false);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, false);
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;
                Uri uri = request.getUrl();
                if ("https".equalsIgnoreCase(uri.getScheme())
                        && TRUSTED_HOST.equalsIgnoreCase(uri.getHost())) {
                    return false;
                }
                try {
                    Intent intent;
                    if ("tel".equalsIgnoreCase(uri.getScheme())) {
                        intent = new Intent(Intent.ACTION_DIAL, uri);
                    } else if ("mailto".equalsIgnoreCase(uri.getScheme())) {
                        intent = new Intent(Intent.ACTION_SENDTO, uri);
                    } else if ("https".equalsIgnoreCase(uri.getScheme())
                            || "http".equalsIgnoreCase(uri.getScheme())) {
                        intent = new Intent(Intent.ACTION_VIEW, uri);
                    } else {
                        return true;
                    }
                    startActivity(intent);
                } catch (ActivityNotFoundException err) {
                    Toast.makeText(MainActivity.this,
                            "No application can open this link.", Toast.LENGTH_LONG).show();
                }
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request,
                                        android.webkit.WebResourceError error) {
                if (request.isForMainFrame()) {
                    Toast.makeText(MainActivity.this,
                            "Unable to load AJD's Wireless Repairs. Check your connection.",
                            Toast.LENGTH_LONG).show();
                }
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int progress) {
                progressBar.setProgress(progress);
                progressBar.setVisibility(progress < 100 ? View.VISIBLE : View.GONE);
            }

            // Enables selecting a product image or other file in Store Management.
            @Override
            public boolean onShowFileChooser(WebView view,
                    ValueCallback<Uri[]> filePathCallback,
                    FileChooserParams params) {
                if (pendingFileChooser != null) pendingFileChooser.onReceiveValue(null);
                pendingFileChooser = filePathCallback;
                try {
                    Intent intent = params.createIntent();
                    startActivityForResult(intent, FILE_CHOOSE_REQUEST);
                    return true;
                } catch (ActivityNotFoundException err) {
                    pendingFileChooser = null;
                    Toast.makeText(MainActivity.this,
                            "No file picker is available.", Toast.LENGTH_LONG).show();
                    return false;
                }
            }
        });

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState);
        } else {
            webView.loadUrl(HOME_URL);
        }
    }

    // This bridge only opens Android's standard print preview for the currently
    // loaded HTTPS AJD dashboard. No data is sent to a separate print service.
    private boolean isTrustedPage() {
        if (webView == null || webView.getUrl() == null) return false;
        Uri page = Uri.parse(webView.getUrl());
        return "https".equalsIgnoreCase(page.getScheme())
                && TRUSTED_HOST.equalsIgnoreCase(page.getHost());
    }

    private void receiptStatus(String message) {
        if (webView == null || !isTrustedPage()) return;
        webView.evaluateJavascript("window.dispatchEvent(new CustomEvent('ajd-receipt-native-status',"
                + "{detail:{message:" + JSONObject.quote(message) + "}}));", null);
    }

    private void updateStatus(String state, int percent, String message) {
        if (webView == null || !isTrustedPage()) return;
        webView.evaluateJavascript("window.dispatchEvent(new CustomEvent('ajd-update-status',"
                + "{detail:{state:" + JSONObject.quote(state) + ",percent:" + percent
                + ",message:" + JSONObject.quote(message) + "}}));", null);
    }

    private class UpdateBridge {
        /** "admin" or "store": the two apps have separate downloads. */
        @JavascriptInterface
        public String channel() {
            return BuildConfig.CHANNEL;
        }

        @JavascriptInterface
        public String version() {
            return BuildConfig.VERSION_NAME;
        }

        @JavascriptInterface
        public void install() {
            runOnUiThread(() -> {
                if (isTrustedPage()) updater.start();
            });
        }
    }

    private void releaseReceiptPrintView() {
        if (receiptPrintView != null) {
            receiptPrintView.destroy();
            receiptPrintView = null;
        }
    }

    private void printReceiptHtml(String html, String name) {
        if (!isTrustedPage() || isFinishing() || isDestroyed()) return;
        if (html == null || html.isEmpty() || html.length() > 1_000_000) {
            receiptStatus("The receipt could not load. Close and reopen its preview, then try again.");
            return;
        }
        if (receiptPrintView != null) {
            receiptStatus("Finish or cancel the current print preview before starting another.");
            return;
        }
        final PrintManager manager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
        if (manager == null) {
            receiptStatus("Android printing is unavailable. Use Download PDF to save the receipt.");
            return;
        }
        final String documentName = (name == null ? "AJD-Receipt" : name)
                .replaceAll("[^A-Za-z0-9_.-]", "_");
        // Use only the customer receipt in a separate WebView. Printing the
        // interactive dashboard can produce blank or clipped Android pages.
        receiptPrintView = new WebView(this);
        WebSettings printSettings = receiptPrintView.getSettings();
        printSettings.setJavaScriptEnabled(false);
        printSettings.setAllowFileAccess(false);
        printSettings.setAllowContentAccess(false);
        printSettings.setDomStorageEnabled(false);
        printSettings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        receiptPrintView.setWebViewClient(new WebViewClient() {
            private boolean submitted;

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("https".equalsIgnoreCase(uri.getScheme())
                        && TRUSTED_HOST.equalsIgnoreCase(uri.getHost())) return null;
                return new WebResourceResponse("text/plain", "UTF-8",
                        new ByteArrayInputStream(new byte[0]));
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (submitted || view != receiptPrintView || isFinishing() || isDestroyed()) return;
                submitted = true;
                try {
                    final PrintDocumentAdapter delegate = view.createPrintDocumentAdapter(documentName);
                    PrintDocumentAdapter adapter = new PrintDocumentAdapter() {
                        @Override public void onStart() { delegate.onStart(); }
                        @Override public void onLayout(PrintAttributes oldAttributes,
                                PrintAttributes newAttributes, CancellationSignal cancellationSignal,
                                LayoutResultCallback callback, Bundle extras) {
                            delegate.onLayout(oldAttributes, newAttributes, cancellationSignal, callback, extras);
                        }
                        @Override public void onWrite(PageRange[] pages, ParcelFileDescriptor destination,
                                CancellationSignal cancellationSignal, WriteResultCallback callback) {
                            delegate.onWrite(pages, destination, cancellationSignal, callback);
                        }
                        @Override public void onFinish() {
                            try { delegate.onFinish(); }
                            finally { runOnUiThread(() -> {
                                releaseReceiptPrintView();
                                receiptStatus("Print preview closed. You can print or save this receipt again.");
                            }); }
                        }
                    };
                    PrintAttributes attributes = new PrintAttributes.Builder()
                            .setColorMode(PrintAttributes.COLOR_MODE_MONOCHROME)
                            .build();
                    manager.print(documentName, adapter, attributes);
                    receiptStatus("Android print preview is open. Choose a printer or Save as PDF.");
                } catch (Exception error) {
                    releaseReceiptPrintView();
                    receiptStatus("Could not open Android print preview. Try Download PDF instead.");
                }
            }
        });
        receiptPrintView.loadDataWithBaseURL(HOME_URL, html, "text/html", "UTF-8", null);
    }

    private class ReceiptPrintBridge {
        @JavascriptInterface
        public void printHtml(String html, String requestedName) {
            runOnUiThread(() -> printReceiptHtml(html, requestedName));
        }

        @JavascriptInterface
        public void savePdf(String base64, String requestedName) {
            // Android WebView does not support blob URL downloads reliably.
            // Ask Android where to save a client-generated PDF using Storage Access Framework.
            if (base64 == null || base64.length() > 6_000_000 || base64.isEmpty()) return;
            final String safeName = (requestedName == null ? "AJD-Receipt.pdf" : requestedName)
                    .replaceAll("[^A-Za-z0-9_.-]", "_");
            runOnUiThread(() -> {
                if (!isTrustedPage()) return;
                if (pendingPdfBase64 != null) {
                    Toast.makeText(MainActivity.this,
                            "Complete or cancel the current PDF save first.", Toast.LENGTH_SHORT).show();
                    return;
                }
                pendingPdfBase64 = base64;
                Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                picker.addCategory(Intent.CATEGORY_OPENABLE);
                picker.setType("application/pdf");
                picker.putExtra(Intent.EXTRA_TITLE,
                        safeName.isEmpty() ? "AJD-Receipt.pdf" : safeName);
                try {
                    startActivityForResult(picker, PDF_SAVE_REQUEST);
                } catch (ActivityNotFoundException error) {
                    pendingPdfBase64 = null;
                    receiptStatus("No Android file picker is available. Use Print Receipt and choose Save as PDF.");
                    Toast.makeText(MainActivity.this,
                            "No app is available to save PDFs.", Toast.LENGTH_LONG).show();
                }
            });
        }

        // Opens the messaging app with the customer and message filled in.
        // The admin reviews the text and sends it there.
        @JavascriptInterface
        public void sendText(String phone, String message) {
            final String number = phone == null ? "" : phone.replaceAll("[^+0-9]", "");
            final String body = message == null ? "" : message;
            if (body.length() > 5_000) return;
            runOnUiThread(() -> {
                if (!isTrustedPage()) return;
                Intent text = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + Uri.encode(number)));
                text.putExtra("sms_body", body);
                try {
                    startActivity(text);
                } catch (ActivityNotFoundException error) {
                    Toast.makeText(MainActivity.this,
                            "No messaging app is available.", Toast.LENGTH_LONG).show();
                }
            });
        }

        // Opens Android's share sheet with the PDF attached.
        @JavascriptInterface
        public void sharePdf(String base64, String requestedName, String message, String phone) {
            if (base64 == null || base64.length() > 6_000_000 || base64.isEmpty()) return;
            final String cleaned = (requestedName == null ? "" : requestedName)
                    .replaceAll("[^A-Za-z0-9_-]", "_").replaceAll("_pdf$", "");
            final String fileName = (cleaned.isEmpty() ? "AJD-Receipt" : cleaned) + ".pdf";
            final String number = phone == null ? "" : phone.replaceAll("[^+0-9]", "");
            runOnUiThread(() -> {
                if (!isTrustedPage()) return;
                try {
                    // Only this folder is shareable. Drop customer PDFs older than a day.
                    File folder = new File(getCacheDir(), "shared");
                    if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("No space for the PDF.");
                    File[] earlier = folder.listFiles();
                    if (earlier != null) for (File old : earlier) {
                        if (System.currentTimeMillis() - old.lastModified() > 86_400_000L) old.delete();
                    }
                    File pdf = new File(folder, fileName);
                    try (OutputStream stream = new FileOutputStream(pdf)) {
                        stream.write(Base64.decode(base64, Base64.DEFAULT));
                    }
                    Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", pdf);
                    Intent send = new Intent(Intent.ACTION_SEND);
                    send.setType("application/pdf");
                    send.putExtra(Intent.EXTRA_STREAM, uri);
                    if (message != null && !message.isEmpty()) {
                        send.putExtra(Intent.EXTRA_TEXT, message);
                        send.putExtra("sms_body", message);
                    }
                    // Some messaging apps use this to address the text.
                    if (!number.isEmpty()) send.putExtra("address", number);
                    send.setClipData(ClipData.newRawUri(fileName, uri));
                    send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    startActivity(Intent.createChooser(send, null));
                } catch (Exception error) {
                    receiptStatus("The receipt PDF could not be shared. Use Download PDF instead.");
                    Toast.makeText(MainActivity.this,
                            "Unable to share the PDF.", Toast.LENGTH_LONG).show();
                }
            });
        }

        @JavascriptInterface
        public void printReceipt() {
            runOnUiThread(() -> {
                if (!isTrustedPage()) return;
                webView.evaluateJavascript(
                        "window.AJDReceipts && window.AJDReceipts.printDocument"
                                + " ? window.AJDReceipts.printDocument(false) : null", result -> {
                    try {
                        Object html = new JSONTokener(result).nextValue();
                        if (html instanceof String) printReceiptHtml((String) html, "AJD-Receipt");
                        else receiptStatus("Reopen the receipt preview before printing.");
                    } catch (Exception error) {
                        receiptStatus("The receipt could not load. Reopen its preview and try again.");
                    }
                });
            });
        }
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == AppUpdater.INSTALL_PERMISSION_REQUEST) {
            updater.onPermissionResult();
            return;
        }
        if (requestCode == PDF_SAVE_REQUEST) {
            final String encoded = pendingPdfBase64;
            pendingPdfBase64 = null;
            if (resultCode == RESULT_OK && data != null && data.getData() != null
                    && encoded != null) {
                try (OutputStream stream = getContentResolver().openOutputStream(data.getData())) {
                    if (stream == null) throw new IOException("Cannot write to that location.");
                    byte[] pdf = Base64.decode(encoded, Base64.DEFAULT);
                    stream.write(pdf);
                    stream.flush();
                    receiptStatus("Receipt PDF saved successfully.");
                    Toast.makeText(this, "AJD PDF saved successfully.", Toast.LENGTH_LONG).show();
                } catch (Exception error) {
                    receiptStatus("The PDF could not be saved. Choose another folder and try again.");
                    Toast.makeText(this,
                            "Unable to save PDF: " + error.getMessage(), Toast.LENGTH_LONG).show();
                }
            } else if (encoded != null) receiptStatus("PDF save canceled. Your receipt is still ready to print or save.");
            return;
        }
        if (requestCode == FILE_CHOOSE_REQUEST && pendingFileChooser != null) {
            Uri[] chosen = null;
            // Several files arrive as clip data, which parseResult does not read.
            ClipData clip = resultCode == RESULT_OK && data != null ? data.getClipData() : null;
            if (clip != null && clip.getItemCount() > 0) {
                java.util.ArrayList<Uri> uris = new java.util.ArrayList<>();
                for (int i = 0; i < clip.getItemCount(); i++) {
                    Uri uri = clip.getItemAt(i).getUri();
                    if (uri != null) uris.add(uri);
                }
                if (!uris.isEmpty()) chosen = uris.toArray(new Uri[0]);
            }
            pendingFileChooser.onReceiveValue(chosen != null ? chosen
                    : WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            pendingFileChooser = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        webView.saveState(outState);
        super.onSaveInstanceState(outState);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
    }

    @Override
    protected void onPause() {
        if (webView != null) webView.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        releaseReceiptPrintView();
        pendingPdfBase64 = null;
        if (pendingFileChooser != null) {
            pendingFileChooser.onReceiveValue(null);
            pendingFileChooser = null;
        }
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
