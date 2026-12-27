package com.littlecodesauce.guitartab;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

/**
 * 吉他指弹可视化 —— 离线 WebView 壳。
 * 页面在 assets/index.html（与 web/index.html 同一份文件），不申请 INTERNET 权限，全离线。
 *
 * v1.3 两个修复：
 *  1) 真·全屏 + 不压内容：沉浸式隐藏系统栏，刘海/安全区 insets 变成容器内边距（WebView 坐进被内缩的容器里，
 *     页面视口 = 真正可见区域，所以页面算出来的 #app 尺寸刚好铺满，不再有黑边）；
 *  2) 导入能点：实现 WebChromeClient.onShowFileChooser + onActivityResult（WebView 默认不处理 <input type=file>，
 *     不实现的话点「图片谱 / 谱面文件」完全没反应）。
 */
public class MainActivity extends Activity {

    private static final String HOME = "file:///android_asset/index.html";
    private static final int BG = 0xFF05080D;
    private static final int REQ_FILE = 1001;

    private WebView web;
    private FrameLayout root;
    private ValueCallback<Uri[]> fileCallback;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);

        Window win = getWindow();
        win.setStatusBarColor(BG);
        win.setNavigationBarColor(BG);

        // 沉浸式全屏：隐藏状态栏 + 导航栏，从屏幕边缘滑动可临时唤出
        View decor = win.getDecorView();
        decor.setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);

        root = new FrameLayout(this);
        root.setBackgroundColor(BG);
        root.setFitsSystemWindows(false);

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        // 让页面能认出自己在 APK 里（音频扒谱要联网，离线版会把它标灰）
        s.setUserAgentString(s.getUserAgentString() + " GuitarTabMotion/1.5");
        if (Build.VERSION.SDK_INT >= 21) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        }

        web.setBackgroundColor(BG);
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try {
                    Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    i.setType("*/*");
                    if (params != null && params.getAcceptTypes() != null && params.getAcceptTypes().length > 0
                            && params.getAcceptTypes()[0] != null && params.getAcceptTypes()[0].length() > 0) {
                        String[] acc = params.getAcceptTypes();
                        StringBuilder sb = new StringBuilder();
                        for (String a : acc) {
                            if (a == null || a.length() == 0) continue;
                            String t = a.trim();
                            if (t.startsWith(".")) {
                                if (t.equals(".json")) t = "application/json";
                                else if (t.equals(".mid") || t.equals(".midi")) t = "audio/midi";
                                else if (t.equals(".xml") || t.equals(".musicxml") || t.equals(".tab")) t = "text/xml";
                                else t = "text/plain";
                            }
                            if (sb.length() > 0) sb.append(",");
                            sb.append(t);
                        }
                        if (sb.length() > 0) i.putExtra(Intent.EXTRA_MIME_TYPES, sb.toString().split(","));
                    }
                    startActivityForResult(Intent.createChooser(i, "选择文件"), REQ_FILE);
                    return true;
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
            }
        });
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setKeepScreenOn(true);

        root.addView(web, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));

        // 刘海 / 安全区 / 系统栏 insets → 容器内边距（WebView 实际布局尺寸因此变小，页面视口 = 可见区域）
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                int l = insets.getSystemWindowInsetLeft();
                int t = insets.getSystemWindowInsetTop();
                int r = insets.getSystemWindowInsetRight();
                int b = insets.getSystemWindowInsetBottom();
                try { // API 28+ 的刘海安全区（反射，免加编译依赖）
                    Object cut = insets.getClass().getMethod("getDisplayCutout").invoke(insets);
                    if (cut != null) {
                        l = Math.max(l, (Integer) cut.getClass().getMethod("getSafeInsetLeft").invoke(cut));
                        t = Math.max(t, (Integer) cut.getClass().getMethod("getSafeInsetTop").invoke(cut));
                        r = Math.max(r, (Integer) cut.getClass().getMethod("getSafeInsetRight").invoke(cut));
                        b = Math.max(b, (Integer) cut.getClass().getMethod("getSafeInsetBottom").invoke(cut));
                    }
                } catch (Throwable ignored) { }
                v.setPadding(l, t, r, b);
                return insets;
            }
        });

        setContentView(root);
        if (saved == null) {
            web.loadUrl(HOME);
        } else {
            web.restoreState(saved);
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_FILE) {
            Uri[] out = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getData() != null) {
                    out = new Uri[]{ data.getData() };
                } else if (data.getClipData() != null) {
                    int n = data.getClipData().getItemCount();
                    out = new Uri[n];
                    for (int i = 0; i < n; i++) out[i] = data.getClipData().getItemAt(i).getUri();
                }
            }
            if (fileCallback != null) {
                fileCallback.onReceiveValue(out);
                fileCallback = null;
            }
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) {
            web.goBack();
        } else {
            finish();
        }
    }
}
