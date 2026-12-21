package com.answerdigital.adg;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

/** Reçoit les notifications même application fermée et écran éteint, puis les affiche avec la sonnerie choisie. */
public class AdgMessagingService extends FirebaseMessagingService {
    @Override
    public void onMessageReceived(RemoteMessage m) {
        Map<String, String> d = m.getData();
        if (d == null || d.isEmpty()) return;
        String tag = d.get("tag");
        if (tag != null && tag.startsWith("b-callend-")) { CallNotif.cancel(this, tag.substring("b-callend-".length())); return; }
        if (tag != null && tag.startsWith("b-call-")) {
            if (MainActivity.foreground) return; /* l'application ouverte affiche déjà l'écran d'appel */
            CallNotif.show(this, d.get("title"), tag.substring("b-call-".length()), d.get("url"));
            return;
        }
        Notifs.show(this, d.get("title"), d.get("body"), tag, Notifs.cat(d.get("cat")), d.get("url"));
    }

    @Override
    public void onNewToken(String token) {
        Notifs.prefs(this).edit().putString("fcm_token", token).putBoolean("token_dirty", true).apply();
    }
}
