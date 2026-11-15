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
  const bar = useScrollbarThumb(innerRef);

  const flat = StyleSheet.flatten(style) as
    | {
        flexGrow?: number;
        flex?: number;
        height?: number | string;
        maxHeight?: number | string;
        minHeight?: number | string;
        width?: number | string;
        maxWidth?: number | string;
      }
    | null;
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

  // Hoist any explicit size constraints onto the wrapper so the inner
  // FlatList has something bounded to fill. Without this, using the
  // AppFlatList inside a parent that doesn't itself flex-size its
  // children (e.g. inside a centred <Pressable> in a Modal) made the
  // wrapper collapse to 0 and the list rendered empty.
  //
  // IMPORTANT: when the caller passed an explicit `maxHeight` /
  // `height` / `flex` we must NOT additionally force `flex: 1` on
  // the wrapper. In a flex-column intrinsic-sized parent (Modal
  // Pressable) `flex: 1` collapses to 0 and `maxHeight` is just a
  // cap, not a floor — so the whole list rendered empty on Expo Go
  // native yoga even though it worked on RN-Web. In that case we
  // let maxHeight bound the wrapper and the inner FlatList sizes
  // itself to its content.
  const sizingHoist: Record<string, number | string | undefined> = {};
  if (flat?.height !== undefined) sizingHoist.height = flat.height;
  if (flat?.maxHeight !== undefined) sizingHoist.maxHeight = flat.maxHeight;
  if (flat?.minHeight !== undefined) sizingHoist.minHeight = flat.minHeight;
  if (flat?.width !== undefined) sizingHoist.width = flat.width;
  if (flat?.maxWidth !== undefined) sizingHoist.maxWidth = flat.maxWidth;
  if (flat?.flex !== undefined) sizingHoist.flex = flat.flex;

  const callerBoundedSize =
    flat?.height !== undefined ||
    flat?.maxHeight !== undefined ||
    flat?.flex !== undefined;

  return (
    <View style={[callerBoundedSize ? null : styles.wrap, sizingHoist]}>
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
        style={callerBoundedSize ? style : [style, styles.innerFill]}
      />
      {bar.needsThumb ? (
        <ScrollbarTrack
          thumbHeight={bar.thumbHeight}
          thumbTop={bar.thumbTop}
          thick={thickScrollbar}
          interactive={bar._refs}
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
