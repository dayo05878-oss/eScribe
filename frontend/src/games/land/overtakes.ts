// Land — overtake telemetry for Level 11 "The Grudge".
// -----------------------------------------------------------------
// A rolling FIFO (capacity 5) of the player's most recent overtakes
// across the current session's race. Each entry snapshots the
// player's lateral position, the rival's lateral position at the
// moment of "approach commit" (y >= 0.5), and the player's throttle
// at that moment — this is the "braking point" proxy. L11's Grudge
// AI reads this memory to pick which side to attack from and when
// to push its throttle: it tries to execute the player's own moves
// back at them.

export type OvertakeEvent = {
  // Which side of the player the rival was on when the player
  // started to overtake it (y crossed 0.5). -1 = rival to the LEFT,
  // +1 = rival to the RIGHT.
  entrySide: -1 | 1;
  // The player's throttle value at the commit moment (0..1). Lower
  // throttle = earlier "braking" / wider line; higher throttle =
  // a late, aggressive pass.
  brakingPoint: number;
  // The player's lateral position at the moment of commit (0..1).
  // Used by the Grudge AI to pick a mirror-image attack line.
  playerLateral: number;
  // Session wall-clock ms when this overtake was recorded.
  recordedAtMs: number;
};

const MEMORY_CAPACITY = 5;

export class OvertakeMemory {
  private readonly buffer: OvertakeEvent[] = [];

  push(ev: OvertakeEvent): void {
    this.buffer.push(ev);
    while (this.buffer.length > MEMORY_CAPACITY) {
      this.buffer.shift();
    }
  }

  snapshot(): readonly OvertakeEvent[] {
    return this.buffer.slice();
  }

  clear(): void {
    this.buffer.length = 0;
  }

  size(): number {
    return this.buffer.length;
  }

  // Grudge AI helper — pick a tactic from memory. If the memory is
  // empty (player somehow reached L11 without any overtakes), fall
  // back to a neutral left attack at mid-throttle.
  pick(): OvertakeEvent {
    if (this.buffer.length === 0) {
      return {
        entrySide: -1,
        brakingPoint: 0.6,
        playerLateral: 0.5,
        recordedAtMs: 0,
      };
    }
    const idx = Math.floor(Math.random() * this.buffer.length);
    return this.buffer[idx];
  }

  // Aggregate bias: which side did the player attack from most of
  // the time? +1 = mostly RIGHT, -1 = mostly LEFT, 0 = tied. Returned
  // alongside a confidence (0..1 = fraction of same-side entries).
  bias(): { side: -1 | 0 | 1; confidence: number } {
    if (this.buffer.length === 0) {
      return { side: 0, confidence: 0 };
    }
    let left = 0;
    let right = 0;
    for (const e of this.buffer) {
      if (e.entrySide === -1) left += 1;
      else right += 1;
    }
    if (left === right) return { side: 0, confidence: 0.5 };
    const side: -1 | 1 = left > right ? -1 : 1;
    const majority = Math.max(left, right);
    return { side, confidence: majority / this.buffer.length };
  }
}
