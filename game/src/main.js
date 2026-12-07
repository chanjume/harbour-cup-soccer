// Harbour Cup Soccer — boot and the one game loop.
// One file, one job: read the URL (?shot=…&seed=… stages a screenshot scene),
// own the screens (title / play / paused / full time), feed input into the
// match, and paint every frame. The match itself lives in world.js.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { TEAMS } from './teams.js';
import { createMatch, EVENT_CARD, EVENT_FULL, EVENT_GOAL, EVENT_HALF, EVENT_SAVE, EVENT_SHOT } from './world.js';
import {
  ACTION_CONFIRM,
  ACTION_CUP,
  ACTION_PAUSE,
  ACTION_SHOOT_PRESS,
  ACTION_SHOOT_RELEASE,
  ACTION_TACTIC_1,
  ACTION_TACTIC_2,
  ACTION_TACTIC_3,
  ACTION_TEAM_NEXT,
  ACTION_TEAM_PREV,
  createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_FULLTIME, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = 1280;
canvas.height = 720;

const audio = createAudio();
const renderer = createRenderer(canvas);
let match = createMatch(createRandom(seed), { homeTeam: TEAMS[0], awayTeam: TEAMS[1], mode: 'quick' });
match.state.teamsList = TEAMS;

function announce(message) {
  status.textContent = message;
}

function playEvents(events) {
  if (events & EVENT_GOAL) {
    audio.playCrowdCheer();
    audio.playGoalHorn();
    announce(`Goal! ${match.state.scoreH} - ${match.state.scoreA}.`);
  } else if (events & EVENT_FULL) {
    audio.playWhistle(3);
    announce(`Full time. ${match.state.homeTeam.short} ${match.state.scoreH}, ${match.state.awayTeam.short} ${match.state.scoreA}.`);
  } else if (events & EVENT_HALF) {
    audio.playWhistle(2);
    announce('Half time.');
  } else if (events & EVENT_SAVE) {
    audio.playCrowdCheer();
  } else if (events & EVENT_SHOT) {
    audio.playKick();
  } else if (events & EVENT_CARD) {
    audio.playWhistle(1);
  }
}

function runShot(name) {
  const scene = stageShot(name, match);
  let painted = 0;
  function paint() {
    match.state.clockText = match.displayClock();
    renderer.draw(match.state, scene.screen, match.state.selectedTeamIndex);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function startQuickMatch() {
    const selected = match.state.selectedTeamIndex;
    const home = TEAMS[selected];
    const away = TEAMS[(selected + 1) % TEAMS.length];
    match = createMatch(createRandom(seed + Date.now() % 1000), { homeTeam: home, awayTeam: away, mode: 'quick' });
    match.state.teamsList = TEAMS;
    match.state.selectedTeamIndex = selected;
    match.startMatch();
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.playWhistle(1);
    announce(`Playing. ${home.name} versus ${away.name}.`);
  }

  function startCupMatch() {
    const selected = match.state.selectedTeamIndex;
    const home = TEAMS[selected];
    const away = TEAMS[(selected + 1) % TEAMS.length];
    match = createMatch(createRandom(seed + Date.now() % 1000), { homeTeam: home, awayTeam: away, mode: 'cup' });
    match.state.teamsList = TEAMS;
    match.state.selectedTeamIndex = selected;
    match.startMatch();
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.playWhistle(1);
    announce(`Harbour Cup quarter-final. ${home.name} versus ${away.name}.`);
  }

  function nextCupRound() {
    const cup = match.state.cup;
    if (!cup || cup.eliminated || cup.champion) {
      screen = SCREEN_TITLE;
      return;
    }
    // Next round, same club, new opponent from the bracket.
    const nextMatch = cup.matches.find((m) => m.user);
    const opponent = nextMatch ? nextMatch.away : TEAMS[1];
    const home = cup.userTeam;
    match = createMatch(createRandom(seed + Date.now() % 1000), { homeTeam: home, awayTeam: opponent, mode: 'cup' });
    match.state.teamsList = TEAMS;
    match.state.cup = cup;
    match.startMatch();
    screen = SCREEN_PLAY;
    audio.playWhistle(1);
    announce(`Harbour Cup ${cup.stages[cup.stage]}. ${home.name} versus ${opponent.name}.`);
  }

  // One takeActions per frame: screen actions and the play controls share the
  // same fresh edge-triggered actions, so a pass or shot press is never eaten.
  function handleActions(taken) {
    const { actions, click } = taken;
    if (actions & ACTION_TEAM_NEXT && screen === SCREEN_TITLE) {
      match.state.selectedTeamIndex = (match.state.selectedTeamIndex + 1) % TEAMS.length;
    }
    if (actions & ACTION_TEAM_PREV && screen === SCREEN_TITLE) {
      match.state.selectedTeamIndex = (match.state.selectedTeamIndex + TEAMS.length - 1) % TEAMS.length;
    }
    if (actions & ACTION_TACTIC_1) match.setTactic(0);
    if (actions & ACTION_TACTIC_2) match.setTactic(1);
    if (actions & ACTION_TACTIC_3) match.setTactic(2);
    if (actions & ACTION_CUP && screen === SCREEN_TITLE) {
      startCupMatch();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE) startQuickMatch();
      else if (screen === SCREEN_FULLTIME) {
        if (match.state.mode === 'cup' && match.state.cup && !match.state.cup.eliminated && !match.state.cup.champion) nextCupRound();
        else if (match.state.mode === 'cup' && match.state.cup && !match.state.cup.eliminated && match.state.cup.champion) screen = SCREEN_TITLE;
        else startQuickMatch();
      } else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    // Mouse click during play: pass toward the cursor.
    if (click && screen === SCREEN_PLAY) {
      const state = match.state;
      if (state.ball.owner === state.controlled) {
        const events = match.passBall(state.controlled, click.x, click.y);
        playEvents(events);
      }
    }
  }

  function step(taken, firstStep) {
    const dir = input.direction();
    const mouse = input.mouse();
    const ctrl = {
      moveX: dir.x,
      moveY: dir.y,
      sprint: input.sprintHeld(),
      pass: firstStep && Boolean(taken.actions & 0x1),
      shootPress: firstStep && Boolean(taken.actions & ACTION_SHOOT_PRESS),
      shootRelease: firstStep && Boolean(taken.actions & ACTION_SHOOT_RELEASE),
      mouseY: mouse.y,
      click: firstStep ? taken.click : null,
    };
    const events = match.step(STEP, ctrl);
    playEvents(events);
    if (events & EVENT_FULL) screen = SCREEN_FULLTIME;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const taken = input.takeActions();
    handleActions(taken);
    if (screen === SCREEN_PLAY) {
      let firstStep = true;
      while (accumulator >= STEP) {
        step(taken, firstStep);
        firstStep = false;
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
      if (screen === SCREEN_TITLE) match.step(STEP, { moveX: 0, moveY: 0, sprint: false });
    }
    match.state.clockText = match.displayClock();
    renderer.draw(match.state, screen, match.state.selectedTeamIndex);
  }

  announce('Harbour Cup Soccer. Press Enter for a quick match, C for the Harbour Cup.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
