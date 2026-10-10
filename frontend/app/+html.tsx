// @ts-nocheck
import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en" style={{ height: "100%" }}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no"
        />
        {/*
          Disable body scrolling on web to make ScrollView components work correctly.
          If you want to enable scrolling, remove `ScrollViewStyleReset` and
          set `overflow: auto` on the body style below.
        */}
        <ScrollViewStyleReset />
        <style
          dangerouslySetInnerHTML={{
            __html: `
              body > div:first-child { position: fixed !important; top: 0; left: 0; right: 0; bottom: 0; }
              [role="tablist"] [role="tab"] * { overflow: visible !important; }
              [role="heading"], [role="heading"] * { overflow: visible !important; }

              /* -------------------------------------------------------------
                 Always-visible right-side scrollbars across all screens.
                 Targets every scrollable container (ScrollView, FlatList,
                 KeyboardAwareScrollView, Modal interiors, etc.) and gives
                 them a slim, themed track pinned to the right.
                 ------------------------------------------------------------- */
              html { scrollbar-gutter: stable; }
              * {
                scrollbar-width: auto !important;
                scrollbar-color: rgba(0,0,0,0.5) rgba(0,0,0,0.08) !important;
              }
              *::-webkit-scrollbar {
                width: 16px !important;
                height: 16px !important;
                display: block !important;
                -webkit-appearance: auto !important;
                appearance: auto !important;
              }
              *::-webkit-scrollbar-track {
                background: rgba(0,0,0,0.08) !important;
                border-radius: 10px !important;
              }
              *::-webkit-scrollbar-thumb {
                background: rgba(0,0,0,0.5) !important;
                border-radius: 10px !important;
                border: 3px solid transparent !important;
                background-clip: content-box !important;
                min-height: 40px !important;
              }
              *::-webkit-scrollbar-thumb:hover {
                background-color: rgba(0,0,0,0.72) !important;
                background-clip: content-box !important;
              }
              @media (prefers-color-scheme: dark) {
                * {
                  scrollbar-color: rgba(255,255,255,0.5) rgba(255,255,255,0.1) !important;
                }
                *::-webkit-scrollbar-track {
                  background: rgba(255,255,255,0.1) !important;
                }
                *::-webkit-scrollbar-thumb {
                  background: rgba(255,255,255,0.5) !important;
                }
                *::-webkit-scrollbar-thumb:hover {
                  background-color: rgba(255,255,255,0.72) !important;
                }
              }
            `,
          }}
        />
      </head>
      <body
        style={{
          margin: 0,
          height: "100%",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
        }}
      >
        {children}
      </body>
    </html>
  );
}
