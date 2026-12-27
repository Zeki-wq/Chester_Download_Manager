package com.zeki.indirici;

import android.content.Context;
import android.net.Uri;
import android.text.TextUtils;
import android.webkit.CookieManager;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** Tarayıcıda giriş yapılan sitelerin çerezlerini yt-dlp biçimine çevirir. */
public final class CookieStore {

    private CookieStore() {
    }

    public static File file(Context context) {
        return new File(context.getFilesDir(), "cookies.txt");
    }

    public static int export(Context context, String url) {
        return exportMultiple(context, url);
    }

    /** Sayfa ve medya CDN alan adlarının çerezlerini tek cookies.txt dosyasına yazar. */
    public static int exportMultiple(Context context, String... urls) {
        if (urls == null || urls.length == 0) {
            return 0;
        }
        File target = file(context);
        java.util.LinkedHashMap<String, String> merged = new java.util.LinkedHashMap<>();
        if (target.isFile()) {
            try {
                byte[] existingBytes = new byte[(int) Math.min(target.length(), 512 * 1024)];
                try (java.io.FileInputStream fis = new java.io.FileInputStream(target)) {
                    int read = fis.read(existingBytes);
                    if (read > 0) {
                        String existingText = new String(existingBytes, 0, read, StandardCharsets.UTF_8);
                        for (String line : existingText.split("\\r?\\n")) {
                            if (line.isEmpty() || line.startsWith("#")) continue;
                            String[] cols = line.split("\\t");
                            if (cols.length >= 7) {
                                merged.put(cols[0] + "|" + cols[5], line);
                            }
                        }
                    }
                }
            } catch (IOException ignored) {
            }
        }
        java.util.Set<String> seenDomains = new java.util.HashSet<>();
        int count = 0;
        for (String url : urls) {
            if (TextUtils.isEmpty(url)) {
                continue;
            }
            Uri uri = Uri.parse(url);
            String host = uri.getHost();
            if (TextUtils.isEmpty(host)) {
                continue;
            }
            String domain = host.startsWith("www.") ? host.substring(4) : host;
            if (!seenDomains.add(domain)) {
                continue;
            }
            String cookie = CookieManager.getInstance().getCookie(url);
            if (TextUtils.isEmpty(cookie)) {
                continue;
            }
            for (String part : cookie.split(";")) {
                String pair = part.trim();
                int eq = pair.indexOf('=');
                if (eq <= 0) {
                    continue;
                }
                String name = pair.substring(0, eq).trim();
                String value = pair.substring(eq + 1).trim();
                if (name.isEmpty()) {
                    continue;
                }
                String domKey = "." + domain;
                String line = domKey + "\tTRUE\t/\tFALSE\t2147483647\t" + name + "\t" + value;
                merged.put(domKey + "|" + name, line);
                count++;
            }
        }
        if (count == 0) {
            return 0;
        }

        StringBuilder builder = new StringBuilder("# Netscape HTTP Cookie File\n");
        for (String line : merged.values()) {
            builder.append(line).append('\n');
        }
        try (FileOutputStream out = new FileOutputStream(target, false)) {
            out.write(builder.toString().getBytes(StandardCharsets.UTF_8));
            out.flush();
        } catch (IOException e) {
            return 0;
        }
        return count;
    }

    public static void clear(Context context) {
        CookieManager manager = CookieManager.getInstance();
        manager.removeAllCookies(null);
        manager.flush();
        File cookies = file(context);
        if (cookies.exists()) {
            //noinspection ResultOfMethodCallIgnored
            cookies.delete();
        }
    }
}
