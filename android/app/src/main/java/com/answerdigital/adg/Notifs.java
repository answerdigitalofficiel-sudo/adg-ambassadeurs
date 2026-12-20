package com.answerdigital.adg;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;

/** Canaux de notification : un canal par sonnerie choisie (Android ne permet pas de changer le son d'un canal existant). */
final class Notifs {
    static final String CHAT = "chat";
    static final String NOTIF = "notif";

    private Notifs() {}

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("adg", Context.MODE_PRIVATE); }

    static String cat(String c) { return CHAT.equals(c) ? CHAT : NOTIF; }

    /** "" = sonnerie par défaut, "silent" = silence, sinon l'adresse de la sonnerie choisie. */
    static String getUri(Context c, String cat) { return prefs(c).getString("uri_" + cat, ""); }

    static void setUri(Context c, String cat, String uri) { prefs(c).edit().putString("uri_" + cat, uri == null ? "silent" : uri).apply(); }

    static String ringtoneName(Context c, String cat) {
        String u = getUri(c, cat);
        if (u.isEmpty()) return "Par défaut";
        if ("silent".equals(u)) return "Silence";
        try {
            Ringtone r = RingtoneManager.getRingtone(c, Uri.parse(u));
            return r != null ? r.getTitle(c) : "Personnalisée";
        } catch (Exception e) { return "Personnalisée"; }
    }

    static String channelId(Context c, String cat) {
        cat = cat(cat);
        String uri = getUri(c, cat);
        String id = "adg_" + cat + "_" + Integer.toHexString(uri.hashCode());
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm.getNotificationChannel(id) == null) {
            for (NotificationChannel old : nm.getNotificationChannels()) {
                if (old.getId().startsWith("adg_" + cat + "_")) nm.deleteNotificationChannel(old.getId());
            }
            NotificationChannel ch = new NotificationChannel(id, CHAT.equals(cat) ? "Messages" : "Notifications", NotificationManager.IMPORTANCE_HIGH);
            Uri sound = uri.isEmpty() ? RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION) : "silent".equals(uri) ? null : Uri.parse(uri);
            AudioAttributes aa = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
            ch.setSound(sound, aa);
            ch.enableVibration(true);
            ch.setLockscreenVisibility(android.app.Notification.VISIBILITY_PRIVATE);
            nm.createNotificationChannel(ch);
        }
        return id;
    }

    static void show(Context c, String title, String body, String tag, String cat, String url) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        Intent i = new Intent(c, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        if (url != null) i.putExtra("url", url);
        PendingIntent pi = PendingIntent.getActivity(c, (tag == null ? "adg" : tag).hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        android.app.Notification n = new android.app.Notification.Builder(c, channelId(c, cat))
                .setSmallIcon(R.drawable.ic_notif)
                .setContentTitle(title == null ? "ADG" : title)
                .setContentText(body == null ? "" : body)
                .setStyle(new android.app.Notification.BigTextStyle().bigText(body == null ? "" : body))
                .setContentIntent(pi)
                .setAutoCancel(true)
                .setColor(0xFF0b1f3c)
                .build();
        nm.notify((tag == null ? "adg" : tag).hashCode(), n);
    }
}
