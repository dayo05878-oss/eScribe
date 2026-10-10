// Shared "always-visible, thick right-side scrollbar" overlay used by
// both AppScrollView and AppFlatList. Centralising the thumb math and
// visual style here means the two wrappers stay in lockstep and any
// future design changes (thumb colour, width, round caps…) happen in
// one place.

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
};

export function ScrollbarTrack({ thumbHeight, thumbTop }: TrackProps) {
  return (
    <View pointerEvents="none" style={styles.track}>
      <Animated.View
        style={[
          styles.thumb,
          { height: thumbHeight, transform: [{ translateY: thumbTop }] },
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
    width: TRACK_WIDTH,
    backgroundColor: "rgba(0,0,0,0.08)",
    borderRadius: TRACK_WIDTH / 2,
  },
  thumb: {
    position: "absolute",
    left: (TRACK_WIDTH - THUMB_WIDTH) / 2,
    width: THUMB_WIDTH,
    backgroundColor: "rgba(0,0,0,0.55)",
    borderRadius: THUMB_WIDTH / 2,
  },
});
