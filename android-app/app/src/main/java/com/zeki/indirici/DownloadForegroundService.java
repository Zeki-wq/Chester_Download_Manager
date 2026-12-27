package com.zeki.indirici;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

/** Arka planda uzun indirmelerin Android tarafından sonlandırılmasını önleyen ön plan servisi. */
public final class DownloadForegroundService extends Service {

    private static final String CHANNEL_ID = "chester_downloads";
    private static final int NOTIFICATION_ID = 4102;
    private static final String ACTION_START = "com.zeki.indirici.action.START";
    private static final String ACTION_UPDATE = "com.zeki.indirici.action.UPDATE";
    private static final String ACTION_STOP = "com.zeki.indirici.action.STOP";
    private static final String EXTRA_TEXT = "text";
    private static final String EXTRA_PERCENT = "percent";

    public static void start(Context context, String text) {
        Intent intent = new Intent(context, DownloadForegroundService.class);
        intent.setAction(ACTION_START);
        intent.putExtra(EXTRA_TEXT, text);
        try {
            ContextCompat.startForegroundService(context, intent);
        } catch (Exception ignored) {
        }
    }

    public static void update(Context context, int percent, String text) {
        Intent intent = new Intent(context, DownloadForegroundService.class);
        intent.setAction(ACTION_UPDATE);
        intent.putExtra(EXTRA_PERCENT, percent);
        intent.putExtra(EXTRA_TEXT, text);
        try {
            context.startService(intent);
        } catch (Exception ignored) {
        }
    }

    public static void stop(Context context) {
        Intent intent = new Intent(context, DownloadForegroundService.class);
        intent.setAction(ACTION_STOP);
        try {
            context.startService(intent);
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_START;
        if (ACTION_STOP.equals(action)) {
            stopForeground(STOP_FOREGROUND_REMOVE);
            stopSelf();
            return START_NOT_STICKY;
        }
        String text = intent != null ? intent.getStringExtra(EXTRA_TEXT) : null;
        int percent = intent != null ? intent.getIntExtra(EXTRA_PERCENT, -1) : -1;
        Notification notification = buildNotification(
                text != null && !text.isEmpty() ? text : "İndirme devam ediyor…",
                percent);

        if (ACTION_START.equals(action) || !isStarted) {
            isStarted = true;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(
                        NOTIFICATION_ID,
                        notification,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            } else {
                startForeground(NOTIFICATION_ID, notification);
            }
        } else {
            NotificationManager manager =
                    (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager != null) {
                manager.notify(NOTIFICATION_ID, notification);
            }
        }
        return START_NOT_STICKY;
    }

    private boolean isStarted = false;

    private Notification buildNotification(String text, int percent) {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent contentIntent = PendingIntent.getActivity(this, 0, openIntent, piFlags);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_download)
                .setContentTitle("Chester Download Manager")
                .setContentText(text)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setSilent(true)
                .setContentIntent(contentIntent);
        if (percent >= 0 && percent <= 100) {
            builder.setProgress(100, percent, false);
        } else {
            builder.setProgress(100, 0, true);
        }
        return builder.build();
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager =
                    (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager == null) {
                return;
            }
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Chester İndirmeleri",
                    NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("Arka plan medya ve dosya indirme ilerlemesi");
            channel.setShowBadge(false);
            manager.createNotificationChannel(channel);
        }
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
