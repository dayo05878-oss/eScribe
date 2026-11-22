// Pinch-to-zoom the paper surface.
//
// Returns both the "committed" React-state scale (used by the zoom
// pill label) and the Reanimated shared value driving the live
// transform. Gesture is pinned with `.runOnJS(true)` so it coexists
// reliably with the pell-rich-editor WebView on Android.

import { useCallback, useMemo, useState } from "react";
import { Gesture } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

export const PINCH_MIN_SCALE = 0.5;
export const PINCH_MAX_SCALE = 3.0;

export interface PinchZoomApi {
  /** Committed (rounded to 2dp) scale value — safe for React rendering. */
  pageScale: number;
  /** Live Reanimated shared value — bind this into `paperAnimatedStyle`. */
  paperAnimatedStyle: ReturnType<typeof useAnimatedStyle>;
  /** Attach to a `GestureDetector` wrapping the paper surface. */
  pinchGesture: ReturnType<typeof Gesture.Pinch>;
  /** Snap the paper back to 1.0 with a 180ms ease. */
  resetZoom: () => void;
}

export function usePinchZoom(): PinchZoomApi {
  const [pageScale, setPageScale] = useState(1);
  const pinchScale = useSharedValue(1);
  const baseScale = useSharedValue(1);

  const commitScale = useCallback((s: number) => {
    setPageScale(Math.round(s * 100) / 100);
  }, []);

  const pinchGesture = useMemo(
    () =>
      Gesture.Pinch()
        // runOnJS keeps the gesture coexisting reliably with the
        // RichEditor's internal WebView touch handling on Android.
        .runOnJS(true)
        .onStart(() => {
          baseScale.value = pinchScale.value;
        })
        .onUpdate((e) => {
          const next = Math.max(
            PINCH_MIN_SCALE,
            Math.min(PINCH_MAX_SCALE, baseScale.value * e.scale),
          );
          pinchScale.value = next;
        })
        .onEnd(() => {
          runOnJS(commitScale)(pinchScale.value);
        }),
    [baseScale, pinchScale, commitScale],
  );

  const paperAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pinchScale.value }],
  }));

  const resetZoom = useCallback(() => {
    pinchScale.value = withTiming(1, { duration: 180 });
    baseScale.value = 1;
    setPageScale(1);
  }, [pinchScale, baseScale]);

  return { pageScale, paperAnimatedStyle, pinchGesture, resetZoom };
}

// Re-export Animated so callers only need one import to use the
// returned `paperAnimatedStyle` on an `<Animated.View>`.
export { Animated };
