# Android Google sign-in setup

The Android APK runs inside a WebView, where Firebase's web `signInWithPopup` flow is unsupported. Android uses native Google sign-in and exchanges the returned ID token with the Firebase JavaScript Auth instance.

## Firebase Console setup

1. Open project `premium-transit-vg33w` in the [Firebase Console](https://console.firebase.google.com/).
2. In **Project settings → General**, add an Android app with package name `com.hisabbook.app`.
3. Generate one stable debug keystore using the command below. Add its **SHA certificate fingerprints → SHA-1** to the Android app you just registered. Keep using this keystore for every APK build.
4. In **Authentication → Sign-in method**, enable **Google**.
5. Download the updated `google-services.json`. It must contain package `com.hisabbook.app` and a web OAuth client (client type 3); this supplies the `default_web_client_id` required by native Google sign-in.

## GitHub Actions setup

In the repository, open **Settings → Secrets and variables → Actions → New repository secret** and add:

- `GOOGLE_SERVICES_JSON_BASE64`: base64-encoded downloaded `google-services.json`.
- `ANDROID_DEBUG_KEYSTORE_BASE64`: base64-encoded stable debug keystore.

Encode on Linux:

```sh
base64 -w 0 google-services.json
base64 -w 0 debug.keystore
```

On macOS, use `base64 -i <file> | tr -d '\n'`; on PowerShell, use `[Convert]::ToBase64String([IO.File]::ReadAllBytes("<file>"))`. Paste each output directly into its GitHub secret; do not send the keystore or encoded key in chat.

The Android publish job skips the APK build until both secrets exist. After setting them, run **Actions → Publish HisabBook → Run workflow** to build and publish a new APK. For local builds, put `google-services.json` at `android/app/google-services.json` and the matching keystore at `$HOME/.android/debug.keystore`.

## Create the stable debug keystore

Run this once on a trusted machine:

```sh
keytool -genkeypair -v \
  -keystore debug.keystore \
  -storepass android \
  -alias androiddebugkey \
  -keypass android \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000 \
  -dname "CN=Android Debug,O=Android,C=US"
keytool -list -v -keystore debug.keystore -storepass android -alias androiddebugkey
```

Use the printed SHA-1 in Firebase Console. Keep the keystore private; anyone with it can sign APKs as this app. Never commit either file.
