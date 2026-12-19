package fp.webviewprobe

import android.annotation.SuppressLint
import android.os.Build
import android.util.Log
import android.webkit.CookieManager
import android.webkit.WebSettings
import android.webkit.WebView
import androidx.webkit.UserAgentMetadata
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewFeature
import org.chromium.support_lib_boundary.WebSettingsBoundaryInterface
import org.chromium.support_lib_boundary.WebViewProviderFactoryBoundaryInterface
import org.chromium.support_lib_boundary.WebkitToCompatConverterBoundaryInterface
import java.lang.reflect.InvocationHandler
import java.lang.reflect.Proxy

/*
 * How reader apps disguise their WebView, to measure it: spoof=<name> with ua=<user agent>.
 *   mihon       Mihon's setDefaultSettings() and setUserAgent() (mihonapp/mihon core/common WebViewUtil.kt)
 *   kei         keiyoushi's WebViewScope.userAgent setter: WebViewGlueBridge.setClientHintsFromUserAgent and
 *               clientHintsFor (keiyoushi/extensions-source core)
 *   mihon-fixed, kei-fixed   the same with the fixes proposed upstream
 * The projects' code is copied as it is, so the probe measures what they ship.
 */
object Spoof {
    fun apply(view: WebView, name: String, userAgent: String) {
        when (name) {
            "mihon" -> {
                view.mihonSetDefaultSettings()
                view.mihonSetUserAgent(userAgent, fixed = false)
            }
            "mihon-fixed" -> {
                view.mihonSetDefaultSettings(fixed = true)
                view.mihonSetUserAgent(userAgent, fixed = true)
            }
            "kei" -> {
                view.settings.userAgentString = userAgent
                KeiGlue.setClientHintsFromUserAgent(view.settings, userAgent, fixed = false)
            }
            "kei-fixed" -> {
                view.settings.userAgentString = userAgent
                KeiGlue.setClientHintsFromUserAgent(view.settings, userAgent, fixed = true)
            }
            else -> error("unknown spoof $name")
        }
        Log.i("fpprobe", "spoof $name: thirdPartyCookies=${CookieManager.getInstance().acceptThirdPartyCookies(view)}")
        if (WebViewFeature.isFeatureSupported(WebViewFeature.USER_AGENT_METADATA)) {
            val m = WebSettingsCompat.getUserAgentMetadata(view.settings)
            Log.i(
                "fpprobe",
                "spoof $name: brands=${m.brandVersionList.map { "${it.brand}/${it.majorVersion}/${it.fullVersion}" }} " +
                    "full=${m.fullVersion} platform=${m.platform} ${m.platformVersion} arch=${m.architecture} " +
                    "model=${m.model} mobile=${m.isMobile} bitness=${m.bitness} wow64=${m.isWow64} " +
                    "formFactors=${runCatching { m.formFactors }.getOrNull()}",
            )
        }
    }
}

// ---- Mihon, core/common/src/main/kotlin/eu/kanade/tachiyomi/util/system/WebViewUtil.kt at d967fe5

@SuppressLint("SetJavaScriptEnabled")
private fun WebView.mihonSetDefaultSettings(fixed: Boolean = false) {
    with(settings) {
        javaScriptEnabled = true
        domStorageEnabled = true
        useWideViewPort = true
        loadWithOverviewMode = true
        cacheMode = WebSettings.LOAD_DEFAULT

        // Handle popups properly
        setSupportMultipleWindows(true)

        // Allow zooming
        setSupportZoom(true)
        builtInZoomControls = true
        displayZoomControls = false
    }

    if (fixed) {
        CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)
    } else {
        CookieManager.getInstance().acceptThirdPartyCookies(this)
    }
}

private fun WebView.mihonSetUserAgent(userAgent: String, fixed: Boolean) {
    settings.userAgentString = userAgent

    if (!WebViewFeature.isFeatureSupported(WebViewFeature.USER_AGENT_METADATA)) return

    val versionMatch = CHROME_VERSION_REGEX.find(userAgent) ?: return
    val majorVersion = versionMatch.groupValues[1]
    val fullVersion = majorVersion + versionMatch.groupValues[2].ifEmpty { ".0.0.0" }

    try {
        val metadata = WebSettingsCompat.getUserAgentMetadata(settings)
        if (fixed) {
            // Chrome reduces its user agent to "<major>.0.0.0" but its hints keep the exact version
            val hintFullVersion = metadata.fullVersion?.takeIf { it.substringBefore('.') == majorVersion } ?: fullVersion
            val brandVersionList = chromeBrandVersions(majorVersion.toInt(), hintFullVersion).map { (brand, major, full) ->
                UserAgentMetadata.BrandVersion.Builder()
                    .setBrand(brand)
                    .setMajorVersion(major)
                    .setFullVersion(full)
                    .build()
            }
            WebSettingsCompat.setUserAgentMetadata(
                settings,
                UserAgentMetadata.Builder(metadata)
                    .setBrandVersionList(brandVersionList)
                    .setFullVersion(hintFullVersion)
                    .build(),
            )
            return
        }
        val brandVersionList = metadata.brandVersionList.map { brandVersion ->
            val brand = when (brandVersion.brand) {
                WEBVIEW_BRAND -> CHROME_BRAND
                CHROMIUM_BRAND -> CHROMIUM_BRAND
                else -> return@map brandVersion
            }

            UserAgentMetadata.BrandVersion.Builder()
                .setBrand(brand)
                .setMajorVersion(majorVersion)
                .setFullVersion(fullVersion)
                .build()
        }

        WebSettingsCompat.setUserAgentMetadata(
            settings,
            UserAgentMetadata.Builder(metadata)
                .setBrandVersionList(brandVersionList)
                .setFullVersion(fullVersion)
                .build(),
        )
    } catch (e: Exception) {
        Log.e("fpprobe", "Failed to set user agent metadata", e)
    }
}

private const val WEBVIEW_BRAND = "Android WebView"
private const val CHROMIUM_BRAND = "Chromium"
private const val CHROME_BRAND = "Google Chrome"
private val CHROME_VERSION_REGEX = """Chrome/(\d+)(\.[\d.]+)?""".toRegex()

// ---- The proposed fix: Chrome's own brand list for a major version

private val GREASEY_CHARS = listOf(" ", "(", ":", "-", ".", "/", ")", ";", "=", "?", "_")
private val GREASED_VERSIONS = listOf("8", "99", "24")
private val BRAND_ORDERS = listOf(
    intArrayOf(0, 1, 2), intArrayOf(0, 2, 1), intArrayOf(1, 0, 2),
    intArrayOf(1, 2, 0), intArrayOf(2, 0, 1), intArrayOf(2, 1, 0),
)

/**
 * The brands Chrome [major] sends, as (brand, major version, full version), in its order. Chromium derives the
 * GREASE brand, its version and the order from the major version (GenerateBrandVersionList in
 * components/embedder_support/user_agent_utils.cc), so they must follow the claimed version, not WebView's.
 */
internal fun chromeBrandVersions(major: Int, fullVersion: String): List<Triple<String, String, String>> {
    val greaseVersion = GREASED_VERSIONS[major % GREASED_VERSIONS.size]
    val grease = Triple(
        "Not${GREASEY_CHARS[major % GREASEY_CHARS.size]}A${GREASEY_CHARS[(major + 1) % GREASEY_CHARS.size]}Brand",
        greaseVersion,
        "$greaseVersion.0.0.0",
    )
    val order = BRAND_ORDERS[major % BRAND_ORDERS.size]
    val brands = arrayOfNulls<Triple<String, String, String>>(3)
    brands[order[0]] = grease
    brands[order[1]] = Triple("Chromium", "$major", fullVersion)
    brands[order[2]] = Triple("Google Chrome", "$major", fullVersion)
    return brands.map { it!! }
}

// ---- keiyoushi, core/src/main/kotlin/keiyoushi/webview/internal/WebViewGlueBridge.kt at cf65ae94 (the parts the
// userAgent setter uses)

private object KeiGlue {
    private val factory: WebViewProviderFactoryBoundaryInterface by lazy {
        val webViewClassLoader = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WebView.getWebViewClassLoader()
        } else {
            @SuppressLint("DiscouragedPrivateApi")
            WebView::class.java.getDeclaredMethod("getFactory")
                .apply { isAccessible = true }
                .invoke(null).javaClass.getClassLoader()!!
        }

        val supportLibReflectionUtil = Class.forName(
            "org.chromium.support_lib_glue.SupportLibReflectionUtil",
            false,
            webViewClassLoader,
        )

        (supportLibReflectionUtil.getDeclaredMethod("createWebViewProviderFactory").invoke(null) as InvocationHandler)
            .asBoundary()
    }

    private val supportedFeatures: Set<String> by lazy {
        try {
            factory.supportedFeatures.toHashSet()
        } catch (e: Throwable) {
            Log.e("WebViewGlueBridge", "WebView support library unavailable", e)
            emptySet()
        }
    }

    private inline fun <reified T> InvocationHandler.asBoundary(): T = Proxy.newProxyInstance(
        KeiGlue::class.java.classLoader,
        arrayOf(T::class.java),
        this,
    ) as T

    private fun getBoundarySettings(settings: WebSettings): WebSettingsBoundaryInterface? = try {
        factory.webkitToCompatConverter.asBoundary<WebkitToCompatConverterBoundaryInterface>()
            .convertSettings(settings)
            .asBoundary()
    } catch (e: Throwable) {
        Log.e("WebViewGlueBridge", "getBoundarySettings", e)
        null
    }

    private fun isFeatureSupported(featureName: String): Boolean = featureName in supportedFeatures

    fun setClientHintsFromUserAgent(
        settings: WebSettings,
        userAgent: String,
        fixed: Boolean,
    ) {
        if (!isFeatureSupported("USER_AGENT_METADATA")) {
            Log.i("WebViewGlueBridge", "USER_AGENT_METADATA not supported")
            return
        }

        try {
            val boundarySettings = getBoundarySettings(settings) ?: return
            val hints = if (fixed) {
                clientHintsForFixed(userAgent, boundarySettings.userAgentMetadataMap)
            } else {
                clientHintsFor(userAgent, boundarySettings.userAgentMetadataMap)
            }
            if (hints == null) {
                Log.i("WebViewGlueBridge", "Not a valid Chrome UserAgent for client hints")
                return
            }
            boundarySettings.setUserAgentMetadataFromMap(hints)
        } catch (e: Throwable) {
            Log.e("WebViewGlueBridge", "setUserClientHints", e)
        }
    }
}

/** The client hints a Chrome with [userAgent] sends, from the engine's [current] ones; null when it isn't Chrome's. */
internal fun clientHintsFor(userAgent: String, current: Map<String, Any>): MutableMap<String, Any>? {
    val versionMatch = KEI_CHROME_VERSION_REGEX.find(userAgent) ?: return null

    val majorVersion = versionMatch.groupValues[1]
    val fullVersion = majorVersion + versionMatch.groupValues[2].ifEmpty { ".0.0.0" }
    val isMobile = userAgent.contains("Mobile") ||
        userAgent.contains("Android") ||
        userAgent.contains("iPhone") ||
        userAgent.contains("iPad")
    var platform = "Android"
    var platformVersion = ""
    var architecture = "arm"

    when {
        userAgent.contains("Android") -> {
            val androidVersion = ANDROID_VERSION_REGEX.find(userAgent)?.groupValues?.get(1) ?: ""
            platform = "Android"
            platformVersion = androidVersion
        }
        userAgent.contains("iPhone") || userAgent.contains("iPad") -> {
            platform = "iOS"
        }
        userAgent.contains("Windows") -> {
            platform = "Windows"
            platformVersion = "19.0.0"
            architecture = "x86"
        }
        userAgent.contains("Macintosh") || userAgent.contains("Mac OS X") -> {
            val macVersion = MAC_OS_X_REGEX.find(userAgent)?.groupValues?.get(1)?.replace("_", ".")
            platform = "macOS"
            platformVersion = macVersion ?: ""
        }
        userAgent.contains("Linux") -> {
            val arch = LINUX_ARCH_REGEX.find(userAgent)?.groupValues?.get(1)
            platform = "Linux"
            architecture = if (arch == "aarch64") "arm" else "x86"
        }
    }

    val updated = HashMap(current)

    // Real Chrome reduces its UA string to "Chrome/<major>.0.0.0" and "Android 10; K", but
    // its client hints still report the exact versions. Keep the engine's own values when
    // the claimed major version is the engine's, instead of the placeholders from the UA.
    val hintFullVersion = (current["FULL_VERSION"] as? String)
        ?.takeIf { it.substringBefore('.') == majorVersion }
        ?: fullVersion
    if (userAgent.contains("Android 10; K)")) {
        (current["PLATFORM_VERSION"] as? String)?.let { platformVersion = it }
    }

    val brandList = current["BRAND_VERSION_LIST"]
    if (brandList is Array<*> && brandList.isArrayOf<Array<String>>()) {
        @Suppress("UNCHECKED_CAST")
        val brands = brandList as Array<Array<String>>

        val updatedBrands = brands.map { original ->
            original.copyOf().also { brand ->
                if (brand.size < 3) return@also

                when (brand[0]) {
                    "Android WebView" -> brand[0] = "Google Chrome"
                    "Chromium" -> Unit
                    else -> return@also
                }

                brand[1] = majorVersion
                brand[2] = hintFullVersion
            }
        }.toTypedArray()

        updated["BRAND_VERSION_LIST"] = updatedBrands
    }

    updated["FULL_VERSION"] = hintFullVersion
    updated["PLATFORM"] = platform
    updated["PLATFORM_VERSION"] = platformVersion
    updated["ARCHITECTURE"] = architecture
    updated["MOBILE"] = isMobile
    return updated
}

/** [clientHintsFor] with the proposed fixes. */
internal fun clientHintsForFixed(userAgent: String, current: Map<String, Any>): MutableMap<String, Any>? {
    val updated = clientHintsFor(userAgent, current) ?: return null
    val majorVersion = KEI_CHROME_VERSION_REGEX.find(userAgent)!!.groupValues[1]
    val hintFullVersion = updated["FULL_VERSION"] as String
    updated["BRAND_VERSION_LIST"] = chromeBrandVersions(majorVersion.toInt(), hintFullVersion)
        .map { (brand, major, full) -> arrayOf(brand, major, full) }.toTypedArray()
    when (updated["PLATFORM"]) {
        // Chrome on Android leaves the architecture and bitness empty
        "Android" -> updated["ARCHITECTURE"] = ""
        "iOS" -> Unit
        else -> {
            updated["MODEL"] = ""
            updated["BITNESS"] = 64
            updated["FORM_FACTORS"] = arrayOf("Desktop")
        }
    }
    return updated
}

private val KEI_CHROME_VERSION_REGEX = """Chrome/(\d+)(\.[\d.]+)?""".toRegex()
private val MAC_OS_X_REGEX = """Mac OS X ([\d_]+)""".toRegex()
private val ANDROID_VERSION_REGEX = """Android ([\d.]+)""".toRegex()
private val LINUX_ARCH_REGEX = """Linux (x86_64|i686|aarch64|armv\d+)""".toRegex()
