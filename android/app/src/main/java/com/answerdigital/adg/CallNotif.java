package com.answerdigital.adg;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;

/** Appel entrant : notification plein écran qui sonne comme un vrai appel (écran verrouillé compris). */
final class CallNotif {
    private static final String CH = "adg_call_v1";

    private CallNotif() {}

    static int nid(String callId) { return ("call-" + callId).hashCode(); }

    private static void channel(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm.getNotificationChannel(CH) != null) return;
        NotificationChannel ch = new NotificationChannel(CH, "Appels entrants", NotificationManager.IMPORTANCE_HIGH);
        Uri snd = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        ch.setSound(snd, new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        ch.enableVibration(true);
        ch.setVibrationPattern(new long[]{0, 800, 500, 800, 500, 800, 500});
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
    }

    private static Intent web(Context c, String url, String param, String callId) {
        Intent i = new Intent(c, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        String u = url == null || !url.startsWith("https://") ? MainActivity.HOME : url;
        u += (u.contains("?") ? "&" : "?") + param + "=" + callId;
        i.putExtra("url", u);
        return i;
    }

    static Intent answerIntent(Context c, String url, String callId) { return web(c, url, "answer", callId); }

    static Intent declineIntent(Context c, String url, String callId) { return web(c, url, "decline", callId); }

    static void show(Context c, String caller, String callId, String url) {
        channel(c);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        int fl = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        int n = nid(callId);
        Intent full = new Intent(c, CallActivity.class);
        full.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        full.putExtra("caller", caller).putExtra("callId", callId).putExtra("url", url);
        PendingIntent fullPi = PendingIntent.getActivity(c, n, full, fl);
        PendingIntent ans = PendingIntent.getActivity(c, n + 1, answerIntent(c, url, callId), fl);
        PendingIntent dec = PendingIntent.getActivity(c, n + 2, declineIntent(c, url, callId), fl);
        Notification.Builder b = new Notification.Builder(c, CH)
                .setSmallIcon(R.drawable.ic_notif)
                .setContentTitle(caller == null ? "Appel ADG" : caller)
                .setContentText("Appel entrant ADG")
                .setCategory(Notification.CATEGORY_CALL)
                .setOngoing(true)
                .setAutoCancel(false)
                .setTimeoutAfter(60000)
                .setColor(0xFF16a34a)
                .setContentIntent(fullPi)
                .setFullScreenIntent(fullPi, true)
                .addAction(new Notification.Action.Builder(0, "Répondre", ans).build())
                .addAction(new Notification.Action.Builder(0, "Refuser", dec).build());
        Notification nt = b.build();
        nt.flags |= Notification.FLAG_INSISTENT; /* la sonnerie se répète jusqu'à la réponse */
        nm.notify(n, nt);
    }

    static void cancel(Context c, String callId) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        nm.cancel(nid(callId));
        CallActivity a = CallActivity.cur;
        if (a != null && callId.equals(a.callId)) a.runOnUiThread(a::finish);
    }
}
