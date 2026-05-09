// Holmenkollstafetten 2026 — Vipps-lagene
// Data hentet fra Participant Info (#Share) — etappetider per lag.

const LEGS = [
  { name: 'St. Hanshaugen', distance: 1090 },
  { name: 'Norabakken', distance: 1063 },
  { name: 'Blåsen', distance: 590 },
  { name: 'Berg og dal', distance: 1916 },
  { name: 'Forskningsparken', distance: 1212 },
  { name: 'Lille Besserud', distance: 1247 },
  { name: 'Besserud', distance: 1771 },
  { name: 'Utforetappen', distance: 1782 },
  { name: 'Gressbanen', distance: 626 },
  { name: 'Den lange', distance: 2855 },
  { name: 'Frognerparken', distance: 1517 },
  { name: 'Dumpa', distance: 351 },
  { name: 'Trappa', distance: 1085 },
  { name: 'Sjarmøren', distance: 711 },
  { name: 'Bislett Stadion', distance: 535 },
];

// Total course meters (used by the simulator).
const TOTAL_DISTANCE = LEGS.reduce((sum, l) => sum + l.distance, 0);

// Cumulative distance (meters) at the END of each leg, with leg 0 = start (0m).
const LEG_CUMULATIVE = (() => {
  const out = [0];
  let acc = 0;
  for (const l of LEGS) {
    acc += l.distance;
    out.push(acc);
  }
  return out;
})();

// Teams. `total` is wall-clock seconds since that team's start.
// `estimated: true` means the time is a projected estimate (italic in the app).
const TEAMS = [
  {
    id: 'fast',
    name: 'Vipps, så går det fort!',
    short: 'Fort',
    color: '#FF5B24',
    initial: 'F',
    startGroup: '13:20',
    overall: { rank: 390, total: 4972, percentile: 'topp 8%' },
    splits: [
      { total: 227, split: 227, pace: 206 },          // 3:47
      { total: 445, split: 219, pace: 204 },          // 7:25
      { total: 548, split: 103, pace: 173 },          // 9:08
      { total: 1108, split: 561, pace: 292 },         // 18:28
      { total: 1428, split: 320, pace: 265 },         // 23:48
      { total: 1737, split: 309, pace: 248 },         // 28:57
      { total: 2174, split: 437, pace: 247 },         // 36:14
      { total: 2499, split: 325, pace: 183 },         // 41:39
      { total: 2633, split: 135, pace: 215 },         // 43:53
      { total: 3248, split: 616, pace: 216 },         // 54:08
      { total: 3579, split: 331, pace: 218 },         // 59:39
      { total: 3641, split: 63, pace: 180 },          // 1:00:41
      { total: 3907, split: 266, pace: 247 },         // 1:05:07
      { total: 4042, split: 135, pace: 190 },         // 1:07:22
      { total: 4149, split: 108, pace: 201 },         // 1:09:09
    ],
  },
  {
    id: 'middle',
    name: 'Vipps, så går det passe fort!',
    short: 'Passe fort',
    color: '#F59E0B',
    initial: 'P',
    startGroup: '14:45',
    overall: { rank: 1699, total: 4972, percentile: 'topp 35%' },
    splits: [
      { total: 277, split: 277, pace: 252 },          // 4:37
      { total: 560, split: 283, pace: 265 },          // 9:20
      { total: 712, split: 152, pace: 255 },          // 11:52
      { total: 1225, split: 514, pace: 268 },         // 20:25
      { total: 1498, split: 274, pace: 226 },         // 24:58
      { total: 1944, split: 447, pace: 357 },         // 32:24
      { total: 2481, split: 537, pace: 304 },         // 41:21
      { total: 3017, split: 537, pace: 302 },         // 50:17
      { total: 3147, split: 130, pace: 208 },         // 52:27
      { total: 3748, split: 601, pace: 211 },         // 1:02:28
      { total: 4128, split: 381, pace: 251 },         // 1:08:48
      { total: 4218, split: 90, pace: 257 },          // 1:10:18
      { total: 4469, split: 252, pace: 233 },         // 1:14:29
      { total: 4665, split: 196, pace: 276 },         // 1:17:45
      { total: 4781, split: 117, pace: 218 },         // 1:19:41
    ],
  },
  {
    id: 'slow',
    name: 'Vipps, så går det fremover!',
    short: 'Fremover',
    color: '#4F46E5',
    initial: 'F',
    startGroup: '14:45',
    overall: { rank: 2362, total: 4972, percentile: 'topp 48%' },
    splits: [
      { total: 332, split: 332, pace: 302 },          // 5:32
      { total: 618, split: 286, pace: 267 },          // 10:18
      { total: 762, split: 145, pace: 243 },          // 12:42
      { total: 1218, split: 457, pace: 238 },         // 20:18
      { total: 1537, split: 319, pace: 264 },         // 25:37
      { total: 1944, split: 407, pace: 326 },         // 32:24
      { total: 2569, split: 625, pace: 353 },         // 42:49
      { total: 2953, split: 385, pace: 216 },         // 49:13
      { total: 3099, split: 146, pace: 233 },         // 51:39
      { total: 3749, split: 651, pace: 228 },         // 1:02:29
      { total: 4171, split: 423, pace: 279 },         // 1:09:31
      { total: 4313, split: 142, pace: 405 },         // 1:11:53
      { total: 4663, split: 351, pace: 325 },         // 1:17:43
      { total: 4868, split: 205, pace: 289 },         // 1:21:08
      { total: 5004, split: 137, pace: 255 },         // 1:23:24
    ],
  },
];

// Slowest finish across all teams — used to size the global timeline.
const RACE_DURATION = Math.max(...TEAMS.map((t) => t.splits[t.splits.length - 1].total));
