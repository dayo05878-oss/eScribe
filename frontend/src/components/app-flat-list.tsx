// Drop-in replacement for react-native's FlatList that renders the same
// always-visible, thick right-side thumb overlay as AppScrollView.
// Virtualization and all FlatList props are preserved — we only wrap
// in a <View> and attach the overlay <ScrollbarTrack> on top.

import React, { forwardRef, useImperativeHandle, useRef } from "react";
import { FlatList, FlatListProps, StyleSheet, View } from "react-native";

import { ScrollbarTrack, useScrollbarThumb } from "./scrollbar-overlay";

type Props<ItemT> = FlatListProps<ItemT>;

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
    ...rest
  } = props;

  const innerRef = useRef<FlatList<ItemT>>(null);
  useImperativeHandle(ref, () => innerRef.current as FlatList<ItemT>);

  const bar = useScrollbarThumb();

  return (
    <View style={[styles.wrap, style]}>
      <FlatList
        {...rest}
        ref={innerRef}
        horizontal={horizontal}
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
      />
      {bar.needsThumb && !horizontal ? (
        <ScrollbarTrack thumbHeight={bar.thumbHeight} thumbTop={bar.thumbTop} />
      ) : null}
    </View>
  );
}

export const AppFlatList = forwardRef(AppFlatListInner) as <ItemT>(
  props: Props<ItemT> & { ref?: React.ForwardedRef<FlatList<ItemT>> },
) => ReturnType<typeof AppFlatListInner>;

const styles = StyleSheet.create({
  wrap: { flex: 1, position: "relative" },
  inner: { flex: 1 },
});

export default AppFlatList;
