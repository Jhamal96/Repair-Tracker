# AJD's Wireless Repairs — Android APK

The Android application wraps the **private admin dashboard** at:
https://repair.ajdapp.org/

It requires your existing **Supabase admin login**. It also opens the separate
Business Expenses and Planned Purchases pages from the main dashboard.

## Download the APK
- **Latest direct release:** https://github.com/Jhamal96/Repair-Tracker/releases/tag/android-latest
- **Builds and archived artifacts:** https://github.com/Jhamal96/Repair-Tracker/actions/workflows/android-apk.yml
- Click `AJD-Wireless-Repairs-Admin.apk` in the latest release to install.
- If the release is not present yet, open the Actions page, choose
  **Android APK • AJD's Wireless Repairs → Run workflow**, and download the
  workflow artifact after the build completes.

Android may ask you to approve installation of apps from the browser/download
app. Only install an APK you trust.

## Updates
- Every merge to `main` that changes `android/` builds and publishes a new
  version (`1.3.<run number>`). Installed apps find it, show a notice, and
  install it from the app. **Settings > App updates** checks on demand.
- Edit `android/whats-new.md` to change the "What's new" text for a version.
- Android only accepts an update signed with the same key as the installed app.
  The key is the `ANDROID_SIGNING_KEY` repository secret (a base64 PKCS12 file).
  Without it, or with a different key, the workflow stops and publishes nothing.
  Losing the key means every phone has to reinstall once.
- Versions 1.2.0 and older used a throwaway key, so they must be uninstalled first.

## Install button behavior
- Inside the APK the install buttons are hidden via the `AJD-Android-App`
  User-Agent marker.
- When the website is opened as an installed PWA in standalone display mode,
  the install button is hidden as well.
- Browser-level install prompts or toolbar badges inside a *regular browser
  tab* are controlled by Chrome/Safari; the site cannot guarantee removal
  of those indicators outside installed mode.

## Functionality
- No browser install nag inside the Android APK.
- Secure Supabase admin sign-in (login is never bypassed).
- Upload product photos through Android's document/photo picker.
- Cloud-based Business Expenses and Planned Purchases.
- An internet connection is required.

## Build locally
Install JDK 17, Android SDK platform 35, and Gradle 8.9:
```sh
gradle -p android assembleDebug
```
Find the APK at `android/app/build/outputs/apk/debug/app-debug.apk`.

## Security
Never put a Supabase service-role key or an Android release signing key in
committed source. Android is a website wrapper; Supabase RLS still controls
access to private records.
