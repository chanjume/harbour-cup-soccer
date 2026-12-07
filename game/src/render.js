// Harbour Cup Soccer — everything the player sees.
// One file, one job: paint the pitch, the players, the ball, the scoreboard,
// the crowd, the feed, the minimap and every screen, from the match state.
import { FIELD, HUD, TACTICS, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FULLTIME = 'fulltime';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Deterministic crowd dots: the same seat always has the same colour.
function crowdColour(i) {
  const palette = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#a78bfa'];
  return palette[(i * 2654435761) % palette.length];
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawStands() {
    ctx.fillStyle = '#0b1526';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Stands above and below the pitch, packed with a dotted crowd.
    for (const band of [{ y: 8, h: 88 }, { y: 634, h: 78 }]) {
      ctx.fillStyle = '#12233d';
      ctx.fillRect(0, band.y, VIEW.width, band.h);
      for (let i = 0; i < 520; i += 1) {
        const x = ((i * 97) % 1260) + 10;
        const y = band.y + 10 + ((i * 53) % (band.h - 20));
        ctx.fillStyle = crowdColour(i);
        ctx.beginPath();
        ctx.arc(x, y, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawPitch() {
    const { left, right, top, bottom, centerX, centerY, goalTop, goalBottom, goalDepth } = FIELD;
    // Mowing stripes.
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3d';
      ctx.fillRect(left + (i * (right - left)) / 10, top, (right - left) / 10 + 1, bottom - top);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(left, top, right - left, bottom - top);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(centerX, top);
    ctx.lineTo(centerX, bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(centerX, centerY, 62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(centerX, centerY, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [1, -1]) {
      const x0 = side > 0 ? left : right;
      const dir = side > 0 ? 1 : -1;
      ctx.strokeRect(x0, centerY - 110, dir * 150, 220);
      ctx.strokeRect(x0, centerY - 62, dir * 62, 124);
      // Penalty spot.
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, centerY, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Goals: white frame with a net behind the line.
    for (const side of [1, -1]) {
      const gx = side > 0 ? right : left;
      const nx = side > 0 ? right : left - goalDepth;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(nx, goalTop, goalDepth, goalBottom - goalTop);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 5;
      ctx.strokeRect(nx, goalTop, goalDepth, goalBottom - goalTop);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (let y = goalTop + 12; y < goalBottom; y += 12) {
        ctx.beginPath();
        ctx.moveTo(nx, y);
        ctx.lineTo(nx + goalDepth, y);
        ctx.stroke();
      }
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(gx - 3, goalTop - 4, 6, goalBottom - goalTop + 8);
    }
  }

  function drawBall(ball) {
    const lift = ball.z * 0.55;
    const scale = 1 + ball.z / 260;
    // Shadow stays on the grass; the ball rises above it.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 6, 10 * scale, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, BALL_R * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, 3.2 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x - 5 * scale, ball.y - lift - 3 * scale, 1.8, 0, Math.PI * 2);
    ctx.arc(ball.x + 5 * scale, ball.y - lift + 2 * scale, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  const BALL_R = 9;

  function drawPlayers(state) {
    const sorted = state.players.slice().sort((a, b) => a.y - b.y);
    for (const p of sorted) {
      const team = p.team === 'home' ? state.homeTeam : state.awayTeam;
      const isControlled = p === state.controlled && state.phase === 'play';
      // Shadow, then the shirt circle with a trim ring and the shirt number.
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 12, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = team.shirt;
      ctx.strokeStyle = isControlled ? '#fde047' : team.trim;
      ctx.lineWidth = isControlled ? 4 : 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = team.trim;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.info.num), p.x, p.y + 0.5);
      // Name tag above the controlled player; stamina bar under everyone.
      if (isControlled) {
        ctx.fillStyle = 'rgba(2,6,23,0.85)';
        const label = `${p.info.name} · ${p.info.role}`;
        const w = ctx.measureText(label).width + 16;
        roundRect(ctx, p.x - w / 2, p.y - 44, w, 20, 9);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.fillText(label, p.x, p.y - 33);
      }
      const barW = 34;
      ctx.fillStyle = 'rgba(2,6,23,0.7)';
      ctx.fillRect(p.x - barW / 2, p.y + 20, barW, 5);
      ctx.fillStyle = p.stamina > 35 ? '#4ade80' : '#f87171';
      ctx.fillRect(p.x - barW / 2, p.y + 20, barW * Math.max(0, p.stamina / 100), 5);
    }
    // Shot-power bar while the controlled player charges a shot.
    if (state.charging && state.controlled) {
      const p = state.controlled;
      const w = 90;
      ctx.fillStyle = 'rgba(2,6,23,0.85)';
      roundRect(ctx, p.x - w / 2 - 3, p.y + 30, w + 6, 12, 6);
      ctx.fill();
      const grad = ctx.createLinearGradient(p.x - w / 2, 0, p.x + w / 2, 0);
      grad.addColorStop(0, '#4ade80');
      grad.addColorStop(0.6, '#facc15');
      grad.addColorStop(1, '#ef4444');
      ctx.fillStyle = grad;
      ctx.fillRect(p.x - w / 2, p.y + 33, w * state.shotPower, 6);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText('SHOT POWER', p.x, p.y + 52);
    }
  }

  function drawScoreboard(state) {
    const w = 430;
    const x = (VIEW.width - w) / 2;
    ctx.fillStyle = 'rgba(2,6,23,0.92)';
    roundRect(ctx, x, 14, w, 54, 10);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    roundRect(ctx, x, 14, w, 54, 10);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(state.homeTeam.short, x + 62, 41);
    ctx.fillText(state.awayTeam.short, x + w - 62, 41);
    ctx.fillStyle = state.homeTeam.shirt;
    ctx.fillRect(x + 108, 30, 18, 18);
    ctx.fillStyle = state.awayTeam.shirt;
    ctx.fillRect(x + w - 126, 30, 18, 18);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`${state.scoreH} - ${state.scoreA}`, x + w / 2, 38);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(state.clockText, x + w / 2, 60);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(state.half === 1 ? '1st HALF' : '2nd HALF', x + w / 2 + 78, 60);
  }

  function drawCrowdMeter(state) {
    const x = VIEW.width - 218;
    const y = 16;
    ctx.fillStyle = 'rgba(2,6,23,0.85)';
    roundRect(ctx, x, y, 200, 50, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('CROWD', x + 12, y + 14);
    const w = 176;
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(x + 12, y + 28, w, 10);
    const grad = ctx.createLinearGradient(x + 12, 0, x + 12 + w, 0);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(1, '#f43f5e');
    ctx.fillStyle = grad;
    ctx.fillRect(x + 12, y + 28, w * Math.max(0, Math.min(1, state.crowd / 100)), 10);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(state.crowd)}%`, x + 188, y + 14);
  }

  function drawTacticsPanel(state) {
    const x = 16;
    const y = 16;
    ctx.fillStyle = 'rgba(2,6,23,0.85)';
    roundRect(ctx, x, y, 210, 108, 10);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('TACTICS  [1/2/3]', x + 12, y + 16);
    TACTICS.forEach((tactic, i) => {
      const active = state.tactic === i;
      ctx.fillStyle = active ? '#fde047' : '#94a3b8';
      ctx.font = (active ? 'bold ' : '') + '13px system-ui, sans-serif';
      ctx.fillText(`${active ? '▶ ' : '   '}${i + 1}. ${tactic.name}`, x + 12, y + 40 + i * 22);
    });
  }

  function drawEventFeed(state) {
    const x = 16;
    const y = VIEW.height - 150;
    ctx.fillStyle = 'rgba(2,6,23,0.78)';
    roundRect(ctx, x, y, 330, 134, 10);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MATCH FEED', x + 12, y + 16);
    ctx.font = '12px system-ui, sans-serif';
    const feed = state.feed.slice(-5);
    feed.forEach((event, i) => {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(`${event.minute}'  ${event.text}`, x + 12, y + 38 + i * 19);
    });
    if (feed.length === 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('Kick-off coming up…', x + 12, y + 38);
    }
  }

  function drawMinimap(state) {
    const w = 190;
    const h = 108;
    const x = VIEW.width - w - 16;
    const y = VIEW.height - h - 16;
    ctx.fillStyle = 'rgba(2,6,23,0.85)';
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    const sx = (px) => x + 10 + ((px - FIELD.left) / (FIELD.right - FIELD.left)) * (w - 20);
    const sy = (py) => y + 8 + ((py - FIELD.top) / (FIELD.bottom - FIELD.top)) * (h - 16);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 10, y + 8, w - 20, h - 16);
    ctx.beginPath();
    ctx.moveTo(sx(FIELD.centerX), y + 8);
    ctx.lineTo(sx(FIELD.centerX), y + h - 8);
    ctx.stroke();
    for (const p of state.players) {
      ctx.fillStyle = p.team === 'home' ? state.homeTeam.shirt : state.awayTeam.shirt;
      ctx.beginPath();
      ctx.arc(sx(p.x), sy(p.y), p === state.controlled ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(sx(state.ball.x), sy(state.ball.y), 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('MINIMAP', x + 10, y - 6);
  }

  function drawGoalBanner(state) {
    if (!state.goalBanner) return;
    const banner = state.goalBanner;
    ctx.fillStyle = banner.team === 'home' ? 'rgba(37,99,235,0.92)' : 'rgba(234,88,12,0.92)';
    roundRect(ctx, 340, 250, 600, 110, 16);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 4;
    roundRect(ctx, 340, 250, 600, 110, 16);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 52px system-ui, sans-serif';
    ctx.fillText(banner.text, 640, 300);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`${state.homeTeam.name} ${state.scoreH} - ${state.scoreA} ${state.awayTeam.name}`, 640, 340);
  }

  function drawTitle(state, selectedIndex) {
    ctx.fillStyle = 'rgba(2,6,23,0.82)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(HUD.title, 640, 150);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(HUD.league, 640, 190);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('PICK YOUR CLUB  (Up / Down)', 640, 240);
    state.teamsList.forEach((team, i) => {
      const y = 272 + i * 34;
      const selected = i === selectedIndex;
      if (selected) {
        ctx.fillStyle = 'rgba(253,224,71,0.18)';
        roundRect(ctx, 380, y - 17, 520, 30, 8);
        ctx.fill();
      }
      ctx.fillStyle = team.shirt;
      ctx.fillRect(394, y - 10, 20, 20);
      ctx.fillStyle = selected ? '#fde047' : '#e2e8f0';
      ctx.font = (selected ? 'bold ' : '') + '18px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(team.name, 426, y + 6);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(team.players.map((p) => p.name.split(' ')[1]).join(' · '), 700, y + 5);
      ctx.textAlign = 'center';
    });
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(HUD.pressEnter, 640, 500);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(HUD.pressCup, 640, 534);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('WASD / Arrows move · J/X pass · hold K/Z to shoot · Shift sprint · 1/2/3 tactics · P pause', 640, 580);
    ctx.fillText('Click to pass toward the cursor · 5-a-side · two 45-minute halves shown in 3 minutes', 640, 606);
  }

  function drawPaused(state) {
    ctx.fillStyle = 'rgba(2,6,23,0.75)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText('PAUSED', 640, 330);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('Press P to resume · Enter restarts the match', 640, 372);
  }

  function drawFullTime(state) {
    ctx.fillStyle = 'rgba(2,6,23,0.88)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText(HUD.fullTime, 640, 130);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`${state.homeTeam.name} ${state.scoreH} – ${state.scoreA} ${state.awayTeam.name}`, 640, 182);
    // Scorers.
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '18px system-ui, sans-serif';
    if (state.scorers.length === 0) {
      ctx.fillText('No goals — a goalless draw at the Harbour.', 640, 224);
    } else {
      state.scorers.forEach((s, i) => {
        ctx.fillText(`⚽ ${s.name}  ${s.minute}'`, 640, 224 + i * 28);
      });
    }
    // Harbour Cup bracket, or the quick-match league note.
    const cup = state.cup;
    const y0 = 224 + Math.max(1, state.scorers.length) * 28 + 26;
    if (cup) {
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(`HARBOUR CUP — ${cup.stages[cup.stage]}`, 640, y0);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '17px system-ui, sans-serif';
      cup.matches.forEach((m, i) => {
        const score = m.played ? `${m.homeScore} - ${m.awayScore}` : 'vs';
        ctx.fillText(`${m.home.short} ${score} ${m.away.short}`, 640, y0 + 30 + i * 28);
      });
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px system-ui, sans-serif';
      if (cup.champion) ctx.fillText(`🏆 CHAMPIONS: ${cup.champion.name}!`, 640, y0 + 30 + cup.matches.length * 28 + 8);
      else if (cup.eliminated) ctx.fillText('Knocked out — press Enter for a Quick Match.', 640, y0 + 30 + cup.matches.length * 28 + 8);
      else ctx.fillText('Through! Press Enter — next round.', 640, y0 + 30 + cup.matches.length * 28 + 8);
    } else {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText('Quick Match complete — press Enter to play again, or C for the Harbour Cup.', 640, y0);
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Harbour Cup Soccer · an original game — no real clubs, no real players', 640, 668);
  }

  function draw(state, screen, selectedIndex) {
    drawStands();
    drawPitch();
    drawPlayers(state);
    drawBall(state.ball);
    drawScoreboard(state);
    drawCrowdMeter(state);
    drawTacticsPanel(state);
    drawEventFeed(state);
    drawMinimap(state);
    drawGoalBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state, selectedIndex);
    else if (screen === SCREEN_PAUSED) drawPaused(state);
    else if (screen === SCREEN_FULLTIME) drawFullTime(state);
    if (state.phase === 'halftime') {
      ctx.fillStyle = 'rgba(2,6,23,0.7)';
      ctx.fillRect(0, 300, VIEW.width, 110);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 46px system-ui, sans-serif';
      ctx.fillText(`HALF-TIME — ${state.homeTeam.short} ${state.scoreH}-${state.scoreA} ${state.awayTeam.short}`, 640, 368);
    }
  }

  return { draw };
}
