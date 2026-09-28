import ExpoModulesCore
import MLKitDigitalInkRecognition

// On-device handwriting-to-text via Google ML Kit Digital Ink Recognition.
// No Firebase, no API keys, no network after the first language-model
// download. The JS side (see `../index.ts`) exposes three async methods:
//     isModelDownloaded(tag)  → Bool
//     downloadModel(tag)      → Void  (throws on failure)
//     recognize(strokes, tag) → [{text, score?}]
//
// The `strokes` argument is `[{ points: [{ x, y, t }] }]` — millisecond
// timestamps are relative to the start of the stroke, not epoch.

public class DigitalInkModule: Module {
  public func definition() -> ModuleDefinition {
    Name("DigitalInk")

    AsyncFunction("isModelDownloaded") { (languageTag: String, promise: Promise) in
      guard let id = DigitalInkRecognitionModelIdentifier(forLanguageTag: languageTag) else {
        promise.reject("E_LANG", "Unsupported language tag: \(languageTag)")
        return
      }
      let model = DigitalInkRecognitionModel(modelIdentifier: id)
      let ready = ModelManager.modelManager().isModelDownloaded(model)
      promise.resolve(ready)
    }

    AsyncFunction("downloadModel") { (languageTag: String, promise: Promise) in
      guard let id = DigitalInkRecognitionModelIdentifier(forLanguageTag: languageTag) else {
        promise.reject("E_LANG", "Unsupported language tag: \(languageTag)")
        return
      }
      let model = DigitalInkRecognitionModel(modelIdentifier: id)
      let conditions = ModelDownloadConditions(
        allowsCellularAccess: true,
        allowsBackgroundDownloading: true
      )
      ModelManager.modelManager().download(model, conditions: conditions).addObserver(
        forName: .mlkitModelDownloadDidSucceed,
        object: nil,
        queue: OperationQueue.main
      ) { _ in
        promise.resolve(nil)
      }
      NotificationCenter.default.addObserver(
        forName: .mlkitModelDownloadDidFail,
        object: nil,
        queue: OperationQueue.main
      ) { _ in
        promise.reject("E_DOWNLOAD", "Digital-ink model download failed")
      }
    }

    AsyncFunction("recognize") { (strokes: [[String: Any]], languageTag: String, promise: Promise) in
      guard let id = DigitalInkRecognitionModelIdentifier(forLanguageTag: languageTag) else {
        promise.reject("E_LANG", "Unsupported language tag: \(languageTag)")
        return
      }
      let model = DigitalInkRecognitionModel(modelIdentifier: id)
      guard ModelManager.modelManager().isModelDownloaded(model) else {
        promise.reject("E_MODEL", "Model not downloaded for \(languageTag)")
        return
      }
      let recognizer = DigitalInkRecognizer.digitalInkRecognizer(
        options: DigitalInkRecognizerOptions(model: model)
      )
      let inkBuilder = Ink.Builder()
      for s in strokes {
        guard let pts = s["points"] as? [[String: Any]] else { continue }
        let strokeBuilder = Stroke.Builder()
        for p in pts {
          let x = (p["x"] as? Double) ?? 0
          let y = (p["y"] as? Double) ?? 0
          let t = (p["t"] as? Double) ?? 0
          strokeBuilder.append(StrokePoint(x: Float(x), y: Float(y), t: Int(t)))
        }
        inkBuilder.append(strokeBuilder.build())
      }
      let ink = inkBuilder.build()

      recognizer.recognize(ink: ink) { result, error in
        if let error = error {
          promise.reject("E_RECOGNIZE", error.localizedDescription)
          return
        }
        guard let result = result else {
          promise.resolve([])
          return
        }
        let out: [[String: Any]] = result.candidates.map { c in
          ["text": c.text, "score": c.score ?? NSNull()]
        }
        promise.resolve(out)
      }
    }
  }
}
