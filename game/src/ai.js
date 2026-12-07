// Harbour Cup Soccer — the brains: goalkeeper, teammates and pressing.
// One file, one job: given the match state, decide where each AI player runs
// and what it does with the ball. The human's controlled player never comes here.
import { FIELD, PLAYER } from './config.js';

function clampToPitch(x, y, margin = 6) {
  return {
    x: Math.max(FIELD.left + margin, Math.min(FIELD.right - margin, x)),
    y: Math.max(FIELD.top + margin, Math.min(FIELD.bottom - margin, y)),
  };
}

function toward(fromX, fromY, toX, toY) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len, dist: len };
}

// The goalkeeper: shuffle along the goal line tracking the ball, and dive
// (sprint) at a fast ball heading for the goal — but the dive reads the
// ball's line with error, so a well-placed shot still beats them.
export function createGoalkeeperAI(random) {
  return {
    decide(state, keeper, ownGoalX, attackDir) {
      const ball = state.ball;
      const goalY = Math.max(FIELD.goalTop + 20, Math.min(FIELD.goalBottom - 20, ball.y));
      const standX = ownGoalX + attackDir * -18;
      const ballComing = ball.owner === null && Math.abs(ball.vx) > 260 &&
        Math.sign(ball.vx) === -attackDir * -1 &&
        ((attackDir > 0 && ball.vx < 0) || (attackDir < 0 && ball.vx > 0));
      if (ballComing && Math.abs(ball.x - ownGoalX) < 420) {
        // Dive toward the ball's line: chase the interception point, with a
        // read error so placed shots find the corner.
        const t = Math.abs((ownGoalX - ball.x) / (ball.vx || 1));
        const readError = random ? (random.next() - 0.5) * 180 : 0;
        const interceptY = ball.y + ball.vy * t + readError;
        return { move: toward(keeper.x, keeper.y, standX, interceptY), sprint: true, wantPass: false, wantShoot: false };
      }
      const idle = toward(keeper.x, keeper.y, standX, goalY);
      if (idle.dist < 6) return { move: { x: 0, y: 0 }, sprint: false, wantPass: false, wantShoot: false };
      // The shuffle along the line is lazy: the keeper lags behind a ball
      // that switches sides, so a placed shot finds the corner.
      return { move: { x: idle.x * 0.55, y: idle.y * 0.55 }, sprint: false, wantPass: false, wantShoot: false };
    },
  };
}

// Outfield AI: hold a formation anchor that slides with the ball, press when
// the other side has it, support when a teammate has it, and shoot or pass
// when in charge of the ball.
export function createOutfieldAI(random) {
  return {
    decide(state, player, anchor, isHome, tacticIndex) {
      const ball = state.ball;
      const myTeamHasIt = ball.owner && ball.owner.team === player.team;
      const oppHasIt = ball.owner && ball.owner.team !== player.team;
      const attackDir = isHome ? state.homeAttackDir : -state.homeAttackDir;
      const goalX = attackDir > 0 ? FIELD.right : FIELD.left;
      const goalY = FIELD.centerY;

      // I have the ball: dribble at goal, shoot in range, pass when pressed.
      if (ball.owner === player) {
        const dGoal = Math.hypot(goalX - player.x, goalY - player.y);
        const nearestOpp = nearestOpponent(state, player);
        if (dGoal < 210 && player.info.sho > 60) {
          return { move: toward(player.x, player.y, goalX, goalY), sprint: false, wantPass: false, wantShoot: true, shootPower: 0.55 + random.next() * 0.35 };
        }
        if (nearestOpp && nearestOpp.dist < 34 && random.chance(0.5)) {
          return { move: toward(player.x, player.y, goalX, goalY), sprint: false, wantPass: true, wantShoot: false };
        }
        const weave = Math.sin(state.elapsed * 2 + player.info.num) * 40;
        return { move: toward(player.x, player.y, goalX, goalY + weave), sprint: dGoal > 320, wantPass: false, wantShoot: false };
      }

      // Teammate has it: push into space ahead of the ball.
      if (myTeamHasIt) {
        const aheadX = ball.x + attackDir * 120;
        const tx = anchor.x * 0.55 + aheadX * 0.45;
        const ty = anchor.y * 0.6 + ball.y * 0.4 + (player.info.num % 2 === 0 ? -46 : 46);
        const m = toward(player.x, player.y, tx, ty);
        return { move: m.dist < 10 ? { x: 0, y: 0 } : m, sprint: false, wantPass: false, wantShoot: false };
      }

      // Loose ball: the closest outfield player on each side chases it.
      if (!ball.owner) {
        const closest = closestOutfield(state, player.team);
        if (closest === player) {
          const m = toward(player.x, player.y, ball.x, ball.y);
          return { move: m, sprint: true, wantPass: false, wantShoot: false };
        }
      }

      // Opponent has it: press (High Press presses harder and higher).
      if (oppHasIt) {
        const pressRange = tacticIndex === 0 ? 9999 : tacticIndex === 1 ? 260 : 420;
        const closest = closestOutfield(state, player.team);
        const dBall = Math.hypot(ball.x - player.x, ball.y - player.y);
        if (closest === player && dBall < pressRange) {
          const m = toward(player.x, player.y, ball.owner.x, ball.owner.y);
          return { move: m, sprint: tacticIndex === 0, wantPass: false, wantShoot: false };
        }
        // Everyone else falls back toward their anchor, goal-side of the ball.
        const gx = anchor.x * 0.7 + ball.x * 0.3;
        const m = toward(player.x, player.y, gx, anchor.y);
        return { move: m.dist < 12 ? { x: 0, y: 0 } : m, sprint: false, wantPass: false, wantShoot: false };
      }

      // Default: drift back to the formation anchor.
      const m = toward(player.x, player.y, anchor.x, anchor.y);
      return { move: m.dist < 12 ? { x: 0, y: 0 } : m, sprint: false, wantPass: false, wantShoot: false };
    },
  };
}

function nearestOpponent(state, player) {
  let best = null;
  let bestDist = Infinity;
  for (const p of state.players) {
    if (p.team === player.team) continue;
    const d = Math.hypot(p.x - player.x, p.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      best = { player: p, dist: d };
    }
  }
  return best;
}

function closestOutfield(state, team) {
  let best = null;
  let bestDist = Infinity;
  for (const p of state.players) {
    if (p.team !== team || p.info.role === 'GK') continue;
    const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

export { clampToPitch };
export const PLAYER_RADIUS = PLAYER.radius;
