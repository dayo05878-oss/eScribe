# Offline Monte-Carlo of the L12 short final (T+14 -> T+22) using the exact constants/physics in
# frontend/src/games/air/air-canvas.tsx (iter 56). Policy = omniscient planner (exact sprite velocities,
# zero latency, replans every 50ms). Estimates the best-case touchdown rate per starting lives.
import math, random, sys
W, H = 442.0, 319.0            # svg box measured in the 844x390 web preview
PR = 14                        # PLANE_RADIUS
FIRE, SPAWN = 0.55, 0.12
JIT, SMIN, SMAX = 0.35, 0.35, 0.55
DT = 1 / 60
FIRST_Y = lambda rnd: 0.25 + rnd.random() * 0.3   # as shipped

def spawn_drone(rnd):
    fl = rnd.random() < 0.3
    return [-0.1 if fl else 1.1, 0.2 + rnd.random() * 0.6,
            (0.2 + rnd.random() * 0.15) if fl else -(0.22 + rnd.random() * 0.15), (rnd.random() - 0.5) * 0.08]

def fire(rnd, drones, px):
    if drones: s = drones[int(rnd.random() * len(drones))]; fx, fy = s[0], s[1]
    else: fx = 1.1 if rnd.random() < 0.5 else -0.1; fy = 0.3 + rnd.random() * 0.4
    dx, dy = px - fx, 0.5 - fy; m = math.hypot(dx, dy) or 1
    jx = (rnd.random() - 0.5) * JIT; jy = (rnd.random() - 0.5) * JIT * 0.5; sp = SMIN + rnd.random() * (SMAX - SMIN)
    return [fx, fy, (dx / m + jx) * sp, (dy / m + jy) * sp]

def plan(px, drones, tracers):
    best = None
    for b in (-1, -0.5, 0, 0.5, 1):
        clr = 1e9
        for k in range(1, 25):
            t = k * 0.05; x = min(0.95, max(0.05, px + b * 0.6 * t))
            for d in drones:
                y = min(0.95, max(0.05, d[1] + d[3] * t))
                clr = min(clr, math.hypot((d[0] + d[2] * t - x) * W, (y - 0.5) * H) - (PR + 12))
            for r in tracers:
                clr = min(clr, math.hypot((r[0] + r[2] * t - x) * W, (r[1] + r[3] * t - 0.5) * H) - (PR + 4))
        sc = min(clr, 80) - abs(min(0.95, max(0.05, px + b * 0.3)) - 0.5) * 10
        if best is None or sc > best[0]: best = (sc, b)
    return best[1]

def run(lives, rnd, px=0.5):
    t = 0.0; inv = 1.5; drones = []; tracers = []; ft = st = 0.0; b = 0; nxt = 0
    sx = 1.1 if px < 0.5 else -0.1
    drones.append([sx, FIRST_Y(rnd), (-1 if sx > 0.5 else 1) * (0.18 + rnd.random() * 0.1), (rnd.random() - 0.5) * 0.05])
    while t < 8.0:
        if t >= nxt: b = plan(px, drones, tracers); nxt = t + 0.05
        px = min(0.95, max(0.05, px + b * 0.6 * DT))
        ft += DT
        while ft >= 1 / FIRE: ft -= 1 / FIRE; tracers.append(fire(rnd, drones, px))
        st += DT
        while st >= 1 / SPAWN: st -= 1 / SPAWN; drones.append(spawn_drone(rnd))
        drones = [[d[0] + d[2] * DT, min(0.95, max(0.05, d[1] + d[3] * DT)), d[2], d[3]] for d in drones if -0.15 < d[0] + d[2] * DT < 1.15]
        tracers = [[r[0] + r[2] * DT, r[1] + r[3] * DT, r[2], r[3]] for r in tracers if -0.2 < r[0] + r[2] * DT < 1.2 and -0.2 < r[1] + r[3] * DT < 1.2]
        inv -= DT; t += DT
        if inv <= 0:
            hit = None
            for d in drones:
                if math.hypot((d[0] - px) * W, (d[1] - 0.5) * H) < PR + 12: hit = ("d", d); break
            if not hit:
                for r in tracers:
                    if math.hypot((r[0] - px) * W, (r[1] - 0.5) * H) < PR + 4: hit = ("t", r); break
            if hit:
                lives -= 1; inv = 1.0
                (drones if hit[0] == "d" else tracers).remove(hit[1])
                if lives <= 0: return False, hit[0], t
    return True, None, t

if __name__ == "__main__":
    N = int(sys.argv[1]) if len(sys.argv) > 1 else 300
    for lives in (1, 2, 3):
        rnd = random.Random(lives); ok = 0; causes = {"d": 0, "t": 0}
        for _ in range(N):
            r = run(lives, rnd)
            if r[0]: ok += 1
            else: causes[r[1]] += 1
        print(f"lives={lives}: touchdown {ok}/{N} = {100*ok/N:.0f}%  deaths drone={causes['d']} tracer={causes['t']}")
