// Drop-in replacement for react-native's ScrollView that renders an
// always-visible, thick right-side thumb overlay on top of whatever
// platform-native indicator the OS already provides.
//
// Layout contract (critical — see June-2026 Android tablet regression):
//   * For HORIZONTAL ScrollViews we skip the wrapping <View> entirely
//     and forward straight through to the native ScrollView. Horizontal
//     scrolls don't need a vertical thumb overlay, and the extra
//     flex:1 wrapper was fighting the editor's main vertical scroll
//     for layout space on tablet viewports (half-screen render bug).
//   * For VERTICAL ScrollViews the user's `style` prop lands on the
//     INNER ScrollView so dimensions behave *exactly* like a bare
//     ScrollView would. The outer wrapping View is purely a transparent
//     positioning anchor for the overlay thumb.
//
// Why the extra care: iOS fades the indicator the moment the touch
// lifts; even with Android's persistentScrollbar + web's custom CSS
// scrollbars the UX was inconsistent. This overlay guarantees the user
// always sees a visible, thick position bar on the right regardless of
// platform.

import React, { forwardRef, useImperativeHandle, useRef } from "react";
import {
  Platform,
  ScrollView,
  ScrollViewProps,
  StyleSheet,
  View,
} from "react-native";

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

    // On WEB our overlay wrapper (<View flex:1><ScrollView flex:1>) can
    // collapse to zero height inside a parent that doesn't own an
    // explicit bounded size — which breaks scrolling entirely on the
    // Metro browser preview even though it works fine on Expo Go /
    // iOS / Android. Sidestep the whole overlay path on web; the
    // browser's own scrollbar is already there and more reliable than
    // our custom one in a cross-platform shell.
    if (Platform.OS === "web") {
      return (
        <ScrollView
          {...rest}
          ref={innerRef}
          horizontal={horizontal}
          showsVerticalScrollIndicator={showsVerticalScrollIndicator}
          scrollEventThrottle={scrollEventThrottle}
          onScroll={onScroll}
          onLayout={onLayout}
          onContentSizeChange={onContentSizeChange}
          style={style}
        >
          {children}
        </ScrollView>
      );
    }

    // Horizontal case: no overlay thumb needed; return a plain ScrollView
    // so the wrapper doesn't disturb parent flex layout. This is the
    // critical path for toolbars sitting next to a flex:1 editor.
    //
    // Same early-return when the caller explicitly set `flexGrow: 0` —
    // that's shorthand for "size me to my content, don't let me steal
    // flex space from my siblings" (e.g. Cover Art Studio's inner
    // ScrollView). Wrapping those in an overlay container reintroduces
    // flex sizing and shoves follow-up siblings off-screen.
    const flat = StyleSheet.flatten(style) as { flexGrow?: number } | null;
    const isTightSize = flat?.flexGrow === 0;
    if (horizontal || isTightSize) {
      return (
        <ScrollView
          {...rest}
          ref={innerRef}
          horizontal={horizontal}
          showsVerticalScrollIndicator={showsVerticalScrollIndicator}
          scrollEventThrottle={scrollEventThrottle}
          onScroll={onScroll}
          onLayout={onLayout}
          onContentSizeChange={onContentSizeChange}
          style={style}
        >
          {children}
        </ScrollView>
      );
    }

    return (
      <View style={styles.wrap}>
        <ScrollView
          {...rest}
          ref={innerRef}
          // Hide the native vertical indicator since we draw our own.
          showsVerticalScrollIndicator={false}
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
          style={[style, styles.innerFill]}
        >
          {children}
        </ScrollView>
        {bar.needsThumb ? (
          <ScrollbarTrack thumbHeight={bar.thumbHeight} thumbTop={bar.thumbTop} />
        ) : null}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  // Ensures the inner ScrollView fills the wrap even when the user's
  // `style` prop didn't specify flex sizing. Applied *after* the user's
  // style so it only kicks in when they didn't.
  innerFill: { flex: 1 },
});

export default AppScrollView;
