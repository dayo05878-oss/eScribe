// Drop-in replacement for react-native's ScrollView that renders an
// always-visible, thick right-side thumb overlay on top of whatever
// platform-native indicator the OS already provides.
//
// Why: iOS fades the indicator the moment the touch lifts, and even
// with Android's persistentScrollbar + web's custom CSS scrollbars the
// UX was inconsistent. This overlay guarantees the user always sees a
// visible, thick position bar on the right regardless of platform.

import React, { forwardRef, useImperativeHandle, useRef } from "react";
import { ScrollView, ScrollViewProps, StyleSheet, View } from "react-native";

import { ScrollbarTrack, useScrollbarThumb } from "./scrollbar-overlay";

export const AppScrollView = forwardRef<ScrollView, ScrollViewProps>(
  function AppScrollView(props, ref) {
    const {
      children,
      onScroll,
      onContentSizeChange,
      onLayout,
      scrollEventThrottle = 16,
      style,
      horizontal,
      showsVerticalScrollIndicator = true,
      ...rest
    } = props;

    const innerRef = useRef<ScrollView>(null);
    useImperativeHandle(ref, () => innerRef.current as ScrollView);

    const bar = useScrollbarThumb();

    return (
      <View style={[styles.wrap, style]}>
        <ScrollView
          {...rest}
          ref={innerRef}
          horizontal={horizontal}
          // Hide the native vertical indicator since we draw our own —
          // the horizontal indicator stays on by default.
          showsVerticalScrollIndicator={
            horizontal ? showsVerticalScrollIndicator : false
          }
          scrollEventThrottle={scrollEventThrottle}
          onScroll={(e) => {
            bar.onScroll(e);
            onScroll?.(e);
          }}
          onLayout={(e) => {
            bar.onLayout(e);
            onLayout?.(e);
          }}
          onContentSizeChange={(w, h) => {
            bar.onContentSizeChange(w, h);
            onContentSizeChange?.(w, h);
          }}
          style={styles.inner}
        >
          {children}
        </ScrollView>
        {bar.needsThumb && !horizontal ? (
          <ScrollbarTrack thumbHeight={bar.thumbHeight} thumbTop={bar.thumbTop} />
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  wrap: { flex: 1, position: "relative" },
  inner: { flex: 1 },
});

export default AppScrollView;
