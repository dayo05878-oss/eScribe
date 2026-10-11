// Shared "always-visible, thick right-side scrollbar" overlay used by
// both AppScrollView and AppFlatList. Centralising the thumb math and
// visual style here means the two wrappers stay in lockstep and any
// future design changes (thumb colour, width, round caps…) happen in
// one place.
//
// `thick` prop on <ScrollbarTrack> bumps the track + thumb width so
// space-constrained panels (e.g. the left-rail Import modal) can
// render a chunkier, easier-to-grab bar without affecting every
// other list in the app.

import { useCallback, useRef, useState } from "react";
import {
  Animated,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  View,
} from "react-native";

const THUMB_WIDTH = 6;
const TRACK_WIDTH = 10;
const THUMB_WIDTH_THICK = 12;
const TRACK_WIDTH_THICK = 18;
const MIN_THUMB_HEIGHT = 32;

export function useScrollbarThumb() {
  const [viewportH, setViewportH] = useState(0);
  const [contentH, setContentH] = useState(0);
  const thumbTop = useRef(new Animated.Value(0)).current;

  const needsThumb = contentH > viewportH + 1;
  const thumbHeight = needsThumb
    ? Math.max(MIN_THUMB_HEIGHT, (viewportH / contentH) * viewportH)
    : 0;
  const maxTop = Math.max(0, viewportH - thumbHeight);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (contentH <= viewportH + 1) return;
      const y = e.nativeEvent.contentOffset.y;
      const scrollRange = Math.max(1, contentH - viewportH);
      const ratio = Math.min(1, Math.max(0, y / scrollRange));
      thumbTop.setValue(ratio * maxTop);
    },
    [contentH, viewportH, maxTop, thumbTop],
  );

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    setViewportH(e.nativeEvent.layout.height);
  }, []);

  const onContentSizeChange = useCallback((_w: number, h: number) => {
    setContentH(h);
  }, []);

  return {
    needsThumb,
    thumbHeight,
    thumbTop,
    onScroll,
    onLayout,
    onContentSizeChange,
  };
}

type TrackProps = {
  thumbHeight: number;
  thumbTop: Animated.Value;
  thick?: boolean;
};

export function ScrollbarTrack({ thumbHeight, thumbTop, thick }: TrackProps) {
  const trackW = thick ? TRACK_WIDTH_THICK : TRACK_WIDTH;
  const thumbW = thick ? THUMB_WIDTH_THICK : THUMB_WIDTH;
  return (
    <View
      pointerEvents="none"
      style={[
        styles.track,
        { width: trackW, borderRadius: trackW / 2 },
      ]}
    >
      <Animated.View
        style={[
          styles.thumb,
          {
            width: thumbW,
            left: (trackW - thumbW) / 2,
            borderRadius: thumbW / 2,
            height: thumbHeight,
            transform: [{ translateY: thumbTop }],
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    position: "absolute",
    top: 4,
    bottom: 4,
    right: 2,
    backgroundColor: "rgba(0,0,0,0.08)",
  },
  thumb: {
    position: "absolute",
    backgroundColor: "rgba(0,0,0,0.55)",
  },
});
