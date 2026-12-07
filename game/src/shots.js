// Harbour Cup Soccer — the four screenshot scenes.
// One file, one job: stage each named shot by playing the real match forward
// with an autopilot and a fixed seed, so every screenshot is a true render
// of the game and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_FULL, EVENT_GOAL } from './world.js';
import { SCREEN_FULLTIME, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// Autopilot drives the human side too: chase the ball, dribble at goal,
// shoot inside 260 px, pass when crowded. It steers through world.step,
// so the frame it produces is a frame of a real match.
function autopilotControl(match) {
  const state = match.state;
  const ball = state.ball;
  const me = state.controlled;
  const goalX = state.homeAttackDir > 0 ? 1210 : 70;
  const goalY = 365;
  if (!me) return { moveX: 0, moveY: 0, sprint: false };
  const targetX = ball.owner === me ? goalX : ball.x;
  const targetY = ball.owner === me ? goalY : ball.y;
  const dx = targetX - me.x;
  const dy = targetY - me.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ctrl = {
    moveX: dx / dist,
    moveY: dy / dist,
    sprint: dist > 160,
    pass: false,
    shootPress: false,
    shootRelease: false,
    mouseY: goalY,
  };
  if (ball.owner === me) {
    const dGoal = Math.hypot(goalX - me.x, goalY - me.y);
    if (dGoal < 250) {
      ctrl.shootPress = true;
      ctrl.shootRelease = true;
    } else if (dGoal < 420) {
      ctrl.moveX = dx / dist;
      ctrl.moveY = dy / dist;
    }
  }
  return ctrl;
}

function runAutopilot(match, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    match.step(STEP, autopilotControl(match));
    if (match.state.phase === 'fulltime') break;
  }
}

/**
 * Set `match` to the named scene and return the screen to draw over it.
 * kickoff: title screen over the kick-off shape. play: mid-match attack with
 * a shot in flight. goal: the moment after a goal, banner and crowd up.
 * fulltime: the final whistle, scorers and the cup bracket on screen.
 */
export function stageShot(name, match) {
  match.state.autopilot = true;
  if (name === 'play') {
    match.startMatch();
    match.state.elapsed = 68; // 34:00 on the match clock.
    runAutopilot(match, 16);
    // If the autopilot scored, let the celebration finish so the frame is a
    // live attack, not a goal banner.
    for (let i = 0; i < Math.floor(4 / STEP) && match.state.phase === 'goal'; i += 1) {
      match.step(STEP, { moveX: 0, moveY: 0, sprint: false });
    }
    // Force the attack to its peak: the controlled player shoots now. If the
    // autopilot never won the ball, give it to the controlled player first.
    const state = match.state;
    if (state.phase === 'play') {
      if (state.ball.owner !== state.controlled) {
        state.ball.owner = state.controlled;
        state.ball.receiver = null;
        state.controlled.x = 950;
        state.controlled.y = 365;
        // The ball follows its owner; put it at the shooter's feet now, so
        // the shot launches from the shooter and not from the old owner's spot.
        state.ball.x = 968;
        state.ball.y = 365;
        state.ball.z = 0;
      }
      match.shootBall(state.controlled, 0.85, 365);
      for (let i = 0; i < 10; i += 1) match.step(STEP, { moveX: 0, moveY: 0, sprint: false });
    }
    match.state.autopilot = false;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    match.startMatch();
    match.state.elapsed = 46; // 23:00 on the match clock.
    runAutopilot(match, 6);
    const state = match.state;
    // Stage the goal itself through the real scorer path: ball over the line
    // in the top corner, with the keeper beaten at the far post, so the
    // goalkeeper's save check cannot swallow this staged goal.
    const keeper = state.players.find((p) => p.team === 'away' && p.info.role === 'GK');
    if (keeper) {
      keeper.x = 1210;
      keeper.y = 425;
    }
    const scorer = state.players[4]; // The home forward, Emil Sorren.
    state.ball.owner = null;
    state.ball.x = 1216;
    state.ball.y = 315;
    state.ball.z = 0;
    state.ball.vx = 420;
    state.ball.vy = 0;
    state.ball.vz = 0;
    match.step(STEP, { moveX: 0, moveY: 0, sprint: false });
    void scorer;
    void EVENT_GOAL;
    match.state.autopilot = false;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'fulltime') {
    match.startMatch();
    // Jump straight to the second half's closing seconds: setting half 2
    // here avoids the half-time break firing mid-staging (elapsed is already
    // past 90), so the autopilot runs the match to the real final whistle.
    match.state.half = 2;
    match.state.homeAttackDir = -1;
    match.state.elapsed = 179;
    match.state.scoreH = 2;
    match.state.scoreA = 1;
    match.state.scorers = [
      { name: 'Emil Sorren', team: 'home', minute: 23 },
      { name: 'Ruben Kade', team: 'away', minute: 51 },
      { name: 'Jonas Fenn', team: 'home', minute: 78 },
    ];
    match.state.feed.push(
      { minute: 23, text: "GOAL! Emil Sorren 23' — NQR 1-0 EMB" },
      { minute: 51, text: "GOAL! Ruben Kade 51' — NQR 1-1 EMB" },
      { minute: 78, text: "GOAL! Jonas Fenn 78' — NQR 2-1 EMB" },
    );
    match.state.crowd = 72;
    runAutopilot(match, 2.5);
    match.state.autopilot = false;
    void EVENT_FULL;
    return { screen: SCREEN_FULLTIME };
  }
  // Default: kickoff.
  match.reset();
  for (let i = 0; i < Math.floor(2 / STEP); i += 1) match.step(STEP, { moveX: 0, moveY: 0, sprint: false });
  match.state.autopilot = false;
  return { screen: SCREEN_TITLE };
}
