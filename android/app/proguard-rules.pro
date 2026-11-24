-keepattributes *Annotation*
-keep class com.vibeamp.android.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-dontwarn androidx.glance.**
