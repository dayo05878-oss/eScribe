# expo-digital-ink (local Expo module)

On-device handwriting-to-text for **My eScribe Engine** — Google ML Kit Digital
Ink Recognition on **iOS 15.5+** and **Android 5.0+**. Free, offline, no API
keys, no Firebase project.

## JS surface

```ts
import DigitalInk from "expo-digital-ink";

await DigitalInk.isModelDownloaded("en-US"); // boolean
await DigitalInk.downloadModel("en-US");     // ~20 MB, one-time per language
await DigitalInk.recognize(strokes, "en-US"); // [{ text, score }, ...]
```

Consumers should route through `src/lib/digital-ink.ts` — it wraps the native
module with graceful fallback so the app doesn't crash on **Web** or in
**Expo Go** (both lack the native module).

## Autolinking

The module lives under `frontend/modules/expo-digital-ink` and is picked up
by Expo's autolinking via `expo-module.config.json`. No `package.json` entry
is required in the parent app.

## Build notes

* iOS deployment target: **15.5** (bump `expo.ios.deploymentTarget` in
  `app.json` if the app is currently lower).
* Android min SDK: **21**.
* First conversion triggers a ~20 MB model download; subsequent runs are
  offline.

## Publish / build via Emergent

1. Tap **Publish** in the Emergent header.
2. Choose **Generate iOS build** and **Generate Android build**.
3. Install the produced binaries on real devices — handwriting only works
   on a device build; it can't run in Expo Go or the browser preview.

## Add more languages later

`recognize()` accepts any BCP-47 tag supported by ML Kit
([base-models list](https://developers.google.com/ml-kit/vision/digital-ink-recognition/base-models)).
Add a language picker in `HandwritingModal` and swap the second argument.
