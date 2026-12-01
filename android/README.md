# SOLE ADMIN Android app

A standalone Android WebView shell for the existing SOLE MARKET PH admin dashboard.

- Package: `ph.solemarket.admin`
- App label: `SOLE ADMIN`
- Start URL: `https://sole-market-ph.vercel.app/admin/`
- Launcher icon: reuses the exact 512px SOLE MARKET PH app artwork from `public/sole-admin-512.png`.

Build a debug APK with JDK 17 and Gradle 8.9:

```sh
gradle assembleDebug
```

Output: `app/build/outputs/apk/debug/app-debug.apk`.

The debug APK is for sideload testing. A production release needs a persistent private signing key and a protected release-signing workflow. Never commit a keystore or passwords.
