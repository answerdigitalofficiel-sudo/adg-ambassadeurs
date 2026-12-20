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
        Notifs.show(this, d.get("title"), d.get("body"), d.get("tag"), Notifs.cat(d.get("cat")), d.get("url"));
    }

    @Override
    public void onNewToken(String token) {
        Notifs.prefs(this).edit().putString("fcm_token", token).putBoolean("token_dirty", true).apply();
    }
}
