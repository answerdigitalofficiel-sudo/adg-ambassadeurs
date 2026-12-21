package com.answerdigital.adg;

import android.app.Activity;
import android.app.KeyguardManager;
import android.app.NotificationManager;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Écran d'appel entrant plein écran, affiché même téléphone verrouillé. La sonnerie est jouée par la notification. */
public class CallActivity extends Activity {
    static CallActivity cur;
    String callId, url, caller;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        cur = this;
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
        else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        callId = getIntent().getStringExtra("callId");
        url = getIntent().getStringExtra("url");
        caller = getIntent().getStringExtra("caller");

        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        root.setBackgroundColor(0xFF0b1f3c);
        root.setPadding(48, 160, 48, 120);

        TextView sub = text("Appel entrant ADG", 16, 0xFFa3e635);
        TextView name = text(caller == null ? "ADG" : caller, 30, Color.WHITE);
        name.setPadding(0, 32, 0, 0);
        TextView ico = text("📞", 64, Color.WHITE);
        ico.setPadding(0, 80, 0, 0);
        root.addView(sub); root.addView(name); root.addView(ico);

        View spacer = new View(this);
        root.addView(spacer, new LinearLayout.LayoutParams(1, 0, 1f));

        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER);
        row.addView(btn("Refuser", 0xFFdc2626, false));
        row.addView(btn("Répondre", 0xFF16a34a, true));
        root.addView(row);
        setContentView(root);
    }

    private TextView text(String t, int sp, int color) {
        TextView v = new TextView(this);
        v.setText(t); v.setTextSize(sp); v.setTextColor(color); v.setGravity(Gravity.CENTER);
        return v;
    }

    private TextView btn(String label, int color, final boolean answer) {
        TextView v = text(label, 18, Color.WHITE);
        v.setTypeface(null, android.graphics.Typeface.BOLD);
        GradientDrawable g = new GradientDrawable();
        g.setColor(color); g.setCornerRadius(120);
        v.setBackground(g);
        v.setPadding(56, 44, 56, 44);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        lp.setMargins(20, 0, 20, 0);
        v.setLayoutParams(lp);
        v.setOnClickListener(x -> act(answer));
        return v;
    }

    private void act(boolean answer) {
        ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).cancel(CallNotif.nid(callId));
        if (answer) {
            KeyguardManager km = (KeyguardManager) getSystemService(KEYGUARD_SERVICE);
            if (Build.VERSION.SDK_INT >= 26 && km != null && km.isKeyguardLocked()) km.requestDismissKeyguard(this, null);
            startActivity(CallNotif.answerIntent(this, url, callId));
        } else {
            startActivity(CallNotif.declineIntent(this, url, callId));
        }
        finish();
    }

    @Override
    public void onBackPressed() { act(false); }

    @Override
    protected void onDestroy() {
        if (cur == this) cur = null;
        super.onDestroy();
    }
}
