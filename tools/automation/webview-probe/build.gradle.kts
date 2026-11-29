// Built inside a clone of keiyoushi/runtime, as its :probe project (see build.sh), so the patch it
// applies is the runtime's own webviewpatch module, unchanged.
plugins {
    id("com.android.application")
}

android {
    namespace = "fp.webviewprobe"
    compileSdk = 37
    defaultConfig {
        applicationId = "fp.webviewprobe"
        minSdk = 26
        targetSdk = 37
        versionCode = 1
        versionName = "1"
    }
    sourceSets.named("main") {
        manifest.srcFile("AndroidManifest.xml")
        kotlin.directories.clear()
        kotlin.directories.add("src")
        res.directories.clear()
        res.directories.add("res")
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }
}

dependencies {
    implementation(project(":contract"))
    implementation(project(":api:webviewpatch"))
    implementation(project(":modules:webviewpatch"))
    // What Mihon provides to extensions at run time.
    implementation(libs.kotlin.stdlib)
    implementation(libs.coroutines.android)
    // As Mihon and keiyoushi/extensions-source use it, for Spoof.kt
    implementation("androidx.webkit:webkit:1.18.0")
}
