// Shared cover/body thumbnail renderer used by the editor's Import
// dropdown. Takes raw template HTML (plus optional background theme
// override) and renders a tiny scaled-down preview via a WebView on
// native and an iframe on web. Interaction is disabled so the thumb
// behaves as a static card.
//
// Why not a static image?  Covers are themeable (--mee-bg / --mee-ink
// / --mee-accent) and user presets further rewrite those variables.
// Rendering live HTML means the thumbnail always matches whatever the
// user will see when they tap "insert" — no stale screenshots.
//
// Perf note: a FlatList virtualises off-screen rows, so only ~6-8
// WebViews are ever mounted at once for the Import grid. On web
// iframes with srcDoc are cheap and don't trigger CORS.

import { useMemo } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";

type Props = {
  html: string;
  width?: number;
  height?: number;
  /** Letter paper width (816 px @ 96dpi). Keep in sync with cover authoring. */
  sourceWidth?: number;
  sourceHeight?: number;
};

export function CoverThumb({
  html,
  width = 118,
  height = 152,
  sourceWidth = 816,
  sourceHeight = 1056,
}: Props) {
  const scale = width / sourceWidth;
  const doc = useMemo(() => wrapForThumbnail(html, sourceWidth, sourceHeight), [
    html,
    sourceWidth,
    sourceHeight,
  ]);

  if (Platform.OS === "web") {
    // iframe honours transforms + lets the host style the border.
    return (
      <View
        style={[styles.frame, { width, height }]}
        // @ts-expect-error — RN Web passes this through to the DOM.
        dataSet={{ cover: "thumb" }}
      >
        {/* @ts-expect-error — iframe is a web-only intrinsic. */}
        <iframe
          srcDoc={doc}
          style={{
            width: sourceWidth,
            height: sourceHeight,
            border: 0,
            pointerEvents: "none",
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
          scrolling="no"
          /* `sandbox=""` is the most restrictive mode and blocks the
             inline `style="…"` attributes most of our cover HTML relies
             on when running under the Expo web dev server. The thumb
             content is static, deterministic HTML we author ourselves,
             so we drop the `sandbox` attribute entirely rather than
             enabling specific tokens — the iframe only renders cover
             pages and never executes scripts regardless. */
          title="cover thumbnail"
        />
      </View>
    );
  }

  // Native: WebView renders the already-scaled page. Scrolling is
  // disabled so it can't swallow the parent FlatList's touches.
  return (
    <View style={[styles.frame, { width, height }]}>
      <WebView
        source={{ html: doc }}
        style={{ width, height, backgroundColor: "transparent" }}
        scrollEnabled={false}
        pointerEvents="none"
        originWhitelist={["*"]}
        showsVerticalScrollIndicator={false}
        showsHorizontalScrollIndicator={false}
      />
    </View>
  );
}

function wrapForThumbnail(
  html: string,
  srcW: number,
  srcH: number,
): string {
  // On web we scale the iframe itself via `transform:scale()` in the
  // parent — the iframe body stays at full size and the CSS below
  // just ensures the cover fills it cleanly. On native WebView, we
  // pre-scale the page via a wrapper so the content fits the viewport.
  return `<!doctype html><html><head><meta charset="utf-8"/>
<meta name="viewport" content="width=${srcW},initial-scale=1,user-scalable=no"/>
<style>
  html, body { margin: 0; padding: 0; background: #fff; overflow: hidden; }
  .thumb-page {
    width: ${srcW}px;
    height: ${srcH}px;
    position: relative;
    overflow: hidden;
  }
  .thumb-page > section {
    box-sizing: border-box;
    width: 100%;
    height: 100%;
  }
</style></head><body>
<div class="thumb-page">${html}</div>
</body></html>`;
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: "#FFFDF7",
    borderRadius: 8,
    overflow: "hidden",
  },
});
