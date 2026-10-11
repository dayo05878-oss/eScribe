// A minimal, dependency-free horizontal slider. We don't pull in
// `@react-native-community/slider` because the surface area is tiny
// (one knob, one solid-color track, 0–1 value) and keeping the
// touch-handling in this repo means we can tune hitSlop, snap steps,
// and theming without wrestling with a native module.
//
// Gesture model
// -------------
// We use a `View` with `onStartShouldSetResponder` so the component
// claims the touch synchronously on tap/press-and-drag. `onMove` and
// `onRelease` both call `pct()` with the current locationX, clamping
// against the measured track width. A stable `measureRef` keeps the
// track's width in sync even after orientation changes.
//
// Props
// -----
//   value       — current value in `[min, max]`.
//   onChange    — fired while dragging. Expect many events per second.
//   onComplete  — fired once per gesture end. Use this for persistence.
//   step        — optional snap; defaults to 1.
//   trackColor  — background colour of the inactive segment.
//   fillColor   — colour of the segment left of the thumb.
//   thumbColor  — fill colour of the circular knob.

import { useCallback, useRef, useState } from "react";
import {
  GestureResponderEvent,
  LayoutChangeEvent,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";

type Props = {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange?: (next: number) => void;
  onComplete?: (next: number) => void;
  trackColor?: string;
  fillColor?: string;
  thumbColor?: string;
  style?: ViewStyle;
  disabled?: boolean;
  testID?: string;
};

export function Slider({
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  onComplete,
  trackColor = "rgba(0,0,0,0.1)",
  fillColor = "#4f46e5",
  thumbColor = "#4f46e5",
  style,
  disabled,
  testID,
}: Props) {
  const widthRef = useRef(0);
  const [width, setWidth] = useState(0);

  const toValue = useCallback(
    (locX: number) => {
      // RN-Web mouse events can hand us a NaN / undefined locationX
      // on the first move after touchstart. Treat that as "stay put"
      // so we never write NaN into state (which breaks the slider's
      // read-out AND the CSS `opacity: NaN` on downstream listeners).
      if (!Number.isFinite(locX)) return value;
      const w = widthRef.current || 1;
      const ratio = Math.max(0, Math.min(1, locX / w));
      const raw = min + ratio * (max - min);
      // Snap to step.
      const snapped = Math.round(raw / step) * step;
      const final = Math.max(min, Math.min(max, snapped));
      return Number.isFinite(final) ? final : value;
    },
    [min, max, step, value],
  );

  const handleLayout = useCallback((e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    widthRef.current = w;
    setWidth(w);
  }, []);

  const onGrant = useCallback(
    (e: GestureResponderEvent) => {
      if (disabled) return;
      onChange?.(toValue(e.nativeEvent.locationX));
    },
    [disabled, onChange, toValue],
  );

  const onMove = useCallback(
    (e: GestureResponderEvent) => {
      if (disabled) return;
      onChange?.(toValue(e.nativeEvent.locationX));
    },
    [disabled, onChange, toValue],
  );

  const onRelease = useCallback(
    (e: GestureResponderEvent) => {
      if (disabled) return;
      onComplete?.(toValue(e.nativeEvent.locationX));
    },
    [disabled, onComplete, toValue],
  );

  const clamped = Math.max(min, Math.min(max, value));
  const ratio = (clamped - min) / Math.max(1, max - min);
  const knobX = Math.max(0, Math.min(width - 20, ratio * width - 10));

  return (
    <View
      style={[styles.wrap, style]}
      onLayout={handleLayout}
      onStartShouldSetResponder={() => !disabled}
      onMoveShouldSetResponder={() => !disabled}
      onResponderGrant={onGrant}
      onResponderMove={onMove}
      onResponderRelease={onRelease}
      onResponderTerminate={onRelease}
      testID={testID ?? "slider"}
      accessible
      accessibilityRole="adjustable"
      accessibilityValue={{ now: Math.round(clamped), min, max }}
    >
      <View style={[styles.track, { backgroundColor: trackColor }]} />
      <View
        pointerEvents="none"
        style={[
          styles.fill,
          { width: Math.max(2, ratio * width), backgroundColor: fillColor },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.thumb,
          {
            left: knobX,
            backgroundColor: thumbColor,
            borderColor: thumbColor,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 36,
    justifyContent: "center",
    paddingVertical: 8,
  },
  track: {
    height: 4,
    borderRadius: 2,
    width: "100%",
  },
  fill: {
    position: "absolute",
    left: 0,
    height: 4,
    borderRadius: 2,
  },
  thumb: {
    position: "absolute",
    top: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
});
