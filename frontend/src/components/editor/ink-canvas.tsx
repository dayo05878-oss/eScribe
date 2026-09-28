// SVG-based drawing surface. Cross-platform (iOS, Android, Web) using
// react-native-svg + gesture-handler's Pan. Every stroke keeps timestamped
// points so ML Kit's Digital Ink Recognition can use timing hints.

import React, { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { StyleSheet, View, type LayoutChangeEvent } from "react-native";
import {
  Gesture,
  GestureDetector,
} from "react-native-gesture-handler";
import Svg, { Path } from "react-native-svg";
import { runOnJS } from "react-native-reanimated";

import type { InkStroke, InkPoint } from "@/src/lib/digital-ink";

export type InkCanvasHandle = {
  /** Snapshot of every completed and in-progress stroke. */
  getStrokes(): InkStroke[];
  /** Wipe everything. */
  clear(): void;
  /** Remove the last completed stroke (undo). */
  undo(): void;
  /** Number of completed strokes. */
  strokeCount(): number;
};

type Props = {
  /** Ink colour. */
  color?: string;
  /** Line width in points. */
  strokeWidth?: number;
  /** Called every time strokes change (add / undo / clear). */
  onChange?: (count: number) => void;
};

function pointsToPath(points: InkPoint[]): string {
  if (points.length === 0) return "";
  const [first, ...rest] = points;
  let d = `M ${first.x.toFixed(2)} ${first.y.toFixed(2)}`;
  for (const p of rest) d += ` L ${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
  return d;
}

export const InkCanvas = forwardRef<InkCanvasHandle, Props>(function InkCanvas(
  { color = "#111827", strokeWidth = 3, onChange },
  ref,
) {
  const [strokes, setStrokes] = useState<InkStroke[]>([]);
  const [current, setCurrent] = useState<InkStroke | null>(null);
  const startedAtRef = useRef<number>(0);

  useImperativeHandle(
    ref,
    () => ({
      getStrokes: () => (current ? [...strokes, current] : strokes),
      clear: () => {
        setStrokes([]);
        setCurrent(null);
        onChange?.(0);
      },
      undo: () => {
        setStrokes((prev) => {
          const next = prev.slice(0, -1);
          onChange?.(next.length);
          return next;
        });
        setCurrent(null);
      },
      strokeCount: () => strokes.length + (current ? 1 : 0),
    }),
    [strokes, current, onChange],
  );

  const beginStroke = (x: number, y: number) => {
    startedAtRef.current = Date.now();
    setCurrent({ points: [{ x, y, t: 0 }] });
  };
  const extendStroke = (x: number, y: number) => {
    setCurrent((prev) => {
      if (!prev) return prev;
      const t = Date.now() - startedAtRef.current;
      const last = prev.points[prev.points.length - 1];
      // Filter out sub-pixel jitter to keep stroke arrays lean.
      if (last && Math.hypot(last.x - x, last.y - y) < 1.2) return prev;
      return { points: [...prev.points, { x, y, t }] };
    });
  };
  const endStroke = () => {
    setCurrent((prev) => {
      if (!prev || prev.points.length < 2) return null;
      setStrokes((s) => {
        const next = [...s, prev];
        onChange?.(next.length);
        return next;
      });
      return null;
    });
  };

  // A single Pan gesture drives everything. `minDistance: 0` so we
  // capture even single-dot taps as tiny strokes.
  const pan = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => {
      "worklet";
      runOnJS(beginStroke)(e.x, e.y);
    })
    .onUpdate((e) => {
      "worklet";
      runOnJS(extendStroke)(e.x, e.y);
    })
    .onEnd(() => {
      "worklet";
      runOnJS(endStroke)();
    })
    .onFinalize(() => {
      "worklet";
      runOnJS(endStroke)();
    });

  const [size, setSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    setSize({
      w: e.nativeEvent.layout.width,
      h: e.nativeEvent.layout.height,
    });
  };

  const all = current ? [...strokes, current] : strokes;

  return (
    <GestureDetector gesture={pan}>
      <View style={styles.root} onLayout={onLayout} testID="ink-canvas">
        {size.w > 0 ? (
          <Svg width={size.w} height={size.h}>
            {all.map((stroke, i) => (
              <Path
                key={i}
                d={pointsToPath(stroke.points)}
                stroke={color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            ))}
          </Svg>
        ) : null}
      </View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
});
