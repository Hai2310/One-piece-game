package online.grandbattleground.game;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.util.Locale;

public final class GameActivity extends Activity {
    private static final String HOST = "grandbattleground.online";
    private static final String START = "https://" + HOST + "/play";
    private final boolean vi = Locale.getDefault().getLanguage().equals("vi");
    private FrameLayout root;
    private WebView game;
    private LinearLayout cover;
    private ProgressBar progress;
    private Button retry;
    private TextView status;
    private boolean failed;

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) immersive();
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        immersive();
        root = new FrameLayout(this);
        setContentView(root);
        cover = new LinearLayout(this);
        cover.setOrientation(LinearLayout.VERTICAL);
        cover.setGravity(Gravity.CENTER);
        cover.setBackgroundColor(0xff07111f);
        cover.setClickable(true);
        TextView logo = new TextView(this);
        logo.setText("GRAND BATTLE GROUNDS");
        logo.setTextSize(23);
        logo.setLetterSpacing(.08f);
        logo.setTextColor(0xffffcb52);
        cover.addView(logo);
        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        cover.addView(progress, (int)(260 * getResources().getDisplayMetrics().density), -2);
        status = new TextView(this);
        status.setTextColor(0xffc6eaff);
        cover.addView(status);
        retry = new Button(this);
        retry.setText(vi ? "Thử lại" : "Retry");
        retry.setOnClickListener(v -> launch());
        cover.addView(retry);
        root.addView(cover);
        launch();
    }

    private void error() {
        failed = true;
        cover.setVisibility(View.VISIBLE);
        status.setText(vi ? "Không thể tải game. Hãy kiểm tra mạng và thử lại." : "Unable to load. Check your connection and retry.");
        progress.setVisibility(View.GONE);
        retry.setVisibility(View.VISIBLE);
    }

    private void launch() {
        if (game != null) {
            root.removeView(game);
            game.destroy();
        }
        failed = false;
        status.setText(vi ? "Đang kết nối máy chủ…" : "Connecting to server…");
        progress.setProgress(0);
        progress.setVisibility(View.VISIBLE);
        retry.setVisibility(View.GONE);
        game = new WebView(this);
        root.addView(game, 0);
        game.setBackgroundColor(0xff07111f);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        game.setWebChromeClient(new WebChromeClient() {
            @Override public void onProgressChanged(WebView v, int value) {
                if (game == v) progress.setProgress(value);
            }
        });
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (!r.isForMainFrame()) return false;
                Uri uri = r.getUrl();
                if (!"https".equals(uri.getScheme())) return true;
                if (HOST.equalsIgnoreCase(uri.getHost()) && (uri.getPort() == -1 || uri.getPort() == 443)) return false;
                if (r.hasGesture()) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                    catch (ActivityNotFoundException ignored) {}
                }
                return true;
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (game == v && r.isForMainFrame()) error();
            }
            @Override public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse response) {
                if (game == v && r.isForMainFrame()) error();
            }
            @Override public void onPageFinished(WebView v, String url) {
                if (game == v && !failed) cover.setVisibility(View.GONE);
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail) {
                if (game == v) {
                    root.removeView(v);
                    v.destroy();
                    game = null;
                    error();
                }
                return true;
            }
        });
        game.loadUrl(START);
    }

    @Override public void onBackPressed() {
        new AlertDialog.Builder(this).setMessage(vi ? "Thoát Grand Battle Grounds?" : "Exit Grand Battle Grounds?")
            .setNegativeButton(vi ? "Ở lại" : "Stay", null)
            .setPositiveButton(vi ? "Thoát" : "Exit", (d, which) -> finish()).show();
    }
    @Override protected void onPause() { if (game != null) game.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (game != null) game.onResume(); }
    @Override protected void onDestroy() {
        if (game != null) { root.removeView(game); game.destroy(); game = null; }
        super.onDestroy();
    }
}
