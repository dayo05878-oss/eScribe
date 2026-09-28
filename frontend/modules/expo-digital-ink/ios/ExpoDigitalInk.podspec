Pod::Spec.new do |s|
  s.name           = 'ExpoDigitalInk'
  s.version        = '0.1.0'
  s.summary        = 'On-device handwriting-to-text via Google ML Kit Digital Ink Recognition'
  s.description    = 'Wraps GoogleMLKit/DigitalInkRecognition for use from React Native (Expo).'
  s.author         = ''
  s.homepage       = 'https://github.com/'
  s.platforms      = { :ios => '15.5' }
  s.source         = { :git => '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  # Standalone ML Kit — not the Firebase variant. No GoogleService-Info.plist needed.
  s.dependency 'GoogleMLKit/DigitalInkRecognition', '8.0.0'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = "**/*.{h,m,swift}"
end
