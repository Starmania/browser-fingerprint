package fp.webviewprobe

import android.annotation.SuppressLint
import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.content.res.Resources
import android.os.Bundle
import android.os.IBinder
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import keiyoushi.runtime.webviewpatch.Entry
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/*
 * Opens one URL in this app's WebView, the way a reader app such as Mihon does:
 *   am start -n fp.webviewprobe/.ProbeActivity -d <url> --es mode fg|bg --ez patch true|false
 * fg  the WebView fills an Activity on screen (Mihon's "open in WebView").
 * bg  the Activity hands the URL to a foreground service and finishes: the WebView is never attached
 *     to a window, only laid out to screen size, as Mihon's headless runWebView and keiyoushi's runner
 *     build it, while no Activity of the app is visible.
 * patch=true first applies keiyoushi/runtime's "requested-with" patch to this process and waits for
 * it to report, as an extension adopting it does. The outcome is logged under the tag fpprobe.
 */
private const val TAG = "fpprobe"

@SuppressLint("SetJavaScriptEnabled")
private fun newWebView(context: Context): WebView = WebView(context).apply {
    settings.javaScriptEnabled = true
    settings.domStorageEnabled = true
    settings.blockNetworkImage = false
    webViewClient = WebViewClient()
    webChromeClient = WebChromeClient()
}

private suspend fun patchIfAsked(context: Context, patch: Boolean) {
    val status = if (patch) Entry.apply("requested-with", context, null) else "off"
    Log.i(TAG, "patch $status")
}

class ProbeActivity : Activity() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var webView: WebView? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val url = intent.dataString ?: return finish()
        val patch = intent.getBooleanExtra("patch", false)
        if (intent.getStringExtra("mode") == "bg") {
            startForegroundService(Intent(this, ProbeService::class.java).setData(intent.data).putExtra("patch", patch))
            finish()
            return
        }
        scope.launch {
            patchIfAsked(this@ProbeActivity, patch)
            val view = newWebView(this@ProbeActivity).also { webView = it }
            setContentView(view)
            Log.i(TAG, "fg load $url")
            view.loadUrl(url)
        }
    }

    override fun onDestroy() {
        scope.cancel()
        webView?.destroy()
        super.onDestroy()
    }
}

class ProbeService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var webView: WebView? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel("probe", "Probe", NotificationManager.IMPORTANCE_LOW))
        val notification = Notification.Builder(this, "probe").setContentTitle("WebView probe")
            .setSmallIcon(android.R.drawable.stat_sys_download).build()
        startForeground(1, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
        val url = intent?.dataString ?: run { stopSelf(); return START_NOT_STICKY }
        val patch = intent.getBooleanExtra("patch", false)
        scope.launch {
            patchIfAsked(applicationContext, patch)
            webView?.destroy()
            val view = newWebView(applicationContext).also { webView = it }
            // keiyoushi/runtime's runWebView: sized to the screen, never attached to a window.
            val metrics = Resources.getSystem().displayMetrics
            view.layoutParams = ViewGroup.LayoutParams(metrics.widthPixels, metrics.heightPixels)
            view.measure(
                View.MeasureSpec.makeMeasureSpec(metrics.widthPixels, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(metrics.heightPixels, View.MeasureSpec.EXACTLY),
            )
            view.layout(0, 0, metrics.widthPixels, metrics.heightPixels)
            Log.i(TAG, "bg load $url")
            view.loadUrl(url)
            delay(180_000)
            stopSelf()
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        scope.cancel()
        webView?.destroy()
        super.onDestroy()
    }
}
