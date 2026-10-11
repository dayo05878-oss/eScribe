// Drop-in replacement for react-native's FlatList that renders the same
// always-visible, thick right-side thumb overlay as AppScrollView.
// Virtualization and all FlatList props are preserved — we only wrap
// in a <View> and attach the overlay <ScrollbarTrack> on top for
// vertical lists.
//
// Horizontal lists skip the wrapper entirely so they don't interfere
// with parent flex layout (see app-scroll-view.tsx for the June-2026
// Android tablet regression context).

import React, { forwardRef, useImperativeHandle, useRef } from "react";
import {
  FlatList,
  FlatListProps,
  StyleSheet,
  View,
} from "react-native";

import { ScrollbarTrack, useScrollbarThumb } from "./scrollbar-overlay";

type Props<ItemT> = FlatListProps<ItemT> & {
  /** Render a chunkier right-side thumb overlay. Used by space-tight
   *  panels like the left-rail Import modal where the default 6-wide
   *  thumb was hard to see at a glance. */
  thickScrollbar?: boolean;
};

function AppFlatListInner<ItemT>(
  props: Props<ItemT>,
  ref: React.ForwardedRef<FlatList<ItemT>>,
) {
  const {
    onScroll,
    onContentSizeChange,
    onLayout,
    scrollEventThrottle = 16,
    style,
    horizontal,
    showsVerticalScrollIndicator = true,
    thickScrollbar,
    ...rest
  } = props;

  const innerRef = useRef<FlatList<ItemT>>(null);
  useImperativeHandle(ref, () => innerRef.current as FlatList<ItemT>);
  const bar = useScrollbarThumb();

  const flat = StyleSheet.flatten(style) as { flexGrow?: number } | null;
  const isTightSize = flat?.flexGrow === 0;
  if (horizontal || isTightSize) {
    return (
      <FlatList
        {...rest}
        ref={innerRef}
        horizontal={horizontal}
        showsVerticalScrollIndicator={showsVerticalScrollIndicator}
        scrollEventThrottle={scrollEventThrottle}
        onScroll={onScroll}
        onLayout={onLayout}
        onContentSizeChange={onContentSizeChange}
        style={style}
      />
    );
  }

  return (
    <View style={styles.wrap}>
      <FlatList
        {...rest}
        ref={innerRef}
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
      />
      {bar.needsThumb ? (
        <ScrollbarTrack
          thumbHeight={bar.thumbHeight}
          thumbTop={bar.thumbTop}
          thick={thickScrollbar}
        />
      ) : null}
    </View>
  );
}

export const AppFlatList = forwardRef(AppFlatListInner) as <ItemT>(
  props: Props<ItemT> & { ref?: React.ForwardedRef<FlatList<ItemT>> },
) => ReturnType<typeof AppFlatListInner>;

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  innerFill: { flex: 1 },
});

export default AppFlatList;
