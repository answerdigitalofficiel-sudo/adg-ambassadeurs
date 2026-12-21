package com.answerdigital.adg;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.Settings;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.core.content.FileProvider;

import com.google.firebase.messaging.FirebaseMessaging;

import java.io.File;
import java.util.ArrayList;
import java.util.List;

/** Coque native : affiche le site ADG, relaie les permissions et gère les sonnerie des notifications. */
public class MainActivity extends Activity {
    static final String HOME = "https://adg-ambassadeurs.vercel.app/";
    static final int REQ_PERMS = 7, REQ_FILE = 8, REQ_RING_CHAT = 101, REQ_RING_NOTIF = 102;

    static boolean foreground = false;
    private WebView web;
    private ValueCallback<Uri[]> fileCb;
    private Uri cameraUri;
    private PermissionRequest pendingWebPerm;
    private GeolocationPermissions.Callback pendingGeo;
    private String pendingGeoOrigin;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setGeolocationEnabled(true);
        s.setAllowFileAccess(false);
        s.setUserAgentString(s.getUserAgentString() + " ADGApp/1");
        web.addJavascriptInterface(new Bridge(), "AdgNative");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                String host = u.getHost() == null ? "" : u.getHost();
                if ("https".equals(u.getScheme()) && (host.endsWith("vercel.app") || host.endsWith("supabase.co"))) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { /* ignoré */ }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest r) {
                List<String> need = new ArrayList<>();
                for (String res : r.getResources()) {
                    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res) && !has(Manifest.permission.CAMERA)) need.add(Manifest.permission.CAMERA);
                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res) && !has(Manifest.permission.RECORD_AUDIO)) need.add(Manifest.permission.RECORD_AUDIO);
                }
                if (need.isEmpty()) { r.grant(r.getResources()); return; }
                pendingWebPerm = r;
                requestPermissions(need.toArray(new String[0]), REQ_PERMS);
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                if (has(Manifest.permission.ACCESS_FINE_LOCATION)) { cb.invoke(origin, true, false); return; }
                pendingGeo = cb; pendingGeoOrigin = origin;
                requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_PERMS + 1);
            }

            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                Intent pick = p.createIntent();
                Intent chooser = Intent.createChooser(pick, "Choisir un fichier");
                String[] types = p.getAcceptTypes();
                boolean images = types == null || types.length == 0 || (types.length > 0 && types[0] != null && (types[0].startsWith("image") || types[0].isEmpty()));
                if (images && has(Manifest.permission.CAMERA)) {
                    try {
                        File f = File.createTempFile("photo", ".jpg", getCacheDir());
                        cameraUri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
                        Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
                        chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{cam});
                    } catch (Exception e) { cameraUri = null; }
                } else if (images) {
                    requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_PERMS + 2);
                }
                try { startActivityForResult(chooser, REQ_FILE); }
                catch (Exception e) { fileCb = null; cb.onReceiveValue(null); return false; }
                return true;
            }
        });
        if (Build.VERSION.SDK_INT >= 33 && !has(Manifest.permission.POST_NOTIFICATIONS)) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_PERMS + 3);
        }
        web.loadUrl(targetUrl(getIntent()));
    }

    private String targetUrl(Intent i) {
        String u = i == null ? null : i.getStringExtra("url");
        if (u != null && u.startsWith("https://")) return u;
        return isBureau(i) ? HOME + "bureau/" : HOME;
    }

    /** Deuxième icône « ADG Direction » : ouvre l'espace Bureau (direction, départements). */
    private boolean isBureau(Intent i) {
        return i != null && i.getComponent() != null && i.getComponent().getClassName().endsWith("BureauAlias");
    }

    private boolean has(String p) { return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED; }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        String u = i.getStringExtra("url");
        if (u != null && u.startsWith("https://")) web.loadUrl(u);
        else if (isBureau(i)) web.loadUrl(HOME + "bureau/");
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        boolean ok = res.length > 0;
        for (int r : res) if (r != PackageManager.PERMISSION_GRANTED) ok = false;
        if (code == REQ_PERMS && pendingWebPerm != null) {
            if (ok) pendingWebPerm.grant(pendingWebPerm.getResources()); else pendingWebPerm.deny();
            pendingWebPerm = null;
        } else if (code == REQ_PERMS + 1 && pendingGeo != null) {
            pendingGeo.invoke(pendingGeoOrigin, ok, false);
            pendingGeo = null;
        }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == REQ_FILE && fileCb != null) {
            Uri[] out = null;
            if (result == RESULT_OK) {
                if (data != null && data.getData() != null) out = new Uri[]{data.getData()};
                else if (data != null && data.getClipData() != null) {
                    out = new Uri[data.getClipData().getItemCount()];
                    for (int k = 0; k < out.length; k++) out[k] = data.getClipData().getItemAt(k).getUri();
                } else if (cameraUri != null) out = new Uri[]{cameraUri};
            }
            fileCb.onReceiveValue(out);
            fileCb = null; cameraUri = null;
        } else if ((code == REQ_RING_CHAT || code == REQ_RING_NOTIF) && result == RESULT_OK && data != null) {
            String cat = code == REQ_RING_CHAT ? Notifs.CHAT : Notifs.NOTIF;
            Uri u = data.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI);
            Notifs.setUri(this, cat, u == null ? null : u.toString());
            Notifs.channelId(this, cat);
            js("window.adgOnRingtone&&window.adgOnRingtone('" + cat + "')");
        }
    }

    @Override protected void onResume() { super.onResume(); foreground = true; }

    @Override protected void onPause() { foreground = false; super.onPause(); }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }

    private void js(final String code) { runOnUiThread(() -> web.evaluateJavascript(code, null)); }

    /** Fonctions natives accessibles depuis le site (window.AdgNative). */
    private class Bridge {
        @JavascriptInterface public boolean isNative() { return true; }

        @JavascriptInterface public void toBack() { runOnUiThread(() -> moveTaskToBack(true)); }

        @JavascriptInterface public String ringtoneName(String cat) { return Notifs.ringtoneName(MainActivity.this, Notifs.cat(cat)); }

        @JavascriptInterface
        public void pickRingtone(String cat) {
            final String c = Notifs.cat(cat);
            runOnUiThread(() -> {
                Intent i = new Intent(RingtoneManager.ACTION_RINGTONE_PICKER);
                i.putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_NOTIFICATION | RingtoneManager.TYPE_RINGTONE | RingtoneManager.TYPE_ALARM);
                i.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true);
                i.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, true);
                i.putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, Notifs.CHAT.equals(c) ? "Sonnerie des messages" : "Sonnerie des notifications");
                String cur = Notifs.getUri(MainActivity.this, c);
                if (!cur.isEmpty() && !"silent".equals(cur)) i.putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, Uri.parse(cur));
                startActivityForResult(i, Notifs.CHAT.equals(c) ? REQ_RING_CHAT : REQ_RING_NOTIF);
            });
        }

        @JavascriptInterface
        public void test(String cat) {
            Notifs.show(MainActivity.this, "ADG", "Notification de test : la sonnerie choisie est jouée ✅", "adg-test", Notifs.cat(cat), null);
        }

        @JavascriptInterface
        public void requestToken() {
            try {
                FirebaseMessaging.getInstance().getToken().addOnCompleteListener(t -> {
                    if (t.isSuccessful() && t.getResult() != null) {
                        js("window.adgOnToken&&window.adgOnToken('" + t.getResult().replace("'", "") + "','')");
                    } else {
                        js("window.adgOnToken&&window.adgOnToken('','" + err(t.getException()) + "')");
                    }
                });
            } catch (Throwable e) {
                js("window.adgOnToken&&window.adgOnToken('','" + err(e) + "')");
            }
        }

        private String err(Throwable e) {
            String m = e == null ? "echec" : String.valueOf(e.getMessage());
            return m.replace("'", " ").replace("\\", " ").replace("\n", " ").replace("\r", " ");
        }

        @JavascriptInterface
        public void openSystemSettings() {
            runOnUiThread(() -> {
                Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                startActivity(i);
            });
        }
    }
}
