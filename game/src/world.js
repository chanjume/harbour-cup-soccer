// Harbour Cup Soccer — the match: physics, possession, clock and cup.
// One file, one job: everything that makes a match happen and end. Rendering,
// input and AI live elsewhere; this file owns the ball, the players' bodies,
// the score, the clock, the cards and the Harbour Cup bracket.
import { BALL, FIELD, MATCH, PLAYER, TACTICS } from './config.js';
import { kickoffSpots, TEAMS } from './teams.js';
import { createGoalkeeperAI, createOutfieldAI } from './ai.js';

export const EVENT_GOAL = 1 << 0;
export const EVENT_HALF = 1 << 1;
export const EVENT_FULL = 1 << 2;
export const EVENT_KICK = 1 << 3;
export const EVENT_PASS = 1 << 4;
export const EVENT_SHOT = 1 << 5;
export const EVENT_CARD = 1 << 6;
export const EVENT_SAVE = 1 << 7;

const PHASE_TITLE = 'title';
const PHASE_PLAY = 'play';
const PHASE_GOAL = 'goal';
const PHASE_HALFTIME = 'halftime';
const PHASE_FULLTIME = 'fulltime';

function displayClock(elapsed) {
  const totalSeconds = elapsed * 30; // 180 real seconds read as a 90-minute match.
  const minute = Math.floor(totalSeconds / 60);
  const second = Math.floor(totalSeconds % 60);
  return `${String(Math.min(minute, 90)).padStart(2, '0')}:${String(second).padStart(2, '0')}`;
}

function clockMinute(elapsed) {
  return Math.min(90, Math.floor((elapsed * 30) / 60) + 1);
}

export function createMatch(random, options = {}) {
  const gkAI = createGoalkeeperAI(random);
  const outfieldAI = createOutfieldAI(random);
  const homeTeam = options.homeTeam || TEAMS[0];
  const awayTeam = options.awayTeam || TEAMS[1];
  const mode = options.mode || 'quick';

  const state = {
    homeTeam,
    awayTeam,
    mode,
    phase: PHASE_TITLE,
    phaseTimer: 0,
    scoreH: 0,
    scoreA: 0,
    elapsed: 0,
    half: 1,
    homeAttackDir: 1, // +1: home attacks the right-hand goal.
    players: [],
    ball: { x: FIELD.centerX, y: FIELD.centerY, z: 0, vx: 0, vy: 0, vz: 0, owner: null, receiver: null },
    controlled: null,
    feed: [],
    scorers: [],
    cards: [],
    crowd: 34,
    tactic: 0,
    shotPower: 0,
    charging: false,
    goalBanner: null,
    kickoffTeam: 'home',
    switchCooldown: 0,
    cup: null,
    selectedTeamIndex: 0,
    autopilot: false,
  };

  function buildPlayers() {
    const players = [];
    const homeSpots = kickoffSpots(homeTeam, state.homeAttackDir);
    const awaySpots = kickoffSpots(awayTeam, -state.homeAttackDir);
    for (const spot of homeSpots) {
      players.push(makePlayer(spot.player, 'home', spot.x, spot.y, state.homeAttackDir));
    }
    for (const spot of awaySpots) {
      players.push(makePlayer(spot.player, 'away', spot.x, spot.y, -state.homeAttackDir));
    }
    return players;
  }

  function makePlayer(info, team, x, y, attackDir) {
    return {
      info,
      team,
      x,
      y,
      vx: 0,
      vy: 0,
      dirX: attackDir,
      dirY: 0,
      stamina: 100,
      anchorX: x,
      anchorY: y,
      anchorDir: attackDir,
      speed: PLAYER.baseSpeed * (0.85 + info.pac / 400),
    };
  }

  function addFeed(text) {
    state.feed.push({ minute: clockMinute(state.elapsed), text });
    if (state.feed.length > 6) state.feed.shift();
  }

  function resetPositions(kickoffTeam) {
    state.players = buildPlayers();
    const ball = state.ball;
    ball.x = FIELD.centerX;
    ball.y = FIELD.centerY;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.receiver = null;
    const kickoffSide = kickoffTeam === 'home' ? state.players[4] : state.players[9];
    ball.owner = kickoffSide;
    state.controlled = kickoffTeam === 'home' ? kickoffSide : nearestHomeOutfield();
    state.kickoffTeam = kickoffTeam;
    state.charging = false;
    state.shotPower = 0;
  }

  function nearestHomeOutfield() {
    let best = null;
    let bestDist = Infinity;
    for (const p of state.players) {
      if (p.team !== 'home' || p.info.role === 'GK') continue;
      const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  function pickControlled() {
    if (state.ball.owner && state.ball.owner.team === 'home' && state.ball.owner.info.role !== 'GK') {
      state.controlled = state.ball.owner;
      return;
    }
    if (state.switchCooldown > 0) return;
    const next = nearestHomeOutfield();
    if (next && next !== state.controlled) {
      state.controlled = next;
      state.switchCooldown = PLAYER.controlSwitchCooldown;
    }
  }

  function aimGoalX(forTeam) {
    const dir = forTeam === 'home' ? state.homeAttackDir : -state.homeAttackDir;
    return dir > 0 ? FIELD.right : FIELD.left;
  }

  function passBall(passer, aimX, aimY) {
    const teammates = state.players.filter((p) => p.team === passer.team && p !== passer);
    let best = null;
    let bestScore = -Infinity;
    const wantX = aimX === undefined ? passer.x + passer.dirX * 200 : aimX;
    const wantY = aimY === undefined ? passer.y + passer.dirY * 200 : aimY;
    const wantLen = Math.hypot(wantX - passer.x, wantY - passer.y) || 1;
    for (const mate of teammates) {
      const dx = mate.x - passer.x;
      const dy = mate.y - passer.y;
      const dist = Math.hypot(dx, dy) || 1;
      const align = (dx * (wantX - passer.x) + dy * (wantY - passer.y)) / (dist * wantLen);
      const score = align * 2 - dist / 500 + (mate.info.role === 'FW' ? 0.15 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (!best) return EVENT_KICK;
    const dx = best.x - passer.x;
    const dy = best.y - passer.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = Math.min(BALL.passSpeed, 380 + dist * 0.9);
    state.ball.vx = (dx / dist) * speed;
    state.ball.vy = (dy / dist) * speed;
    state.ball.vz = dist > 260 ? 170 : 60;
    state.ball.owner = null;
    state.ball.receiver = best;
    state.ball.wasShot = false;
    // The passer cannot instantly re-catch their own pass: the ball starts
    // at their feet, inside pickup range, and would never leave them.
    state.ball.noCatch = passer;
    state.ball.noCatchTimer = 0.4;
    return EVENT_PASS;
  }

  function shootBall(shooter, power, aimY) {
    const goalX = aimGoalX(shooter.team);
    const mouthTop = FIELD.goalTop + 14;
    const mouthBottom = FIELD.goalBottom - 14;
    // Long shots spray wider: a shot from distance can miss the mouth.
    const spray = (Math.hypot(goalX - shooter.x, FIELD.centerY - shooter.y) / 9) * (1 - shooter.info.sho / 130);
    const targetY = aimY === undefined
      ? FIELD.centerY + (random.next() - 0.5) * (mouthBottom - mouthTop) * 1.15 + (random.next() - 0.5) * spray
      : Math.max(mouthTop, Math.min(mouthBottom, aimY));
    const dx = goalX - shooter.x;
    const dy = targetY - shooter.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = BALL.shootBaseSpeed + BALL.shootBonusSpeed * power;
    state.ball.vx = (dx / dist) * speed;
    state.ball.vy = (dy / dist) * speed;
    state.ball.vz = 70 + power * 300;
    state.ball.owner = null;
    state.ball.receiver = null;
    state.ball.wasShot = true;
    state.ball.noCatch = null;
    state.crowd = Math.min(100, state.crowd + 6);
    return EVENT_SHOT;
  }

  function awardGoal(scoringTeam, scorer) {
    if (scoringTeam === 'home') state.scoreH += 1;
    else state.scoreA += 1;
    const minute = clockMinute(state.elapsed);
    state.scorers.push({ name: scorer.info.name, team: scoringTeam, minute });
    state.goalBanner = { text: `GOAL! ${scorer.info.name} ${minute}'`, team: scoringTeam, timer: MATCH.goalCelebrationSeconds };
    state.crowd = 96;
    addFeed(`GOAL! ${scorer.info.name} ${minute}' — ${state.homeTeam.short} ${state.scoreH}-${state.scoreA} ${state.awayTeam.short}`);
    state.phase = PHASE_GOAL;
    state.phaseTimer = MATCH.goalCelebrationSeconds;
    state.ball.owner = null;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    return EVENT_GOAL;
  }

  function checkGoal() {
    const ball = state.ball;
    if (ball.z > 26) return 0; // A ball sailing over the bar is not a goal.
    if (ball.x < FIELD.left - 2 && ball.y > FIELD.goalTop && ball.y < FIELD.goalBottom) {
      // Left goal: the team attacking left scores — away in half 1.
      const scoringTeam = state.homeAttackDir > 0 ? 'away' : 'home';
      return goalOrSave(scoringTeam);
    }
    if (ball.x > FIELD.right + 2 && ball.y > FIELD.goalTop && ball.y < FIELD.goalBottom) {
      const scoringTeam = state.homeAttackDir > 0 ? 'home' : 'away';
      return goalOrSave(scoringTeam);
    }
    return 0;
  }

  // The defending goalkeeper gets a real chance: if they are close to the
  // ball's line when it crosses, they smother it instead of conceding.
  function goalOrSave(scoringTeam) {
    const defendingTeam = scoringTeam === 'home' ? 'away' : 'home';
    const gk = state.players.find((p) => p.team === defendingTeam && p.info.role === 'GK');
    const ball = state.ball;
    if (gk && Math.abs(gk.y - ball.y) < 26 && Math.abs(gk.x - ball.x) < 50) {
      ball.owner = gk;
      ball.receiver = null;
      ball.wasShot = false;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.x = gk.x;
      ball.y = gk.y;
      gk.holdTime = 0;
      addFeed(`SAVE! ${gk.info.name} keeps it out`);
      return EVENT_SAVE;
    }
    return awardGoal(scoringTeam, lastTouchFor(scoringTeam));
  }

  // Who gets the goal on the scoresheet: the shooting team's forward nearest
  // the ball, or the owner if a player had it.
  function lastTouchFor(team) {
    if (state.ball.owner && state.ball.owner.team === team) return state.ball.owner;
    let best = null;
    let bestDist = Infinity;
    for (const p of state.players) {
      if (p.team !== team) continue;
      const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best || state.players[4];
  }

  function stepBall(dt) {
    const ball = state.ball;
    if (ball.owner) {
      const o = ball.owner;
      // The ball rides at the carrier's feet, never beyond the pitch.
      ball.x = Math.max(FIELD.left, Math.min(FIELD.right, o.x + o.dirX * 18));
      ball.y = Math.max(FIELD.top, Math.min(FIELD.bottom, o.y + o.dirY * 18));
      ball.z = 0;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      return 0;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    if (ball.z > 0) ball.vz -= BALL.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (ball.vz < 0) ball.vz = 0;
    }
    const drag = Math.max(0, 1 - BALL.friction * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    if (ball.noCatchTimer > 0) ball.noCatchTimer -= dt;
    // Top and bottom touchlines bounce (arcade boards keep the game flowing).
    if (ball.y < FIELD.top + BALL.radius) {
      ball.y = FIELD.top + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.55;
    }
    if (ball.y > FIELD.bottom - BALL.radius) {
      ball.y = FIELD.bottom - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.55;
    }
    // Behind the goal line but outside the mouth: posts bounce it back in.
    if ((ball.x < FIELD.left || ball.x > FIELD.right) &&
      (ball.y < FIELD.goalTop || ball.y > FIELD.goalBottom)) {
      if (ball.x < FIELD.left) {
        ball.x = FIELD.left;
        ball.vx = Math.abs(ball.vx) * 0.45;
      } else {
        ball.x = FIELD.right;
        ball.vx = -Math.abs(ball.vx) * 0.45;
      }
    }
    const goalEvent = checkGoal();
    if (goalEvent) return goalEvent;
    // Loose-ball pickups: the receiver first, then any close player, then a
    // goalkeeper smothering a shot on target.
    let events = 0;
    if (ball.receiver && ball.z < 40) {
      const d = Math.hypot(ball.receiver.x - ball.x, ball.receiver.y - ball.y);
      if (d < 24) {
        ball.owner = ball.receiver;
        ball.receiver = null;
      }
    }
    if (!ball.owner) {
      for (const p of state.players) {
        if (p === ball.noCatch && ball.noCatchTimer > 0) continue;
        const d = Math.hypot(p.x - ball.x, p.y - ball.y);
        if (d < PLAYER.interceptRange && ball.z < 42) {
          if (p.info.role === 'GK' && Math.abs(ball.vx) > 320 && ball.wasShot) {
            ball.owner = p;
            ball.wasShot = false;
            events |= EVENT_SAVE;
            addFeed(`SAVE! ${p.info.name} smothers the shot`);
          } else if (Math.abs(ball.vx) < 620 || p === ball.receiver) {
            ball.owner = p;
            ball.receiver = null;
            ball.wasShot = false;
          }
          break;
        }
      }
    }
    return events;
  }

  function stepTackles(dt) {
    const ball = state.ball;
    if (!ball.owner) return 0;
    const carrier = ball.owner;
    // A goalkeeper holding the ball cannot be tackled: they distribute it.
    if (carrier.info.role === 'GK') return 0;
    let events = 0;
    for (const p of state.players) {
      if (p.team === carrier.team || p.info.role === 'GK') continue;
      const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
      if (d < PLAYER.tackleRange) {
        // A clean steal most of the time; sometimes a foul and a yellow card.
        if (random.next() < dt * 1.6) {
          if (random.next() < 0.08) {
            state.cards.push({ name: p.info.name, team: p.team, minute: clockMinute(state.elapsed) });
            addFeed(`Yellow card — ${p.info.name} (${clockMinute(state.elapsed)}')`);
            events |= EVENT_CARD;
          } else {
            ball.owner = p;
            ball.receiver = null;
          }
          break;
        }
      }
    }
    return events;
  }

  function movePlayer(p, move, sprint, dt) {
    const speed = p.speed * (sprint && p.stamina > 12 ? PLAYER.sprintMultiplier : 1);
    p.vx = move.x * speed;
    p.vy = move.y * speed;
    if (move.x !== 0 || move.y !== 0) {
      p.dirX = move.x / (Math.hypot(move.x, move.y) || 1);
      p.dirY = move.y / (Math.hypot(move.x, move.y) || 1);
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    // Outfield players stay on the pitch; only the goalkeeper may step
    // behind their own goal line to collect the ball.
    const margin = p.info.role === 'GK' ? 24 : 0;
    p.x = Math.max(FIELD.left - margin, Math.min(FIELD.right + margin, p.x));
    p.y = Math.max(FIELD.top + 4, Math.min(FIELD.bottom - 4, p.y));
    if (sprint && (move.x !== 0 || move.y !== 0)) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
    else p.stamina = Math.min(100, p.stamina + PLAYER.staminaRegen * dt);
  }

  function aiAnchor(p) {
    // Formation anchor slides with the ball so the shape stays compact.
    const ball = state.ball;
    const shift = (ball.x - FIELD.centerX) * 0.22;
    const yShift = (ball.y - FIELD.centerY) * 0.12;
    return { x: p.anchorX + shift * p.anchorDir, y: p.anchorY + yShift };
  }

  function stepPlayers(dt, ctrl) {
    let events = 0;
    for (const p of state.players) {
      if (p.info.role === 'GK') {
        const ownGoalX = p.team === 'home'
          ? (state.homeAttackDir > 0 ? FIELD.left : FIELD.right)
          : (state.homeAttackDir > 0 ? FIELD.right : FIELD.left);
        const dir = p.team === 'home' ? state.homeAttackDir : -state.homeAttackDir;
        const decision = gkAI.decide(state, p, ownGoalX, dir);
        movePlayer(p, decision.move, decision.sprint, dt);
        // A goalkeeper who smothers the ball distributes it upfield instead
        // of holding it forever: pass to a teammate after a short hold.
        if (state.ball.owner === p) {
          p.holdTime = (p.holdTime || 0) + dt;
          if (p.holdTime > 1.4) {
            p.holdTime = 0;
            events |= passBall(p);
          }
        } else {
          p.holdTime = 0;
        }
        continue;
      }
      const isControlled = p === state.controlled && !state.autopilot;
      if (isControlled) {
        const move = { x: ctrl.moveX, y: ctrl.moveY };
        movePlayer(p, move, ctrl.sprint, dt);
        continue;
      }
      const decision = outfieldAI.decide(state, p, aiAnchor(p), p.team === 'home', state.tactic);
      movePlayer(p, decision.move, decision.sprint, dt);
      if (state.ball.owner === p) {
        if (decision.wantShoot) events |= shootBall(p, decision.shootPower || 0.7);
        else if (decision.wantPass) events |= passBall(p);
      }
    }
    return events;
  }

  function simulateOtherMatch(home, away) {
    let hs = random.int(0, 3);
    let as = random.int(0, 3);
    if (hs === as) {
      if (random.chance(0.5)) hs += 1;
      else as += 1;
    }
    return { home, away, homeScore: hs, awayScore: as, played: true };
  }

  function buildCup() {
    const others = TEAMS.filter((t) => t.name !== homeTeam.name);
    const shuffled = random.shuffle(others);
    const qfOther = simulateOtherMatch(shuffled[1], shuffled[2]);
    state.cup = {
      stage: 0,
      stages: ['Quarter-final', 'Semi-final', 'Final'],
      userTeam: homeTeam,
      champion: null,
      eliminated: false,
      matches: [
        { home: homeTeam, away: shuffled[0], homeScore: null, awayScore: null, played: false, user: true },
        qfOther,
      ],
      byes: [shuffled[3], shuffled[4]],
    };
  }

  function advanceCup(userWon) {
    const cup = state.cup;
    if (!cup) return;
    const userMatch = cup.matches.find((m) => m.user);
    if (userMatch) {
      userMatch.homeScore = state.scoreH;
      userMatch.awayScore = state.scoreA;
      userMatch.played = true;
    }
    if (!userWon) {
      cup.eliminated = true;
      return;
    }
    if (cup.stage === 2) {
      cup.champion = homeTeam;
      return;
    }
    // Winners of this stage meet the bye teams in the next stage; the final
    // is the two semi-final winners, with no bye team left.
    const winners = cup.matches.map((m) => (m.homeScore > m.awayScore ? m.home : m.away));
    const otherWinner = winners.find((w) => w.name !== homeTeam.name);
    cup.stage += 1;
    if (cup.stage === 2) {
      cup.matches = [{ home: homeTeam, away: otherWinner, homeScore: null, awayScore: null, played: false, user: true }];
      return;
    }
    const nextUser = { home: homeTeam, away: cup.byes[0], homeScore: null, awayScore: null, played: false, user: true };
    const nextOther = simulateOtherMatch(otherWinner, cup.byes[1]);
    cup.matches = [nextUser, nextOther];
  }

  function startMatch() {
    state.scoreH = 0;
    state.scoreA = 0;
    state.elapsed = 0;
    state.half = 1;
    state.homeAttackDir = 1;
    state.scorers = [];
    state.cards = [];
    state.feed = [];
    state.crowd = 40;
    state.goalBanner = null;
    state.charging = false;
    state.shotPower = 0;
    if (mode === 'cup' && !state.cup) buildCup();
    resetPositions('home');
    state.phase = PHASE_PLAY;
    addFeed(`Kick-off — ${homeTeam.name} vs ${awayTeam.name}`);
    return EVENT_KICK;
  }

  function reset() {
    state.scoreH = 0;
    state.scoreA = 0;
    state.elapsed = 0;
    state.half = 1;
    state.homeAttackDir = 1;
    state.scorers = [];
    state.cards = [];
    state.feed = [];
    state.crowd = 34;
    state.goalBanner = null;
    state.charging = false;
    state.shotPower = 0;
    state.cup = null;
    state.phase = PHASE_TITLE;
    state.phaseTimer = 0;
    resetPositions('home');
    addFeed(`${homeTeam.name} vs ${awayTeam.name} — press Enter to play`);
  }

  function step(dt, ctrl = {}) {
    let events = 0;
    state.switchCooldown = Math.max(0, state.switchCooldown - dt);
    state.crowd = Math.max(28, state.crowd - dt * 1.4);
    if (state.goalBanner) {
      state.goalBanner.timer -= dt;
      if (state.goalBanner.timer <= 0) state.goalBanner = null;
    }
    if (state.phase === PHASE_TITLE) {
      // Attract mode: players hold their shape, ball rests at the centre.
      return 0;
    }
    if (state.phase === PHASE_GOAL) {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = PHASE_PLAY;
        resetPositions(state.kickoffTeam === 'home' ? 'away' : 'home');
        addFeed('Play resumes');
      }
      return 0;
    }
    if (state.phase === PHASE_HALFTIME) {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.half = 2;
        state.homeAttackDir = -1;
        state.phase = PHASE_PLAY;
        resetPositions(state.kickoffTeam);
        addFeed('Second half — teams swap ends');
      }
      return 0;
    }
    if (state.phase === PHASE_FULLTIME) return 0;
    if (state.phase !== PHASE_PLAY) return 0;

    state.elapsed += dt;
    pickControlled();

    // Human shooting: hold to charge, release to shoot.
    if (state.controlled && state.ball.owner === state.controlled) {
      if (ctrl.shootPress) state.charging = true;
      if (state.charging) state.shotPower = Math.min(1, state.shotPower + dt / 0.85);
      if (ctrl.shootRelease && state.charging) {
        const aimY = ctrl.mouseY;
        events |= shootBall(state.controlled, Math.max(0.25, state.shotPower), aimY);
        state.charging = false;
        state.shotPower = 0;
      }
      if (ctrl.pass) events |= passBall(state.controlled, ctrl.clickX, ctrl.clickY);
      if (ctrl.click) events |= passBall(state.controlled, ctrl.click.x, ctrl.click.y);
    } else if (ctrl.shootRelease) {
      state.charging = false;
      state.shotPower = 0;
    }

    events |= stepPlayers(dt, ctrl);
    events |= stepBall(dt);
    events |= stepTackles(dt);
    if (state.phase === PHASE_GOAL) return events | EVENT_GOAL;

    // Half-time and full-time.
    if (state.half === 1 && state.elapsed >= MATCH.halfSeconds) {
      state.phase = PHASE_HALFTIME;
      state.phaseTimer = MATCH.halftimeSeconds;
      addFeed(`Half-time — ${homeTeam.short} ${state.scoreH}-${state.scoreA} ${awayTeam.short}`);
      return events | EVENT_HALF;
    }
    if (state.half === 2 && state.elapsed >= MATCH.halfSeconds * 2) {
      state.phase = PHASE_FULLTIME;
      state.phaseTimer = 0;
      const userWon = state.scoreH > state.scoreA;
      if (mode === 'cup') advanceCup(userWon);
      addFeed(`Full-time — ${homeTeam.short} ${state.scoreH}-${state.scoreA} ${awayTeam.short}`);
      return events | EVENT_FULL;
    }
    return events;
  }

  function setTactic(index) {
    if (index >= 0 && index < TACTICS.length) {
      state.tactic = index;
      addFeed(`Tactic — ${TACTICS[index].name}`);
    }
  }

  reset();

  return {
    state,
    reset,
    startMatch,
    step,
    passBall,
    shootBall,
    setTactic,
    buildCup,
    displayClock: () => displayClock(state.elapsed),
    clockMinute: () => clockMinute(state.elapsed),
    phases: { PHASE_TITLE, PHASE_PLAY, PHASE_GOAL, PHASE_HALFTIME, PHASE_FULLTIME },
  };
}
