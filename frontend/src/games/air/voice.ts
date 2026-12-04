// Air — ATC + cockpit voice bank.
// -----------------------------------------------------------------
// 16 pre-generated MP3 callouts bundled with the app, played via
// `expo-audio`. All lines were produced offline with OpenAI TTS
// (Onyx voice, mono, mp3) — see `/app/scripts/generate_air_voice.py`.
//
// Strict offline at runtime: no network calls, no synthesis, no
// streaming. Players are allocated once and reused so each cue
// fires with minimal latency.
//
// Only one line plays at a time — calling `say` while another line
// is still speaking cancels the previous one so the pilot never
// talks over herself.

import { useAudioPlayer } from "expo-audio";
import { useCallback, useMemo, useRef } from "react";

const sources = {
  l1_cleared: require("../../../assets/sounds/air/l1_cleared.mp3"),
  l1_rotate: require("../../../assets/sounds/air/l1_rotate.mp3"),
  l2_lock_coords: require("../../../assets/sounds/air/l2_lock_coords.mp3"),
  l2_coords_locked: require("../../../assets/sounds/air/l2_coords_locked.mp3"),
  l2_nav_fault: require("../../../assets/sounds/air/l2_nav_fault.mp3"),
  l3_valley: require("../../../assets/sounds/air/l3_valley.mp3"),
  l4_canyon: require("../../../assets/sounds/air/l4_canyon.mp3"),
  l5_jammer_on: require("../../../assets/sounds/air/l5_jammer_on.mp3"),
  l5_jammer_off: require("../../../assets/sounds/air/l5_jammer_off.mp3"),
  l6_bird_strike: require("../../../assets/sounds/air/l6_bird_strike.mp3"),
  l7_bandit: require("../../../assets/sounds/air/l7_bandit.mp3"),
  l8_mayday: require("../../../assets/sounds/air/l8_mayday.mp3"),
  l9_swarm: require("../../../assets/sounds/air/l9_swarm.mp3"),
  throttle_stuck: require("../../../assets/sounds/air/throttle_stuck.mp3"),
  level_clear: require("../../../assets/sounds/air/level_clear.mp3"),
  debrief_win: require("../../../assets/sounds/air/debrief_win.mp3"),
} as const;

export type AirVoiceName = keyof typeof sources;

type Player = ReturnType<typeof useAudioPlayer>;

export function useAirVoice() {
  // Allocate one player per cue. These hooks always run in the
  // same order so this complies with the Rules of Hooks even
  // though it looks like a loop over an object.
  const l1Cleared = useAudioPlayer(sources.l1_cleared);
  const l1Rotate = useAudioPlayer(sources.l1_rotate);
  const l2LockCoords = useAudioPlayer(sources.l2_lock_coords);
  const l2CoordsLocked = useAudioPlayer(sources.l2_coords_locked);
  const l2NavFault = useAudioPlayer(sources.l2_nav_fault);
  const l3Valley = useAudioPlayer(sources.l3_valley);
  const l4Canyon = useAudioPlayer(sources.l4_canyon);
  const l5JammerOn = useAudioPlayer(sources.l5_jammer_on);
  const l5JammerOff = useAudioPlayer(sources.l5_jammer_off);
  const l6BirdStrike = useAudioPlayer(sources.l6_bird_strike);
  const l7Bandit = useAudioPlayer(sources.l7_bandit);
  const l8Mayday = useAudioPlayer(sources.l8_mayday);
  const l9Swarm = useAudioPlayer(sources.l9_swarm);
  const throttleStuck = useAudioPlayer(sources.throttle_stuck);
  const levelClear = useAudioPlayer(sources.level_clear);
  const debriefWin = useAudioPlayer(sources.debrief_win);

  const players: Record<AirVoiceName, Player> = useMemo(
    () => ({
      l1_cleared: l1Cleared,
      l1_rotate: l1Rotate,
      l2_lock_coords: l2LockCoords,
      l2_coords_locked: l2CoordsLocked,
      l2_nav_fault: l2NavFault,
      l3_valley: l3Valley,
      l4_canyon: l4Canyon,
      l5_jammer_on: l5JammerOn,
      l5_jammer_off: l5JammerOff,
      l6_bird_strike: l6BirdStrike,
      l7_bandit: l7Bandit,
      l8_mayday: l8Mayday,
      l9_swarm: l9Swarm,
      throttle_stuck: throttleStuck,
      level_clear: levelClear,
      debrief_win: debriefWin,
    }),
    [
      l1Cleared,
      l1Rotate,
      l2LockCoords,
      l2CoordsLocked,
      l2NavFault,
      l3Valley,
      l4Canyon,
      l5JammerOn,
      l5JammerOff,
      l6BirdStrike,
      l7Bandit,
      l8Mayday,
      l9Swarm,
      throttleStuck,
      levelClear,
      debriefWin,
    ],
  );

  // Which cue is currently playing — so we can interrupt it.
  const activeRef = useRef<AirVoiceName | null>(null);
  // Guard against repeating the same cue more than once per run
  // when the caller opts into `once`.
  const firedRef = useRef<Set<AirVoiceName>>(new Set());

  const say = useCallback(
    (name: AirVoiceName, opts: { once?: boolean } = {}) => {
      try {
        if (opts.once && firedRef.current.has(name)) return;
        // Stop the currently-speaking cue (if any) so lines don't
        // overlap. Then rewind + play the new one.
        const prev = activeRef.current;
        if (prev && prev !== name) {
          try {
            players[prev].pause();
          } catch {
            // ignore
          }
        }
        const p = players[name];
        try {
          p.seekTo(0).catch(() => {});
        } catch {
          // ignore
        }
        p.play();
        activeRef.current = name;
        if (opts.once) firedRef.current.add(name);
      } catch {
        // audio must never block gameplay
      }
    },
    [players],
  );

  const stopAll = useCallback(() => {
    try {
      const p = activeRef.current && players[activeRef.current];
      if (p) p.pause();
    } catch {
      // ignore
    }
    activeRef.current = null;
  }, [players]);

  const resetOnce = useCallback(() => {
    firedRef.current = new Set();
  }, []);

  return useMemo(
    () => ({ say, stopAll, resetOnce }),
    [say, stopAll, resetOnce],
  );
}
