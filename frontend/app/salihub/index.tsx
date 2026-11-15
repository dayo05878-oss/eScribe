// SALIHUB — pie-wheel landing screen.
// -----------------------------------------------------------------
// Seven doodles arranged as a seven-slice pie, each slice owning one
// of the SALIHUB letters (S · A · L · I · H · U · B). The whole
// wheel is visible without scrolling — writers see every game at a
// glance and tap a slice to drill into its start screen.
//
// Interaction model (refreshed):
//   1. Tap a pie slice — a small descriptor card pops up in the
//      top-right corner over the wheel with the game's tagline,
//      hero line, tier badge, and a hint about what to do next
//      (lock-in, open, or upgrade). Tapping the same slice again,
//      the backdrop, or the ✕ dismisses the card.
//   2. Below the wheel sits a row of "pick slot" tabs — 2 at V.1
//      Blueprint, +1 for each paid tier (author → studio → carpet).
//      With a slice selected, tapping an empty slot asks the writer
//      to confirm, then locks that doodle into that slot for good.
//   3. Picks are truly permanent — once locked, the slot shows the
//      doodle's letter chip and title and taps on it OPEN the game.
//      No re-assign API is exposed.
//   4. Play from this screen is gated to picked games only. Tapping
//      a locked tier slice routes to /versions; tapping an unlocked
//      but unpicked slice only reveals its descriptor.

import Feather from "@react-native-vector-icons/feather";
import { Stack, router } from "expo-router";
import * as Haptics from "expo-haptics";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Easing,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Defs, G, Path, Text as SvgText } from "react-native-svg";

import ForgivenessToggle from "@/src/components/forgiveness-toggle";
import ConfettiBurst from "@/src/components/confetti-burst";
import { EliteDebriefModal } from "@/src/components/elite-debrief-modal";
import PulsingDot from "@/src/components/pulsing-dot";
import { useSalihubSounds } from "@/src/games/salihub/sounds";
import { SALIHUB_GAMES, SaliGame } from "@/src/games/registry";
import { useElu } from "@/src/lib/elu";
import { useEntitlements } from "@/src/lib/entitlements";
import { useGlobalForgiveness } from "@/src/lib/forgiveness";
import { useSalihubPicks } from "@/src/lib/salihub-picks";
import { useT } from "@/src/i18n";
import { colors } from "@/src/theme";

const AnimatedPath = Animated.createAnimatedComponent(Path);

// All seven SALIHUB slugs — the global forgiveness toggle writes
// across this list so every game stays in sync when the writer
// flips the hub-level switch.
const ALL_SLUGS: readonly string[] = SALIHUB_GAMES.map((g) => g.slug);

// SALIHUB is tier-agnostic: any writer can pick any of the seven
// doodles. Tier only controls *how many* picks a writer gets
// (2 at Blueprint, +1 per paid tier). The per-game "unlock" idea
// was removed in Jun 2026 at the user's direction — the marketing
// copy on this screen is the source of truth.

// SVG path for a single pie slice drawn from the centre.
function slicePath(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startDeg: number,
  endDeg: number,
): string {
  const toRad = (d: number) => ((d - 90) * Math.PI) / 180;
  const sx1 = cx + rOuter * Math.cos(toRad(startDeg));
  const sy1 = cy + rOuter * Math.sin(toRad(startDeg));
  const ex1 = cx + rOuter * Math.cos(toRad(endDeg));
  const ey1 = cy + rOuter * Math.sin(toRad(endDeg));
  const sx2 = cx + rInner * Math.cos(toRad(endDeg));
  const sy2 = cy + rInner * Math.sin(toRad(endDeg));
  const ex2 = cx + rInner * Math.cos(toRad(startDeg));
  const ey2 = cy + rInner * Math.sin(toRad(startDeg));
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${sx1} ${sy1}`,
    `A ${rOuter} ${rOuter} 0 ${large} 1 ${ex1} ${ey1}`,
    `L ${sx2} ${sy2}`,
    `A ${rInner} ${rInner} 0 ${large} 0 ${ex2} ${ey2}`,
    "Z",
  ].join(" ");
}

function polar(
  cx: number,
  cy: number,
  rad: number,
  angDeg: number,
): { x: number; y: number } {
  const t = ((angDeg - 90) * Math.PI) / 180;
  return { x: cx + rad * Math.cos(t), y: cy + rad * Math.sin(t) };
}

export default function SalihubScreen() {
  const ent = useEntitlements();
  const { width } = useWindowDimensions();
  const picksApi = useSalihubPicks(ent.effectiveTier);
  const forgivenessApi = useGlobalForgiveness(ALL_SLUGS);
  const t = useT();

  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  // ------------------------------------------------------------
  // Spin-to-pick state
  // ------------------------------------------------------------
  // "idle"     — normal browse flow; wheel is unrotated.
  // "spinning" — a spin animation is in flight; manual taps are
  //              disabled, the marker ticks past pegs.
  // "landed"   — the wheel settled on a random game; the result
  //              card is visible and offers "Spin again" or "Done".
  const [spinPhase, setSpinPhase] = useState<"idle" | "spinning" | "landed">(
    "idle",
  );
  const [landedSlug, setLandedSlug] = useState<string | null>(null);
  // Count of spins the writer rejected (by hitting "Spin again")
  // before locking a result in. Resets after any lock-in or when
  // the result card is dismissed without a pick. Surfaced to the
  // result card as a "Lucky streak" chip once > 0.
  const [rejectedCount, setRejectedCount] = useState(0);
  // Rolling history of the last rejected slugs (most recent last).
  // The Spin History Ticker under the wheel shows the final three
  // of these as faded chips so writers can see what they passed on.
  // Resets alongside `rejectedCount`.
  const [rejectedHistory, setRejectedHistory] = useState<string[]>([]);
  // One-shot flag — flips to true the moment a landing is locked
  // in, drives the ConfettiBurst overlay, then clears itself via
  // the burst's `onComplete`.
  const [showConfetti, setShowConfetti] = useState(false);
  // Which game's accent to use for the burst (captured at lock
  // time so the colour still matches after state resets).
  const [confettiAccent, setConfettiAccent] = useState<string | null>(null);
  // Elite Debrief modal — the single surface where writers unlock
  // the L10-L12 Elite tier and (when they haven't climbed to 7
  // slots via paid tiers) buy remaining pick slots à la carte.
  const [debriefOpen, setDebriefOpen] = useState(false);
  const elu = useElu();
  // ELU unlocks the writer has bought but hasn't yet slotted into a
  // SALIHUB pick — those games are sitting unpicked, meaning the
  // Elite tier can't actually be reached from the hub until they
  // drop them into a slot. Drives the pulsing badge on the Debrief
  // card so the writer notices the stranded purchase.
  const unusedEluCount = useMemo(() => {
    if (elu.unlocks.length === 0) return 0;
    const picked = new Set(picksApi.picks);
    return elu.unlocks.filter((slug) => !picked.has(slug)).length;
  }, [elu.unlocks, picksApi.picks]);
  // Degrees. We never reset mid-flight — the wheel keeps its final
  // orientation after each spin so writers *see* the landed slice
  // sitting under the marker. When they dismiss the result card we
  // snap back to 0 for the next spin.
  const spinRot = useRef(new Animated.Value(0)).current;
  const spinRotValueRef = useRef(0);

  // ---- Chunky side scrollbar ---------------------------------------------
  // The SALIHUB landing is a long scroll (hero → rules → wheel →
  // slice list → tier card → unlock stack). On web/tablet the native
  // scrollbar is invisible by design, which makes it easy to miss
  // just how much content sits below the fold. A thick, always-on
  // right-rail bar gives writers a glanceable progress indicator and
  // doubles as a draggable scrubber.
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const scrollY = useRef(new Animated.Value(0)).current;
  const scrollYValueRef = useRef(0);
  const [scrollViewportH, setScrollViewportH] = useState(0);
  const [scrollContentH, setScrollContentH] = useState(0);
  useEffect(() => {
    const id = scrollY.addListener(({ value }) => {
      scrollYValueRef.current = value;
    });
    return () => scrollY.removeListener(id);
  }, [scrollY]);
  const scrollable = Math.max(1, scrollContentH - scrollViewportH);
  const barOverflows = scrollContentH > scrollViewportH + 2;
  // Thumb height follows the classic viewport/content ratio, clamped
  // so it never shrinks to a hairline on very long pages.
  const thumbH =
    scrollViewportH > 0 && scrollContentH > 0
      ? Math.max(48, (scrollViewportH / scrollContentH) * scrollViewportH)
      : 48;
  const maxThumbTranslate = Math.max(0, scrollViewportH - thumbH);
  const thumbTranslateY = scrollY.interpolate({
    inputRange: [0, scrollable],
    outputRange: [0, maxThumbTranslate],
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  // Keep every scroll-math input in a ref so the PanResponder (built
  // once in `useRef` on first render when the layout isn't measured
  // yet) can read the current values on every drag frame instead of
  // the all-zero snapshot it captured at mount.
  const scrollableRef = useRef(scrollable);
  const maxThumbTranslateRef = useRef(maxThumbTranslate);
  const thumbHRef = useRef(thumbH);
  const viewportHRef = useRef(scrollViewportH);
  scrollableRef.current = scrollable;
  maxThumbTranslateRef.current = maxThumbTranslate;
  thumbHRef.current = thumbH;
  viewportHRef.current = scrollViewportH;
  // Where the track sits on the page — measured on layout so a tap's
  // `pageY` can be converted into a local track offset without
  // relying on `nativeEvent.locationY`, which react-native-web's
  // Pressable doesn't populate reliably.
  const trackRef = useRef<React.ComponentRef<typeof View>>(null);
  const trackPageYRef = useRef(0);
  const trackHeightRef = useRef(0);
  const measureTrack = useCallback(() => {
    trackRef.current?.measureInWindow?.(
      (_x: number, y: number, _w: number, h: number) => {
        trackPageYRef.current = y;
        trackHeightRef.current = h;
      },
    );
  }, []);
  // Dragging the thumb MUST NOT also count as a tap-to-jump when the
  // finger lifts. We flip this ref when a drag moves meaningfully and
  // clear it on the next animation frame AFTER release so the
  // Pressable's trailing onPress is suppressed.
  const draggingRef = useRef(false);
  const dragStartScrollYRef = useRef(0);
  const scrollbarPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        dragStartScrollYRef.current = scrollYValueRef.current;
        draggingRef.current = false;
      },
      onPanResponderMove: (_, gesture) => {
        const maxT = maxThumbTranslateRef.current;
        if (maxT <= 0) return;
        if (Math.abs(gesture.dy) > 2) draggingRef.current = true;
        const ratio = scrollableRef.current / maxT;
        const nextY = Math.max(
          0,
          Math.min(
            scrollableRef.current,
            dragStartScrollYRef.current + gesture.dy * ratio,
          ),
        );
        scrollRef.current?.scrollTo({ y: nextY, animated: false });
      },
      onPanResponderRelease: () => {
        // Keep draggingRef `true` long enough that the Pressable's
        // onPress (fired after release on web) sees it and bails out.
        if (draggingRef.current) {
          setTimeout(() => {
            draggingRef.current = false;
          }, 120);
        }
      },
    }),
  ).current;
  // Tap-to-jump on the track — tapping above or below the thumb
  // scrolls the page so the thumb centres (approximately) on the
  // tap y. We derive a local y from `pageY` minus the track's
  // measured page position so it works on native and web alike.
  const handleTrackTap = useCallback(
    (pageY: number) => {
      if (draggingRef.current) return;
      const maxT = maxThumbTranslateRef.current;
      if (maxT <= 0 || viewportHRef.current <= 0) return;
      const localY = pageY - trackPageYRef.current;
      // Centre the thumb on the tap: target translate = localY - thumbH/2,
      // clamped to the track travel range.
      const targetTranslate = Math.max(
        0,
        Math.min(maxT, localY - thumbHRef.current / 2),
      );
      const ratio = scrollableRef.current / maxT;
      const nextY = targetTranslate * ratio;
      scrollRef.current?.scrollTo({ y: nextY, animated: true });
    },
    [],
  );

  // Peg-click bookkeeping — track which peg bucket the rotation
  // was last in so we fire one click per boundary cross. Throttle
  // by a minimum inter-click gap so the start-of-spin blur doesn't
  // become a wall of beeps.
  const sounds = useSalihubSounds();
  const lastPegBucketRef = useRef(0);
  const lastClickAtRef = useRef(0);

  useEffect(() => {
    const localPerSlice = 360 / SALIHUB_GAMES.length;
    const id = spinRot.addListener(({ value }) => {
      spinRotValueRef.current = value;
      // Fire a click once per peg boundary we sweep past.
      // Number of pegs = number of games (one per slice boundary).
      // The wheel rotates in the positive (clockwise) direction, so
      // we tick the bucket forward each time `value` crosses a
      // multiple of the slice width.
      const bucket = Math.floor(value / localPerSlice);
      if (bucket !== lastPegBucketRef.current) {
        lastPegBucketRef.current = bucket;
        const now = Date.now();
        // Throttle: at most 1 click per 55ms (~18 Hz max). The
        // spin starts fast enough that unthrottled clicks would
        // smear into static anyway.
        if (now - lastClickAtRef.current > 55) {
          lastClickAtRef.current = now;
          sounds.play("click");
          // Soft selection tick on each peg pass so the wheel
          // feels alive in the hand. No-op on web; swallow any
          // error so a flaky haptics engine never breaks the spin.
          if (Platform.OS !== "web") {
            Haptics.selectionAsync().catch(() => {});
          }
        }
      }
    });
    return () => {
      spinRot.removeListener(id);
    };
  }, [spinRot, sounds]);

  const pieSize = useMemo(() => {
    return Math.max(260, Math.min(420, width - 48));
  }, [width]);

  const cx = pieSize / 2;
  const cy = pieSize / 2;
  const rOuter = pieSize * 0.47;
  const rInner = pieSize * 0.18;
  // Stack the three slice marks as a true vertical column centered
  // on the slice's centroid (so *every* slice reads letter-on-top,
  // word-in-middle, glyph-at-bottom in screen space — not along the
  // radial, which collapses horizontal slices like Underwater onto
  // one line).
  const rCentroid = (rOuter + rInner) / 2;
  const vGap = pieSize * 0.075;

  const perSlice = 360 / SALIHUB_GAMES.length;
  const sliceOffset = -perSlice / 2;

  const selectedGame = useMemo(
    () => SALIHUB_GAMES.find((g) => g.slug === selectedSlug) ?? null,
    [selectedSlug],
  );

  // Pulse animation for the selected pie slice — gentle "breathe"
  // so writers see which game their top-right descriptor ties to
  // even when the descriptor is closed or scrolled past. Driven by
  // a shared Animated.Value looping on a 1.2s sine. useNativeDriver
  // is false because we interpolate SVG strokeWidth / fillOpacity.
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [pulse]);
  const pulseStrokeWidth = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [4, 8],
  });
  const pulseOpacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 0.95],
  });

  // Tapping a slice ALWAYS surfaces its descriptor. All games are
  // pickable at every tier — descriptors are the interest test.
  const handleSlicePress = useCallback((g: SaliGame) => {
    setSelectedSlug((prev) => (prev === g.slug ? null : g.slug));
  }, []);

  const handleCloseDescriptor = useCallback(() => {
    setSelectedSlug(null);
  }, []);

  // Open an already-picked game. Picked = permanent, so this is
  // the only Play entry from this screen.
  const openPickedGame = useCallback((slug: string) => {
    router.push(`/salihub/${slug}` as any);
  }, []);

  // Locking a pick is permanent. Confirm with the writer before
  // committing, then write to AsyncStorage via the picks hook.
  const confirmLockIn = useCallback(
    (g: SaliGame) => {
      Alert.alert(
        t("salihub.lockInTitle"),
        t("salihub.lockInBody", {
          title: g.title,
          index: picksApi.picks.length + 1,
          total: picksApi.slotCount,
        }),
        [
          { text: t("common.cancel"), style: "cancel" },
          {
            text: t("salihub.lockIn"),
            style: "default",
            onPress: () => {
              picksApi.lockIn(g.slug);
              setSelectedSlug(null);
            },
          },
        ],
      );
    },
    [picksApi, t],
  );

  // ------------------------------------------------------------
  // Spin-to-pick: choose a random unpicked game, animate the wheel
  // through ~12 full turns with a cubic-out slowdown, land its
  // slice under the top marker, auto lock-in, show result card.
  // ------------------------------------------------------------
  const unpickedGames = useMemo(
    () => SALIHUB_GAMES.filter((g) => !picksApi.isPicked(g.slug)),
    [picksApi],
  );
  const slotsRemaining = picksApi.slotCount - picksApi.picks.length;
  const canSpin = slotsRemaining > 0 && unpickedGames.length > 0;

  const startSpin = useCallback(() => {
    if (!canSpin || spinPhase === "spinning") return;
    // Dismiss any open descriptor so the wheel is free of overlays
    setSelectedSlug(null);
    setLandedSlug(null);
    setSpinPhase("spinning");

    // Pick a random target from the current unpicked pool.
    const target = unpickedGames[Math.floor(Math.random() * unpickedGames.length)];
    const targetIndex = SALIHUB_GAMES.findIndex((g) => g.slug === target.slug);

    // Offset to put the target slice center under the top marker.
    // Slice i's centre lives at `i * perSlice` degrees clockwise
    // from 12 o'clock. Rotating the wheel by `-i * perSlice` lands
    // it on top.
    const targetOffset = ((-targetIndex * perSlice) % 360 + 360) % 360;

    // Compose the final rotation: keep current (which should be 0
    // outside a spin), add ~12 full turns, then the delta needed to
    // land the target under the marker.
    const current = spinRotValueRef.current;
    const currentMod = ((current % 360) + 360) % 360;
    let delta = targetOffset - currentMod;
    if (delta < 0) delta += 360;
    const totalTurns = 12;
    const endValue = current + totalTurns * 360 + delta;

    Animated.timing(spinRot, {
      toValue: endValue,
      duration: 5600,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;
      setLandedSlug(target.slug);
      // IMPORTANT: no auto-lock here. The writer gets to decide —
      // the result card offers "Lock in" or "Spin again" so an
      // unloved landing never gets committed by accident.
      setSpinPhase("landed");
      // Celebratory chime once the wheel settles.
      sounds.play("landed");
      // Satisfying thunk in the hand as the slice locks under the
      // marker. Guarded for web and failures so a flaky engine
      // never breaks the spin.
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        ).catch(() => {});
      }
    });
  }, [canSpin, spinPhase, unpickedGames, perSlice, spinRot, sounds]);

  // Snap the wheel back to 0 before the next spin / return to
  // browse. We animate the snap quickly so it feels intentional
  // but doesn't delay the writer.
  const snapWheelHome = useCallback(() => {
    const current = spinRotValueRef.current;
    const remainder = current - Math.floor(current / 360) * 360;
    // Rotate forward to the next multiple of 360 so the motion
    // always moves in the same direction as the spin.
    const forwardTarget = current + (360 - remainder);
    Animated.timing(spinRot, {
      toValue: forwardTarget,
      duration: 350,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      // Reset the stored degrees to 0 so arithmetic stays sane.
      spinRot.setValue(0);
    });
  }, [spinRot]);

  const handleSpinAgain = useCallback(() => {
    // Writer rejected the current landing — bump the streak count
    // and record the slug so the ticker under the wheel shows what
    // they passed on.
    setRejectedCount((n) => n + 1);
    if (landedSlug) {
      setRejectedHistory((prev) => {
        // Avoid duplicates if the same slug lands twice in a row.
        const next = prev.filter((s) => s !== landedSlug);
        next.push(landedSlug);
        // Cap the stored history at 8 — the ticker only shows 3,
        // but keep a cushion so a short run of repeats doesn't
        // empty the tail.
        return next.slice(-8);
      });
    }
    setSpinPhase("idle");
    setLandedSlug(null);
    snapWheelHome();
    // Give the snap a beat before firing the new spin so writers
    // register that the wheel reset.
    setTimeout(() => {
      startSpin();
    }, 420);
  }, [landedSlug, snapWheelHome, startSpin]);

  // Commit the currently-landed slug. If more slots remain we
  // stay on the screen with the result card dismissed; if this
  // was the final slot we also snap the wheel home so the next
  // visit opens clean.
  const handleLockLanded = useCallback(() => {
    if (!landedSlug) return;
    const lockedGame = SALIHUB_GAMES.find((g) => g.slug === landedSlug);
    void picksApi.lockIn(landedSlug);
    setLandedSlug(null);
    setSpinPhase("idle");
    // Fresh streak + history for the next pick cycle.
    setRejectedCount(0);
    setRejectedHistory([]);
    snapWheelHome();
    // Fire the confetti burst over the whole screen. The accent
    // is captured here so the colour still matches even after the
    // state resets below.
    if (lockedGame) {
      setConfettiAccent(lockedGame.accent);
      setShowConfetti(true);
    }
  }, [landedSlug, picksApi, snapWheelHome]);

  const handleDismissResult = useCallback(() => {
    setSpinPhase("idle");
    setLandedSlug(null);
    // Writer walked away from the wheel; reset streak + history
    // so the next time they come back it doesn't feel stale.
    setRejectedCount(0);
    setRejectedHistory([]);
    snapWheelHome();
  }, [snapWheelHome]);

  // When a writer taps an empty slot while a slice is selected,
  // route through the confirm flow. Taps on filled slots just open
  // that game. No tier gate — every game is pickable.
  const handleSlotPress = useCallback(
    (slotIndex: number) => {
      const filledSlug = picksApi.picks[slotIndex];
      if (filledSlug) {
        openPickedGame(filledSlug);
        return;
      }
      if (!selectedGame) {
        Alert.alert(
          t("salihub.pickSliceFirstTitle"),
          t("salihub.pickSliceFirstBody"),
        );
        return;
      }
      if (picksApi.isPicked(selectedGame.slug)) {
        Alert.alert(
          t("salihub.alreadyPickedTitle"),
          t("salihub.alreadyPickedBody", { title: selectedGame.title }),
        );
        return;
      }
      confirmLockIn(selectedGame);
    },
    [picksApi, selectedGame, openPickedGame, confirmLockIn, t],
  );

  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: "SALIHUB",
          headerStyle: { backgroundColor: colors.surface },
          headerTitleStyle: { color: colors.onSurface, fontWeight: "800" },
          headerTintColor: colors.brandPrimary,
        }}
      />

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false },
        )}
        onLayout={(e) => setScrollViewportH(e.nativeEvent.layout.height)}
        onContentSizeChange={(_w, h) => setScrollContentH(h)}
      >
        {/* Hero copy — short intro; the full rules sit in their
            own card below so writers can read them at a glance
            instead of parsing a wall of text. */}
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>DOWNTIME · DOODLES</Text>
          <Text style={styles.title}>Seven games, one per letter</Text>
          <Text style={styles.subtitle}>
            A pocket of low-stakes play for the gaps between
            paragraphs. Pick the doodles that speak to you —
            browse the summaries or let the wheel decide.
          </Text>
        </View>

        {/* How picks work — rules card. Blueprint = 2, +1 per paid
            tier, permanent. Written in short rows so the eye can
            jump from number to label without parsing prose. */}
        <View style={styles.rulesCard} testID="salihub-rules">
          <View style={styles.rulesHeaderRow}>
            <Feather name="info" size={12} color={colors.brandPrimary} />
            <Text style={styles.rulesHeader}>How picks work</Text>
          </View>
          <View style={styles.rulesGrid}>
            <RuleRow count="2" label="at V.1 Blueprint" active={picksApi.slotCount >= 2} />
            <RuleRow count="+1" label="at Author" active={picksApi.slotCount >= 3} />
            <RuleRow count="+1" label="at Studio" active={picksApi.slotCount >= 4} />
            <RuleRow count="+1" label="at Carpet" active={picksApi.slotCount >= 5} />
          </View>
          <View style={styles.rulesFootRow}>
            <Feather name="lock" size={10} color={colors.muted} />
            <Text style={styles.rulesFootText}>
              Every pick is permanent — you can&apos;t swap a doodle
              out once a slot is filled.
            </Text>
          </View>
          <View style={styles.rulesFootRow}>
            <Feather name="zap" size={10} color={colors.muted} />
            <Text style={styles.rulesFootText}>
              Two ways to pick: tap a slice to read its summary,
              or spin the wheel to let fate pick for you.
            </Text>
          </View>
        </View>

        {/* Pie wheel + top-right descriptor popup */}
        <View style={styles.wheelWrap} testID="salihub-wheel">
          <View style={{ width: pieSize, height: pieSize + 28 }}>
            {/* Top marker — fixed triangle that the pegs tick past
                as the wheel spins. Lives outside the rotating group
                so it stays glued to 12 o'clock. */}
            <View
              pointerEvents="none"
              style={[
                styles.wheelMarker,
                { left: pieSize / 2 - 14 },
              ]}
            >
              <Svg width={28} height={28} viewBox="0 0 28 28">
                <Path
                  d="M 2 0 L 26 0 L 14 24 Z"
                  fill={colors.brandPrimary}
                  stroke={colors.surface}
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
              </Svg>
            </View>

            {/* Rotating wheel group */}
            <Animated.View
              style={[
                styles.rotatingWheel,
                {
                  width: pieSize,
                  height: pieSize,
                  top: 20,
                  transform: [
                    {
                      rotate: spinRot.interpolate({
                        inputRange: [0, 360],
                        outputRange: ["0deg", "360deg"],
                        extrapolate: "extend",
                      }),
                    },
                  ],
                },
              ]}
            >
              <Svg
                width={pieSize}
                height={pieSize}
                viewBox={`0 0 ${pieSize} ${pieSize}`}
                style={StyleSheet.absoluteFill}
              >
                <Defs>{/* no gradients — keep it flat & print-like */}</Defs>

                {SALIHUB_GAMES.map((g, i) => {
                  const picked = picksApi.isPicked(g.slug);
                  const isSelected = selectedSlug === g.slug;
                  const isLanded = landedSlug === g.slug;
                  const start = sliceOffset + i * perSlice;
                  const end = start + perSlice;
                  const mid = start + perSlice / 2;
                  const d = slicePath(cx, cy, rOuter, rInner, start, end);
                  const centroidP = polar(cx, cy, rCentroid, mid);
                  const labelP = centroidP;
                  const glyphP = { x: centroidP.x, y: centroidP.y + vGap };
                  const letterP = { x: centroidP.x, y: centroidP.y - vGap };
                  const highlight = isSelected || isLanded;
                  return (
                    <G key={g.slug}>
                      <Path
                        d={d}
                        fill={g.accent}
                        fillOpacity={highlight ? 1 : picked ? 1 : 0.95}
                        stroke={highlight ? colors.brandPrimary : colors.surface}
                        strokeWidth={highlight ? 4 : 2}
                        {...(Platform.OS !== "web" && spinPhase === "idle"
                          ? { onPress: () => handleSlicePress(g) }
                          : {})}
                        testID={`salihub-slice-${g.slug}`}
                      />
                      {/* Pulsing outline — selected or landed slice. */}
                      {highlight ? (
                        <AnimatedPath
                          d={d}
                          fill="none"
                          stroke={colors.brandPrimary}
                          strokeWidth={pulseStrokeWidth}
                          strokeOpacity={pulseOpacity}
                        />
                      ) : null}
                      {/* Letter badge near rim */}
                      <SvgText
                        x={letterP.x}
                        y={letterP.y + 7}
                        fill="#fff"
                        fontSize={pieSize * 0.08}
                        fontWeight="900"
                        textAnchor="middle"
                        pointerEvents="none"
                      >
                        {g.letter}
                      </SvgText>
                      {/* Theme glyph mid-radius */}
                      <SvgText
                        x={glyphP.x}
                        y={glyphP.y + (pieSize * 0.045) / 2}
                        fill="#fff"
                        fillOpacity={0.75}
                        fontSize={pieSize * 0.045}
                        fontWeight="700"
                        textAnchor="middle"
                        pointerEvents="none"
                      >
                        {g.glyph}
                      </SvgText>
                      {/* Title label */}
                      <SvgText
                        x={labelP.x}
                        y={labelP.y + (pieSize * 0.028) / 2}
                        fill="#fff"
                        fillOpacity={0.95}
                        fontSize={pieSize * 0.028}
                        fontWeight="700"
                        textAnchor="middle"
                        pointerEvents="none"
                      >
                        {g.title.toUpperCase()}
                      </SvgText>
                    </G>
                  );
                })}

                {/* Pegs — one per slice boundary, sitting on the
                    outer rim so they visually tick past the top
                    marker as the wheel rotates. 7 slices = 7
                    boundaries. */}
                {SALIHUB_GAMES.map((g, i) => {
                  const boundary = sliceOffset + i * perSlice;
                  const pegP = polar(cx, cy, rOuter + 2, boundary);
                  return (
                    <Circle
                      key={`peg-${g.slug}`}
                      cx={pegP.x}
                      cy={pegP.y}
                      r={pieSize * 0.014}
                      fill={colors.onSurface}
                      stroke={colors.surface}
                      strokeWidth={1}
                    />
                  );
                })}

                {/* Hub disc — no text here anymore (text lives in
                    the fixed overlay below so it doesn't rotate). */}
                <Circle
                  cx={cx}
                  cy={cy}
                  r={rInner * 0.95}
                  fill={colors.surface}
                  stroke={colors.border}
                  strokeWidth={1}
                />
              </Svg>
            </Animated.View>

            {/* Fixed hub label — never rotates. Shows pick progress
                during idle / spinning and the landed title once a
                spin settles. */}
            <View
              pointerEvents="none"
              style={[
                styles.hubOverlay,
                {
                  left: cx - rInner * 0.9,
                  top: cy - rInner * 0.9 + 20,
                  width: rInner * 1.8,
                  height: rInner * 1.8,
                },
              ]}
            >
              {spinPhase === "spinning" ? (
                <>
                  <Text style={styles.hubSpinning}>SPIN</Text>
                  <Text style={styles.hubCaption}>…</Text>
                </>
              ) : (
                <>
                  <Text
                    style={[
                      styles.hubBig,
                      { fontSize: pieSize * 0.11 },
                    ]}
                  >
                    {picksApi.picks.length}/{picksApi.slotCount}
                  </Text>
                  <Text style={styles.hubCaption}>PICKED</Text>
                </>
              )}
            </View>

            {/* Web tap overlay — react-native-svg Path onPress isn't
                wired to DOM events on web. Disabled during spin. */}
            {Platform.OS === "web" && spinPhase === "idle"
              ? SALIHUB_GAMES.map((g, i) => {
                  const start = sliceOffset + i * perSlice;
                  const mid = start + perSlice / 2;
                  const hitP = polar(cx, cy, (rOuter + rInner) / 2, mid);
                  const hitSize = Math.min(72, pieSize * 0.22);
                  return (
                    <TouchableOpacity
                      key={`tap-${g.slug}`}
                      accessibilityLabel={`${g.title} — open descriptor`}
                      testID={`salihub-slice-tap-${g.slug}`}
                      onPress={() => handleSlicePress(g)}
                      style={{
                        position: "absolute",
                        left: hitP.x - hitSize / 2,
                        top: hitP.y - hitSize / 2 + 20,
                        width: hitSize,
                        height: hitSize,
                        borderRadius: hitSize / 2,
                      }}
                    />
                  );
                })
              : null}

            {/* Descriptor rendered at page top-right now (see
                outside ScrollView, below) so it never obscures the
                wheel on open. */}
          </View>
        </View>

        {/* Spin-to-pick controls — primary way to randomize, sits
            right under the wheel so writers can't miss it. Hidden
            once all slots are locked. */}
        {canSpin ? (
          <View style={styles.spinBlock} testID="salihub-spin-block">
            <Pressable
              onPress={startSpin}
              disabled={spinPhase === "spinning"}
              style={({ pressed }) => [
                styles.spinButton,
                {
                  opacity: spinPhase === "spinning" ? 0.6 : pressed ? 0.85 : 1,
                },
              ]}
              testID="salihub-spin-button"
              accessibilityLabel="Spin the wheel to pick a random game"
            >
              <Feather
                name={spinPhase === "spinning" ? "loader" : "refresh-cw"}
                size={16}
                color="#fff"
              />
              <Text style={styles.spinButtonText}>
                {spinPhase === "spinning"
                  ? t("salihub.spinning")
                  : picksApi.picks.length === 0
                    ? t("salihub.spinToPick")
                    : t("salihub.spinAgain")}
              </Text>
            </Pressable>
            <Text style={styles.spinHint}>
              {slotsRemaining > 1
                ? t("salihub.spinHintPlural", { count: slotsRemaining })
                : t("salihub.spinHintLast")}
            </Text>
          </View>
        ) : null}

        {/* Elite Debrief card — single surface for the L10-L12
            Elite Level Unlock (per-game $2.50 or $12.25 bundle)
            and, for writers under 7 slots, the tier-agnostic slot
            top-up ($4.25 each). Always visible so writers know the
            top of the ladder exists even before they reach L9.
            A pulsing dot appears when the writer owns ELU unlocks
            for games they haven't yet slotted — "you paid for Elite
            on this game, go pick it so you can play it." */}
        <Pressable
          onPress={() => setDebriefOpen(true)}
          style={({ pressed }) => [
            styles.debriefCard,
            { opacity: pressed ? 0.92 : 1 },
          ]}
          testID="salihub-debrief-open"
        >
          <View style={styles.debriefIconWrap}>
            <Feather name="award" size={20} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.debriefTitle}>
              {elu.unlocks.length === 7
                ? "Elite · all unlocked"
                : elu.unlocks.length > 0
                  ? `Elite · ${elu.unlocks.length}/7 unlocked`
                  : "Open SALIHUB Debrief"}
            </Text>
            <Text style={styles.debriefBody}>
              {unusedEluCount > 0
                ? `${unusedEluCount} Elite unlock${unusedEluCount === 1 ? "" : "s"} waiting — pick to play`
                : elu.unlocks.length === 7
                  ? "L10-L12 open across every game. Tap to review."
                  : "Unlock L10-L12 or top up pick slots — one tap."}
            </Text>
          </View>
          {unusedEluCount > 0 ? (
            <View style={styles.debriefBadgeWrap} pointerEvents="none">
              <PulsingDot
                color={colors.brandPrimary}
                size={10}
                testID="salihub-debrief-badge"
              />
            </View>
          ) : null}
          <Feather name="chevron-right" size={18} color={colors.muted} />
        </Pressable>

        {/* Spin History Ticker — the last three rejected landings,
            rendered as faded chips so writers can see what they
            just passed on. Only visible when a streak exists. */}
        {rejectedHistory.length > 0 ? (
          <View style={styles.tickerBlock} testID="salihub-spin-history">
            <View style={styles.tickerHeaderRow}>
              <Feather name="rotate-ccw" size={10} color={colors.muted} />
              <Text style={styles.tickerHeader}>{t("salihub.passedOn")}</Text>
            </View>
            <View style={styles.tickerRow}>
              {rejectedHistory.slice(-3).map((slug, idx, arr) => {
                const game = SALIHUB_GAMES.find((g) => g.slug === slug);
                if (!game) return null;
                // Oldest-first visual order (reading left → right)
                // so the most recent reject sits closest to the
                // spin button where the eye is.
                const isMostRecent = idx === arr.length - 1;
                return (
                  <View
                    key={`${slug}-${idx}`}
                    style={[
                      styles.tickerChip,
                      {
                        borderColor: game.accent,
                        backgroundColor: isMostRecent
                          ? game.accentSoft
                          : colors.surface,
                        opacity: isMostRecent ? 0.95 : 0.55,
                      },
                    ]}
                    testID={`salihub-history-${slug}`}
                  >
                    <Text
                      style={[styles.tickerLetter, { color: game.accent }]}
                    >
                      {game.letter}
                    </Text>
                    <Text
                      style={[styles.tickerTitle, { color: game.accent }]}
                      numberOfLines={1}
                    >
                      {game.title}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Pick slots row — N slots = 2 + tierRank. Filled slots
            open the game on tap; empty slots complete the pick
            flow when a slice is currently selected. */}
        <View style={styles.slotsWrap} testID="salihub-slots">
          <View style={styles.slotsHeaderRow}>
            <Text style={styles.slotsHeader}>
              {t("salihub.slotsHeader", {
                current: picksApi.picks.length,
                total: picksApi.slotCount,
              })}
            </Text>
            <Text style={styles.slotsHint}>
              {picksApi.picks.length >= picksApi.slotCount
                ? t("salihub.slotsHintFull")
                : selectedGame
                  ? t("salihub.slotsHintPending", { title: selectedGame.title })
                  : t("salihub.slotsHintEmpty")}
            </Text>
          </View>

          <View style={styles.slotsRow}>
            {Array.from({ length: picksApi.slotCount }).map((_, idx) => {
              const filledSlug = picksApi.picks[idx];
              const filledGame = filledSlug
                ? SALIHUB_GAMES.find((g) => g.slug === filledSlug) ?? null
                : null;
              return (
                <PickSlot
                  key={`slot-${idx}`}
                  index={idx}
                  game={filledGame}
                  armedForSlice={
                    !filledGame &&
                    selectedGame != null &&
                    !picksApi.isPicked(selectedGame.slug) &&
                    picksApi.picks.length < picksApi.slotCount
                  }
                  onPress={() => handleSlotPress(idx)}
                />
              );
            })}
          </View>

          {/* Future slot preview — not "locked" games, just empty
              slot boxes waiting for a higher tier to open them. */}
          {picksApi.slotCount < SALIHUB_GAMES.length ? (
            <View style={styles.futureRow}>
              {Array.from({
                length: SALIHUB_GAMES.length - picksApi.slotCount,
              }).map((_, i) => (
                <View key={`ghost-${i}`} style={styles.futureGhost}>
                  <Feather name="plus" size={10} color={colors.muted} />
                </View>
              ))}
              <Text style={styles.futureHint}>
                +1 slot opens at each paid tier
              </Text>
            </View>
          ) : null}
        </View>

        {/* Global forgiveness — one dial that fans out to every
            SALIHUB game. Per-game overrides live on each game's
            own start screen; flipping this re-syncs them all. */}
        <View style={styles.forgivenessBlock} testID="salihub-forgiveness">
          <View style={styles.forgivenessHeaderRow}>
            <Feather name="heart" size={12} color={colors.brandPrimary} />
            <Text style={styles.forgivenessHeader}>
              Forgiveness · every game
            </Text>
          </View>
          <ForgivenessToggle
            mode={forgivenessApi.mode}
            onChange={(m) => {
              void forgivenessApi.setAll(m);
            }}
            hint="High gives 3 lives with a brief grace window after each crash. Low is one life; a crash ends the run. Flip a single game from its start screen if you want it to stand out."
            testID="salihub-forgiveness-toggle"
          />
        </View>

        {/* Legend chips — every doodle is pickable; the chip just
            highlights which ones are already locked into a slot. */}
        <View style={styles.legend} testID="salihub-legend">
          {SALIHUB_GAMES.map((g) => {
            const picked = picksApi.isPicked(g.slug);
            return (
              <View
                key={g.slug}
                style={[
                  styles.legendChip,
                  {
                    borderColor: g.accent,
                    backgroundColor: picked ? g.accentSoft : colors.surface,
                  },
                ]}
              >
                <View
                  style={[
                    styles.legendDot,
                    { backgroundColor: g.accent },
                  ]}
                />
                <Text
                  style={[styles.legendLetter, { color: g.accent }]}
                >
                  {g.letter}
                </Text>
                <Text
                  style={[
                    styles.legendTitle,
                    { color: picked ? g.accent : colors.onSurface },
                  ]}
                  numberOfLines={1}
                >
                  {g.title}
                </Text>
                {picked ? (
                  <Feather name="check-circle" size={10} color={g.accent} />
                ) : null}
              </View>
            );
          })}
        </View>

        <View style={styles.footerCopy}>
          <Text style={styles.footerText}>
            Every doodle is pickable at every tier — pick the ones
            whose descriptions speak to you. Picks are permanent;
            each paid tier opens one more slot on top of the ones
            you&apos;ve already locked in.
          </Text>
        </View>
      </ScrollView>

      {/* Thick right-rail scrollbar — mirrors a desktop-style
          gutter so writers can see at a glance how far they are
          down the hub and scrub via drag. Draws above the
          ScrollView but below the full-screen overlays
          (descriptor, spin result, confetti). */}
      {barOverflows ? (
        <Pressable
          ref={trackRef}
          style={styles.scrollbarTrack}
          onLayout={measureTrack}
          onPress={(e) => handleTrackTap(e.nativeEvent.pageY)}
          hitSlop={{ left: 10, right: 6, top: 0, bottom: 0 }}
          testID="salihub-scrollbar"
        >
          <Animated.View
            style={[
              styles.scrollbarThumb,
              {
                height: thumbH,
                transform: [{ translateY: thumbTranslateY }],
              },
            ]}
            {...scrollbarPan.panHandlers}
          >
            {/* Grip dots — visually read as a grabbable handle. */}
            <View style={styles.scrollbarGrip} />
            <View style={styles.scrollbarGrip} />
            <View style={styles.scrollbarGrip} />
          </Animated.View>
        </Pressable>
      ) : null}

      {/* Global top-right descriptor overlay — sits outside the
          ScrollView so it stays pinned to the corner of the screen
          and never obscures the carousel on open. */}
      {selectedGame && spinPhase === "idle" ? (
        <View
          pointerEvents="box-none"
          style={styles.descriptorOverlay}
        >
          <DescriptorCard
            game={selectedGame}
            picked={picksApi.isPicked(selectedGame.slug)}
            canPick={picksApi.canPick(selectedGame.slug)}
            slotsFull={picksApi.picks.length >= picksApi.slotCount}
            pieSize={pieSize}
            onClose={handleCloseDescriptor}
            onOpen={() => openPickedGame(selectedGame.slug)}
            onLockIn={() => confirmLockIn(selectedGame)}
          />
        </View>
      ) : null}

      {/* Spin result overlay — appears once a spin settles. Writer
          chooses to commit the landed slice or spin again. Covers
          the full screen with a translucent scrim so the decision
          is the only thing on-screen. */}
      {spinPhase === "landed" && landedSlug ? (
        <SpinResultCard
          game={SALIHUB_GAMES.find((g) => g.slug === landedSlug)!}
          picksRemainingAfterLock={Math.max(
            0,
            picksApi.slotCount - picksApi.picks.length - 1,
          )}
          rejectedCount={rejectedCount}
          onLockIn={handleLockLanded}
          onSpinAgain={handleSpinAgain}
          onDismiss={handleDismissResult}
        />
      ) : null}

      {/* Confetti burst — one-shot celebration overlay fired on
          lock-in. Uses the locked game's accent plus a warm white
          and a bright gold so the burst pops against any slice
          colour. Non-interactive. */}
      {showConfetti && confettiAccent ? (
        <ConfettiBurst
          colors={[confettiAccent, "#ffffff", "#f8d35a", "#ff8fb0"]}
          count={48}
          duration={1600}
          onComplete={() => {
            setShowConfetti(false);
            setConfettiAccent(null);
          }}
          testID="salihub-confetti"
        />
      ) : null}

      {/* SALIHUB Debrief — ELU + ASG purchase surface. */}
      <EliteDebriefModal
        visible={debriefOpen}
        onClose={() => setDebriefOpen(false)}
        slotCount={picksApi.slotCount}
        pickedSlugs={picksApi.picks}
      />
    </SafeAreaView>
  );
}

// -----------------------------------------------------------------
// RuleRow — one bullet of the "How picks work" card.
// -----------------------------------------------------------------
function RuleRow({
  count,
  label,
  active,
}: {
  count: string;
  label: string;
  active: boolean;
}) {
  return (
    <View style={styles.ruleRow}>
      <View
        style={[
          styles.ruleCountChip,
          {
            backgroundColor: active
              ? colors.brandPrimary
              : colors.surfaceSecondary,
            borderColor: active ? colors.brandPrimary : colors.border,
          },
        ]}
      >
        <Text
          style={[
            styles.ruleCountText,
            { color: active ? "#fff" : colors.muted },
          ]}
        >
          {count}
        </Text>
      </View>
      <Text
        style={[
          styles.ruleLabel,
          { color: active ? colors.onSurface : colors.muted },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

// -----------------------------------------------------------------
// SpinResultCard — modal-style card shown after the wheel settles.
// Two primary actions: commit the landing, or spin again for a
// different one. A tertiary ✕ dismisses without committing.
// -----------------------------------------------------------------
type SpinResultCardProps = {
  game: SaliGame;
  // How many picks the writer would have left AFTER locking this
  // landing in. Used to word the "spin again" invitation.
  picksRemainingAfterLock: number;
  // How many previous landings this writer rejected in this pick
  // cycle. Zero = first spin. > 0 = show the Lucky Streak chip.
  rejectedCount: number;
  onLockIn: () => void;
  onSpinAgain: () => void;
  onDismiss: () => void;
};

function SpinResultCard({
  game,
  picksRemainingAfterLock,
  rejectedCount,
  onLockIn,
  onSpinAgain,
  onDismiss,
}: SpinResultCardProps) {
  // Simple pop-in animation so the card feels dropped into place
  // rather than hard-cut after the spin settles.
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, {
      toValue: 1,
      friction: 7,
      tension: 80,
      useNativeDriver: true,
    }).start();
  }, [pop]);
  const scale = pop.interpolate({
    inputRange: [0, 1],
    outputRange: [0.85, 1],
  });

  return (
    <View style={styles.resultScrim} pointerEvents="auto">
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onDismiss}
        accessibilityLabel="Dismiss result"
      />
      <Animated.View
        style={[
          styles.resultCard,
          {
            borderColor: game.accent,
            transform: [{ scale }],
          },
        ]}
        testID="salihub-spin-result"
      >
        <View
          style={[
            styles.resultHeader,
            { backgroundColor: game.accent },
          ]}
        >
          <View style={styles.resultEyebrowRow}>
            <Text style={styles.resultEyebrow}>THE WHEEL LANDED ON</Text>
            {rejectedCount > 0 ? (
              <View style={styles.streakChip} testID="salihub-result-streak">
                <Feather name="zap" size={10} color={game.accent} />
                <Text style={[styles.streakChipText, { color: game.accent }]}>
                  Lucky streak · {rejectedCount}{" "}
                  {rejectedCount === 1 ? "pass" : "passes"}
                </Text>
              </View>
            ) : null}
          </View>
          <View style={styles.resultTitleRow}>
            <Text style={styles.resultLetter}>{game.letter}</Text>
            <Text style={styles.resultTitle} numberOfLines={1}>
              {game.title}
            </Text>
          </View>
          <Text style={styles.resultTagline} numberOfLines={2}>
            {game.tagline}
          </Text>
        </View>

        <View style={styles.resultBody}>
          <Text style={styles.resultHero} numberOfLines={5}>
            {game.hero}
          </Text>

          <View style={styles.resultActions}>
            <Pressable
              onPress={onLockIn}
              style={({ pressed }) => [
                styles.resultBtn,
                styles.resultBtnPrimary,
                {
                  backgroundColor: game.accent,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
              testID="salihub-result-lock"
              accessibilityLabel={`Lock in ${game.title}`}
            >
              <Feather name="bookmark" size={14} color="#fff" />
              <Text style={styles.resultBtnPrimaryText}>
                Lock this in
              </Text>
            </Pressable>

            <Pressable
              onPress={onSpinAgain}
              style={({ pressed }) => [
                styles.resultBtn,
                styles.resultBtnSecondary,
                { opacity: pressed ? 0.75 : 1 },
              ]}
              testID="salihub-result-respin"
              accessibilityLabel="Spin the wheel again"
            >
              <Feather
                name="refresh-cw"
                size={14}
                color={colors.brandPrimary}
              />
              <Text style={styles.resultBtnSecondaryText}>
                Spin again
              </Text>
            </Pressable>
          </View>

          <Text style={styles.resultFoot}>
            {picksRemainingAfterLock > 0
              ? `Lock this in and you'll still have ${picksRemainingAfterLock} pick${picksRemainingAfterLock === 1 ? "" : "s"} to make — or spin again for a different doodle.`
              : "This would be your final pick. Make sure it's the one you want — or spin again."}
          </Text>
        </View>

        <TouchableOpacity
          onPress={onDismiss}
          style={styles.resultClose}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Close without picking"
          testID="salihub-result-close"
        >
          <Feather name="x" size={14} color="#fff" />
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

// -----------------------------------------------------------------
// Descriptor popup — anchors to the top-right of the wheel bounds.
// Two taps dismiss it: the ✕ or the slice that opened it.
// -----------------------------------------------------------------
type DescriptorCardProps = {
  game: SaliGame;
  picked: boolean;
  canPick: boolean;
  slotsFull: boolean;
  pieSize: number;
  onClose: () => void;
  onOpen: () => void;
  onLockIn: () => void;
};

function DescriptorCard({
  game,
  picked,
  canPick,
  slotsFull,
  pieSize,
  onClose,
  onOpen,
  onLockIn,
}: DescriptorCardProps) {
  const t = useT();
  // Card width tuned to feel attached to the wheel without
  // overflowing it horizontally. On small phones the pie itself
  // is ~260pt wide so we cap the card at 180pt.
  const cardWidth = Math.min(200, Math.max(160, pieSize * 0.55));

  // Pick the right CTA for the current state. SALIHUB is tier
  // agnostic — the "unlock" idea doesn't exist anymore; every game
  // is pickable. The only reason there wouldn't be a CTA is that
  // the writer's slot allowance is already full and this slice
  // isn't one of their picks.
  let cta: { label: string; onPress: () => void; icon: string } | null = null;
  if (picked) {
    cta = { label: t("salihub.play"), onPress: onOpen, icon: "play" };
  } else if (canPick) {
    cta = { label: t("salihub.lockIntoSlot"), onPress: onLockIn, icon: "bookmark" };
  }

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.descriptorAnchor,
        { width: cardWidth },
      ]}
      testID={`salihub-descriptor-${game.slug}`}
    >
      <View style={[styles.descriptorCard, { borderColor: game.accent }]}>
        <View style={[styles.descriptorHeader, { backgroundColor: game.accent }]}>
          <Text style={styles.descriptorLetter}>{game.letter}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.descriptorTitle} numberOfLines={1}>
              {game.title}
            </Text>
            <Text style={styles.descriptorTagline} numberOfLines={1}>
              {game.tagline}
            </Text>
          </View>
          <TouchableOpacity
            onPress={onClose}
            style={styles.descriptorClose}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="Close descriptor"
            testID="salihub-descriptor-close"
          >
            <Feather name="x" size={14} color="#fff" />
          </TouchableOpacity>
        </View>

        <View style={styles.descriptorBody}>
          {picked ? (
            <View style={styles.descriptorMetaRow}>
              <View style={styles.descriptorPickedChip}>
                <Feather name="check-circle" size={10} color={colors.success} />
                <Text style={styles.descriptorPickedText}>Picked</Text>
              </View>
            </View>
          ) : null}

          <Text style={styles.descriptorHero} numberOfLines={6}>
            {game.hero}
          </Text>

          {cta ? (
            <Pressable
              onPress={cta.onPress}
              style={({ pressed }) => [
                styles.descriptorCta,
                { backgroundColor: game.accent, opacity: pressed ? 0.8 : 1 },
              ]}
              testID="salihub-descriptor-cta"
            >
              <Feather name={cta.icon as any} size={12} color="#fff" />
              <Text style={styles.descriptorCtaText}>{cta.label}</Text>
            </Pressable>
          ) : slotsFull ? (
            <Text style={styles.descriptorInfoLine}>
              {t("salihub.slotsFullInfo")}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

// -----------------------------------------------------------------
// Pick slot tab — filled slots play; empty slots lock-in on tap.
// -----------------------------------------------------------------
type PickSlotProps = {
  index: number;
  game: SaliGame | null;
  armedForSlice: boolean;
  onPress: () => void;
};

function PickSlot({ index, game, armedForSlice, onPress }: PickSlotProps) {
  const t = useT();
  if (game) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.slot,
          styles.slotFilled,
          {
            borderColor: game.accent,
            backgroundColor: game.accentSoft,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
        testID={`salihub-slot-${index}`}
        accessibilityLabel={`Slot ${index + 1}: ${game.title}, tap to play`}
      >
        <Text style={[styles.slotNumber, { color: game.accent }]}>
          #{index + 1}
        </Text>
        <Text style={[styles.slotLetter, { color: game.accent }]}>
          {game.letter}
        </Text>
        <Text
          style={[styles.slotTitle, { color: game.accent }]}
          numberOfLines={1}
        >
          {game.title}
        </Text>
        <View style={styles.slotPlayBadge}>
          <Feather name="play" size={10} color={game.accent} />
        </View>
      </Pressable>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.slot,
        styles.slotEmpty,
        armedForSlice && styles.slotArmed,
        { opacity: pressed ? 0.8 : 1 },
      ]}
      testID={`salihub-slot-${index}`}
      accessibilityLabel={`Slot ${index + 1}, empty`}
    >
      <Text style={styles.slotNumber}>#{index + 1}</Text>
      <Feather
        name={armedForSlice ? "plus-circle" : "circle"}
        size={18}
        color={armedForSlice ? colors.brandPrimary : colors.muted}
      />
      <Text
        style={[
          styles.slotTitle,
          { color: armedForSlice ? colors.brandPrimary : colors.muted },
        ]}
        numberOfLines={1}
      >
        {armedForSlice ? t("salihub.tapToLock") : t("salihub.slotEmpty")}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  body: {
    paddingBottom: 32,
    // Keep content clear of the right-rail scrollbar so long lines
    // (e.g. slice names, rule copy) never slide underneath the thumb.
    paddingRight: 28,
  },
  // ---- Right-rail chunky scrollbar ---------------------------------
  scrollbarTrack: {
    position: "absolute",
    top: 0,
    bottom: 0,
    right: 4,
    width: 20,
    borderRadius: 10,
    backgroundColor: "rgba(234,88,12,0.22)",
    borderWidth: 1.5,
    borderColor: "rgba(234,88,12,0.45)",
    // Sits above the ScrollView content but below full-screen
    // overlays; descriptorOverlay / SpinResultCard mount later in
    // the tree so they naturally paint on top.
    zIndex: 5,
    // Web: block text selection so a mouse drag on the thumb doesn't
    // leave a Range selection behind — RNW's responder system
    // terminates the next PanResponder gesture on `selectionchange`.
    userSelect: "none",
  },
  scrollbarThumb: {
    position: "absolute",
    left: 2,
    right: 2,
    borderRadius: 9,
    backgroundColor: "#EA580C",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    // A subtle stroke keeps the thumb legible on both the light
    // card background and the darker rules panel behind it.
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.45)",
    // iOS shadow + Android elevation for a lifted, grabbable feel.
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.28,
    shadowRadius: 3,
    elevation: 3,
  },
  scrollbarGrip: {
    width: 7,
    height: 2,
    borderRadius: 1,
    backgroundColor: "rgba(255,255,255,0.9)",
  },
  hero: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 6,
    gap: 6,
  },
  eyebrow: {
    color: colors.brandPrimary,
    fontSize: 11,
    letterSpacing: 1.6,
    fontWeight: "800",
  },
  title: {
    color: colors.onSurface,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 2,
  },
  wheelWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 20,
  },

  // Descriptor popup — anchored at top-right of the wheel box.
  // Right inset clears the scrollbar track (right: 4 + width: 20 = 24)
  // plus a 6-pixel breathing gap so the card never sits on the thumb.
  descriptorOverlay: {
    position: "absolute",
    top: 8,
    right: 30,
    // leave the body tap-through; only the card itself catches taps
  },
  descriptorAnchor: {
    // Width now capped relative to the viewport; see DescriptorCard
    // consumer which measures via Dimensions on mount.
    zIndex: 10,
  },
  descriptorCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 2,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  descriptorHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  descriptorLetter: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "900",
    width: 22,
    textAlign: "center",
  },
  descriptorTitle: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "800",
  },
  descriptorTagline: {
    color: "#fff",
    opacity: 0.85,
    fontSize: 10,
    fontWeight: "600",
    marginTop: 1,
  },
  descriptorClose: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "rgba(0,0,0,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  descriptorBody: {
    padding: 10,
    gap: 8,
  },
  descriptorMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  descriptorTierChip: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  descriptorTierText: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  descriptorPickedChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: colors.surfaceSecondary,
  },
  descriptorPickedText: {
    color: colors.success,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  descriptorHero: {
    color: colors.onSurface,
    fontSize: 11,
    lineHeight: 15,
  },
  descriptorCta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 8,
    borderRadius: 10,
  },
  descriptorCtaText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  descriptorInfoLine: {
    color: colors.muted,
    fontSize: 10,
    fontStyle: "italic",
    textAlign: "center",
  },

  // Pick slots row.
  slotsWrap: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 12,
    gap: 8,
  },
  slotsHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    paddingHorizontal: 4,
  },
  slotsHeader: {
    color: colors.onSurface,
    fontWeight: "800",
    fontSize: 13,
    letterSpacing: 0.2,
  },
  slotsHint: {
    color: colors.muted,
    fontSize: 11,
    maxWidth: 220,
    textAlign: "right",
  },
  slotsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  slot: {
    flexGrow: 1,
    flexBasis: 90,
    minHeight: 76,
    borderRadius: 12,
    borderWidth: 2,
    paddingHorizontal: 8,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  slotEmpty: {
    borderStyle: "dashed",
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  slotArmed: {
    borderStyle: "solid",
    borderColor: colors.brandPrimary,
    backgroundColor: colors.surface,
  },
  slotFilled: {
    borderStyle: "solid",
  },
  slotNumber: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    color: colors.muted,
  },
  slotLetter: {
    fontSize: 18,
    fontWeight: "900",
  },
  slotTitle: {
    fontSize: 11,
    fontWeight: "700",
    maxWidth: "100%",
  },
  slotPlayBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  futureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 4,
    paddingTop: 2,
  },
  futureGhost: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  futureHint: {
    marginLeft: 4,
    color: colors.muted,
    fontSize: 10,
    fontStyle: "italic",
  },

  // Global forgiveness block — sits between the picks row and the
  // legend; borrows the brandPrimary accent so it reads as a
  // cross-game "app-level" setting rather than a per-tile toggle.
  forgivenessBlock: {
    marginHorizontal: 16,
    marginTop: 14,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  forgivenessHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  forgivenessHeader: {
    color: colors.onSurface,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },

  // Legend.
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    paddingHorizontal: 20,
    paddingTop: 4,
    justifyContent: "center",
  },
  legendChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 160,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLetter: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  legendTitle: {
    fontSize: 11,
    fontWeight: "700",
    maxWidth: 70,
  },
  footerCopy: {
    paddingHorizontal: 22,
    paddingVertical: 20,
  },
  footerText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    textAlign: "center",
  },

  // ------------------------------------------------------------
  // Rules card — "How picks work" explainer.
  // ------------------------------------------------------------
  rulesCard: {
    marginHorizontal: 16,
    marginTop: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  rulesHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  rulesHeader: {
    color: colors.onSurface,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  rulesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  ruleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexGrow: 1,
    flexBasis: 140,
    paddingVertical: 2,
  },
  ruleCountChip: {
    minWidth: 32,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  ruleCountText: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.3,
  },
  ruleLabel: {
    fontSize: 12,
    fontWeight: "700",
    flexShrink: 1,
  },
  rulesFootRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  rulesFootText: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 15,
    flexShrink: 1,
  },

  // ------------------------------------------------------------
  // Wheel marker + rotation wrapper.
  // ------------------------------------------------------------
  wheelMarker: {
    position: "absolute",
    top: 0,
    zIndex: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  rotatingWheel: {
    position: "absolute",
    left: 0,
  },
  hubOverlay: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 3,
  },
  hubBig: {
    color: colors.brandPrimary,
    fontWeight: "900",
    textAlign: "center",
  },
  hubSpinning: {
    color: colors.brandPrimary,
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 2,
  },
  hubCaption: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.2,
    marginTop: 2,
  },

  // ------------------------------------------------------------
  // Spin-to-pick controls.
  // ------------------------------------------------------------
  spinBlock: {
    marginHorizontal: 16,
    marginBottom: 6,
    gap: 6,
    alignItems: "center",
  },
  spinButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: colors.brandPrimary,
    minWidth: 220,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  spinButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  spinHint: {
    color: colors.muted,
    fontSize: 11,
    textAlign: "center",
    paddingHorizontal: 20,
  },

  // ------------------------------------------------------------
  // Spin result overlay.
  // ------------------------------------------------------------
  resultScrim: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.45)",
    paddingHorizontal: 24,
    zIndex: 100,
  },
  resultCard: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 2,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  resultHeader: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 4,
  },
  resultEyebrowRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  resultEyebrow: {
    color: "#fff",
    opacity: 0.85,
    fontSize: 10,
    letterSpacing: 1.6,
    fontWeight: "900",
  },
  streakChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: "#fff",
  },
  streakChipText: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.3,
  },
  resultTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  resultLetter: {
    color: "#fff",
    fontSize: 32,
    fontWeight: "900",
    lineHeight: 36,
    width: 32,
    textAlign: "center",
  },
  resultTitle: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "900",
    flexShrink: 1,
  },
  resultTagline: {
    color: "#fff",
    opacity: 0.9,
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  resultBody: {
    padding: 16,
    gap: 14,
  },
  resultHero: {
    color: colors.onSurface,
    fontSize: 13,
    lineHeight: 18,
  },
  resultActions: {
    flexDirection: "row",
    gap: 10,
  },
  resultBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
  },
  resultBtnPrimary: {
    // backgroundColor is applied inline using the game's accent.
  },
  resultBtnPrimaryText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  resultBtnSecondary: {
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.brandPrimary,
  },
  resultBtnSecondaryText: {
    color: colors.brandPrimary,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  resultFoot: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 15,
    textAlign: "center",
  },
  resultClose: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },

  // ------------------------------------------------------------
  // Spin History Ticker — "you passed on" row under the wheel.
  // ------------------------------------------------------------
  tickerBlock: {
    marginHorizontal: 16,
    marginTop: 4,
    marginBottom: 8,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  tickerHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 4,
  },
  tickerHeader: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  tickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    flexWrap: "wrap",
  },
  tickerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 110,
  },
  tickerLetter: {
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.3,
  },
  tickerTitle: {
    fontSize: 11,
    fontWeight: "700",
    maxWidth: 70,
  },
  debriefCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    marginHorizontal: 0,
    marginTop: 4,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  debriefIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.brandPrimary,
    alignItems: "center",
    justifyContent: "center",
  },
  debriefTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: colors.onSurface,
    letterSpacing: 0.2,
  },
  debriefBody: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
  debriefBadgeWrap: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 10,
    height: 10,
  },
});
