package com.iconforge.app;

import android.app.Activity;
import android.content.*;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.net.*;
import java.util.Scanner;
import org.json.JSONObject;

public class MainActivity extends Activity {
    private WebView web;
    private byte[] pending;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.addJavascriptInterface(this, "Android");
        web.setBackgroundColor(0xFF17153A);
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    @JavascriptInterface public void save(String name, String mime, String b64) {
        runOnUiThread(() -> {
            pending = Base64.decode(b64, Base64.DEFAULT);
            startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType(mime)
                .putExtra(Intent.EXTRA_TITLE, name), 1);
        });
    }

    @JavascriptInterface public void ask(String model, String key, String body) {
        if (!model.matches("[\\w.\\-]+")) model = "gemini-3.8-flash";
        final String url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent";
        new Thread(() -> {
            int code = 0;
            String out = "";
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(60000);
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json");
                c.setRequestProperty("x-goog-api-key", key);
                c.setRequestProperty("Connection", "close");
                try (OutputStream o = c.getOutputStream()) { o.write(body.getBytes("UTF-8")); }
                code = c.getResponseCode();
                InputStream in = code < 400 ? c.getInputStream() : c.getErrorStream();
                out = new Scanner(in, "UTF-8").useDelimiter("\\A").next();
            } catch (Exception e) { code = 0; out = e.getClass().getSimpleName() + ": " + e.getMessage(); }
            String js = "onAI(" + code + "," + JSONObject.quote(out) + ")";
            runOnUiThread(() -> web.evaluateJavascript(js, null));
        }).start();
    }

    @JavascriptInterface public void copy(String text) {
        runOnUiThread(() -> ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE))
            .setPrimaryClip(ClipData.newPlainText("icono", text)));
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        if (res != RESULT_OK || data == null || pending == null) return;
        try (OutputStream out = getContentResolver().openOutputStream(data.getData())) {
            out.write(pending);
            Toast.makeText(this, "Icono guardado", Toast.LENGTH_SHORT).show();
        } catch (Exception e) {
            Toast.makeText(this, "No se pudo guardar. Prueba otra carpeta.", Toast.LENGTH_LONG).show();
        }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("(d=>d?(d.close(),1):0)(document.querySelector('dialog[open]'))", r -> { if (!"1".equals(r)) finish(); });
    }
}
