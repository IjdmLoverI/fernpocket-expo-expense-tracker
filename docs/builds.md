# Builds

## EAS (cloud)

`eas.json` defines three profiles:

| Profile | What it makes | Distribution |
| --- | --- | --- |
| `development` | Dev client (APK / iOS simulator build) with `expo-dev-client` behaviour, channel `development` | Internal |
| `preview` | Release-mode APK for testers, channel `preview` | Internal (install link) |
| `production` | Play Store AAB / App Store build, version auto-incremented remotely | Store |

First run, from the project folder:

```bash
npx eas-cli login               # Expo account
npx eas-cli init                # writes the EAS project id into app.json (extra.eas.projectId)
npx eas-cli build --profile preview --platform android
npx eas-cli build --profile production --platform ios   # needs an Apple Developer account
```

Bundle identifiers are `app.fernpocket.demo` on both platforms; change them in `app.json`
before publishing under a real brand.

## Local Android debug APK

```bash
npx expo prebuild --platform android --clean
cd android && ./gradlew assembleDebug
# android/app/build/outputs/apk/debug/app-debug.apk
```

This needs the JDK, Gradle, Android SDK platform and NDK that React Native 0.88 asks for.

### Why this repo ships without a locally built APK

The optional local APK was skipped on the build machine because React Native 0.88 (Expo
SDK 58) needs a newer Android toolchain than the one installed there, and the project rules
did not allow installing anything system-wide:

| Needed by RN 0.88 (`react-native/gradle/libs.versions.toml`) | Installed on the build machine |
| --- | --- |
| Android Gradle Plugin 9.2.1 with Gradle 9.4.1 (wrapper) | Gradle 8.10.2 |
| `compileSdk` 37, build-tools 37.0.0 | platform android-35, build-tools 34/35 |
| NDK 27.1.12297006 (Reanimated, Worklets, SQLite and other native modules) | no NDK |
| JDK 17 or newer | JDK 17 (fine) |

On a machine with Android Studio (Ladybug or newer), installing "Android SDK Platform 37",
"Build-Tools 37" and "NDK 27.1" in the SDK manager is enough; the Gradle wrapper downloads
9.4.1 by itself. The EAS `preview` profile builds the same APK in the cloud without any of
this.
