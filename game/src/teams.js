// Harbour Cup Soccer — the six fictional clubs of the Harbour City League.
// One file, one job: teams, kits and players. Every name is invented; no real
// club, player or trademark appears anywhere in the game.
import { FIELD } from './config.js';

export const TEAMS = [
  {
    name: 'North Quay Rovers',
    short: 'NQR',
    shirt: '#2563eb',
    trim: '#dbeafe',
    shorts: '#1e3a8a',
    players: [
      { name: 'Marek Voss', num: 1, role: 'GK', pac: 68, sho: 40, pas: 62, sta: 78 },
      { name: 'Tomas Quill', num: 4, role: 'DF', pac: 76, sho: 55, pas: 74, sta: 82 },
      { name: 'Idris Hale', num: 6, role: 'DF', pac: 74, sho: 58, pas: 78, sta: 80 },
      { name: 'Jonas Fenn', num: 8, role: 'MF', pac: 84, sho: 72, pas: 86, sta: 84 },
      { name: 'Emil Sorren', num: 9, role: 'FW', pac: 88, sho: 90, pas: 70, sta: 76 },
    ],
  },
  {
    name: 'Emberfield Athletic',
    short: 'EMB',
    shirt: '#ea580c',
    trim: '#ffedd5',
    shorts: '#7c2d12',
    players: [
      { name: 'Kofi Mensah', num: 1, role: 'GK', pac: 66, sho: 38, pas: 60, sta: 76 },
      { name: 'Dario Venn', num: 3, role: 'DF', pac: 78, sho: 52, pas: 72, sta: 80 },
      { name: 'Felix Marlowe', num: 5, role: 'DF', pac: 72, sho: 60, pas: 76, sta: 78 },
      { name: 'Anders Blythe', num: 7, role: 'MF', pac: 82, sho: 74, pas: 84, sta: 82 },
      { name: 'Ruben Kade', num: 10, role: 'FW', pac: 90, sho: 88, pas: 68, sta: 74 },
    ],
  },
  {
    name: 'Dockside United',
    short: 'DOC',
    shirt: '#eab308',
    trim: '#422006',
    shorts: '#713f12',
    players: [
      { name: 'Silas Wren', num: 1, role: 'GK', pac: 70, sho: 42, pas: 64, sta: 80 },
      { name: 'Hugo Brandt', num: 2, role: 'DF', pac: 75, sho: 54, pas: 70, sta: 79 },
      { name: 'Milo Ashford', num: 6, role: 'DF', pac: 73, sho: 57, pas: 77, sta: 81 },
      { name: 'Perry Gull', num: 8, role: 'MF', pac: 83, sho: 70, pas: 85, sta: 83 },
      { name: 'Otto Lindqvist', num: 11, role: 'FW', pac: 86, sho: 87, pas: 72, sta: 75 },
    ],
  },
  {
    name: 'Gullwing FC',
    short: 'GUL',
    shirt: '#f1f5f9',
    trim: '#0f172a',
    shorts: '#334155',
    players: [
      { name: 'Casper Nyholm', num: 1, role: 'GK', pac: 67, sho: 39, pas: 61, sta: 77 },
      { name: 'Bram Teller', num: 4, role: 'DF', pac: 77, sho: 56, pas: 73, sta: 81 },
      { name: 'Leo Ashby', num: 5, role: 'DF', pac: 74, sho: 59, pas: 75, sta: 79 },
      { name: 'Finn Corwin', num: 10, role: 'MF', pac: 85, sho: 73, pas: 87, sta: 85 },
      { name: 'Ade Okafor', num: 9, role: 'FW', pac: 89, sho: 89, pas: 71, sta: 77 },
    ],
  },
  {
    name: 'Old Mill Town',
    short: 'OMT',
    shirt: '#16a34a',
    trim: '#dcfce7',
    shorts: '#14532d',
    players: [
      { name: 'Nils Harrow', num: 1, role: 'GK', pac: 69, sho: 41, pas: 63, sta: 79 },
      { name: 'Gareth Pye', num: 3, role: 'DF', pac: 76, sho: 53, pas: 71, sta: 80 },
      { name: 'Tomas Alden', num: 6, role: 'DF', pac: 71, sho: 58, pas: 74, sta: 78 },
      { name: 'Rufus Crane', num: 7, role: 'MF', pac: 81, sho: 71, pas: 83, sta: 82 },
      { name: 'Ivo Stanton', num: 9, role: 'FW', pac: 87, sho: 86, pas: 69, sta: 76 },
    ],
  },
  {
    name: 'Castle Rock City',
    short: 'CRC',
    shirt: '#9333ea',
    trim: '#f3e8ff',
    shorts: '#581c87',
    players: [
      { name: 'Dario Fontaine', num: 1, role: 'GK', pac: 65, sho: 37, pas: 59, sta: 75 },
      { name: 'Micah Sloane', num: 2, role: 'DF', pac: 78, sho: 55, pas: 72, sta: 82 },
      { name: 'Ezra Boone', num: 5, role: 'DF', pac: 73, sho: 61, pas: 76, sta: 80 },
      { name: 'Callum Pike', num: 8, role: 'MF', pac: 84, sho: 75, pas: 86, sta: 84 },
      { name: 'Rowan Hale', num: 11, role: 'FW', pac: 88, sho: 91, pas: 70, sta: 75 },
    ],
  },
];

// Where each role stands at kick-off, as a fraction of the pitch measured
// from the team's own goal line (x) and from the top touchline (y).
export const FORMATION_SPOTS = {
  GK: { x: 0.045, y: 0.5 },
  DF: { x: 0.24, y: 0.3 },
  DF2: { x: 0.24, y: 0.7 },
  MF: { x: 0.46, y: 0.5 },
  FW: { x: 0.68, y: 0.5 },
};

export function teamByShort(short) {
  return TEAMS.find((t) => t.short === short) || TEAMS[0];
}

export function teamByName(name) {
  return TEAMS.find((t) => t.name === name) || TEAMS[0];
}

// The five kick-off spots for a team attacking in `direction` (+1 right, -1 left).
export function kickoffSpots(team, direction) {
  const spots = [
    FORMATION_SPOTS.GK,
    FORMATION_SPOTS.DF,
    FORMATION_SPOTS.DF2,
    FORMATION_SPOTS.MF,
    FORMATION_SPOTS.FW,
  ];
  return team.players.map((player, i) => {
    const s = spots[i];
    const fx = direction > 0 ? s.x : 1 - s.x;
    return { player, x: FIELD_LEFT + fx * FIELD_WIDTH, y: FIELD_TOP + s.y * FIELD_HEIGHT };
  });
}

// Pitch bounds, imported from config.js so spots never drift from the field.
const FIELD_LEFT = FIELD.left;
const FIELD_TOP = FIELD.top;
const FIELD_WIDTH = FIELD.right - FIELD.left;
const FIELD_HEIGHT = FIELD.bottom - FIELD.top;
