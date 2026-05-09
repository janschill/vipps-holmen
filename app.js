/* eslint-disable no-undef */
(function () {
  'use strict';

  // -------------------------------------------------------------------------
  // Track geometry. A stylised loop that hints at the Holmenkollstafetten
  // route: north-east up the hills past Besserud, then long descent back to
  // Bislett. Coordinates are within the SVG viewBox (400 × 720).
  // -------------------------------------------------------------------------
  const TRACK_PATH_D = [
    'M 200 660',
    'C 175 650 145 625 130 590',
    'C 115 565 95 540 90 510',
    'C 82 495 72 482 66 458',
    'C 78 418 96 398 116 380',
    'C 106 358 90 334 96 310',
    'C 110 290 128 274 144 250',
    'C 174 226 200 206 226 182',
    'C 260 180 290 210 304 238',
    'C 314 258 320 274 322 290',
    'C 336 330 346 380 346 420',
    'C 342 470 326 510 316 530',
    'C 312 546 306 560 300 574',
    'C 290 594 278 610 264 624',
    'C 250 634 234 644 218 651',
    'C 210 655 205 658 200 660',
  ].join(' ');

  // -------------------------------------------------------------------------
  // Helpers
  // -------------------------------------------------------------------------
  const pad2 = (n) => String(n).padStart(2, '0');

  function fmtTime(seconds) {
    const s = Math.max(0, Math.round(seconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return `${h}:${pad2(m)}:${pad2(sec)}`;
    return `${m}:${pad2(sec)}`;
  }

  function fmtPace(secPerKm) {
    if (!isFinite(secPerKm) || secPerKm <= 0) return '–';
    const m = Math.floor(secPerKm / 60);
    const s = Math.round(secPerKm % 60);
    return `${m}:${pad2(s)}`;
  }

  // For a given team, return the cumulative distance travelled (in meters)
  // at simulation time `t` (seconds since the team's start).
  function distanceAt(team, t) {
    if (t <= 0) return 0;
    const splits = team.splits;
    const finishTime = splits[splits.length - 1].total;
    if (t >= finishTime) return TOTAL_DISTANCE;

    let prevTime = 0;
    let prevDist = 0;
    for (let i = 0; i < splits.length; i += 1) {
      const checkpointTime = splits[i].total;
      const checkpointDist = LEG_CUMULATIVE[i + 1];
      if (t <= checkpointTime) {
        const span = checkpointTime - prevTime || 1;
        const frac = (t - prevTime) / span;
        return prevDist + frac * (checkpointDist - prevDist);
      }
      prevTime = checkpointTime;
      prevDist = checkpointDist;
    }
    return TOTAL_DISTANCE;
  }

  // Which leg (1..15) is the team currently running at time t? Returns 0
  // before the first checkpoint, 16 after finish.
  function legAt(team, t) {
    if (t <= 0) return 1;
    const splits = team.splits;
    for (let i = 0; i < splits.length; i += 1) {
      if (t <= splits[i].total) return i + 1;
    }
    return splits.length + 1;
  }

  // -------------------------------------------------------------------------
  // DOM references
  // -------------------------------------------------------------------------
  const svg = document.getElementById('track');
  const trackPath = document.getElementById('track-path');
  const trackShadow = document.getElementById('track-shadow');
  const checkpointsG = document.getElementById('checkpoints');
  const runnersG = document.getElementById('runners');
  const legNameEl = document.getElementById('legName');
  const standingsEl = document.getElementById('standings');
  const splitsTbody = document.querySelector('#splitsTable tbody');
  const playBtn = document.getElementById('playBtn');
  const restartBtn = document.getElementById('restartBtn');
  const scrubber = document.getElementById('scrubber');
  const timeElapsedEl = document.getElementById('timeElapsed');
  const timeTotalEl = document.getElementById('timeTotal');
  const speedBtns = document.querySelectorAll('.speed-btn');
  const SVG_NS = 'http://www.w3.org/2000/svg';

  // -------------------------------------------------------------------------
  // Build the track + checkpoints
  // -------------------------------------------------------------------------
  trackPath.setAttribute('d', TRACK_PATH_D);
  trackShadow.setAttribute('d', TRACK_PATH_D);

  const pathLen = trackPath.getTotalLength();

  function pointAtMeters(meters) {
    const clamped = Math.max(0, Math.min(TOTAL_DISTANCE, meters));
    const len = (clamped / TOTAL_DISTANCE) * pathLen;
    return trackPath.getPointAtLength(len);
  }

  // For each checkpoint, build a marker at the right position. Checkpoint 0
  // is the start (Bislett), checkpoint 15 is the finish (also Bislett); we
  // share that marker.
  function placeCheckpoints() {
    LEGS.forEach((leg, i) => {
      const idx = i + 1;
      const meters = LEG_CUMULATIVE[idx];
      const isStartFinish = idx === 15;
      const p = pointAtMeters(meters);

      // Slightly offset label so it doesn't sit on top of dot.
      const labelOffsetY = idx >= 8 && idx <= 11 ? -10 : 14;

      const g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('class', 'checkpoint');

      const dot = document.createElementNS(SVG_NS, 'circle');
      dot.setAttribute('cx', p.x);
      dot.setAttribute('cy', p.y);
      dot.setAttribute('r', isStartFinish ? 9 : 7);
      dot.setAttribute('class', `checkpoint-dot${isStartFinish ? ' start-finish' : ''}`);
      g.appendChild(dot);

      const num = document.createElementNS(SVG_NS, 'text');
      num.setAttribute('x', p.x);
      num.setAttribute('y', p.y);
      num.setAttribute('class', `checkpoint-num${isStartFinish ? ' start-finish' : ''}`);
      num.textContent = String(idx);
      g.appendChild(num);

      // Show name only for a handful of major checkpoints to keep the map
      // readable on small screens.
      const labelled = new Set([1, 4, 7, 10, 13, 15]);
      if (labelled.has(idx)) {
        const label = document.createElementNS(SVG_NS, 'text');
        label.setAttribute('x', p.x);
        label.setAttribute('y', p.y + labelOffsetY);
        label.setAttribute('class', 'checkpoint-label');
        label.textContent = leg.name;
        g.appendChild(label);
      }

      checkpointsG.appendChild(g);
    });
  }

  placeCheckpoints();

  // -------------------------------------------------------------------------
  // Build runner markers
  // -------------------------------------------------------------------------
  const runnerEls = TEAMS.map((team) => {
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'runner');
    g.style.color = team.color;

    const halo = document.createElementNS(SVG_NS, 'circle');
    halo.setAttribute('r', 14);
    halo.setAttribute('class', 'runner-halo');
    g.appendChild(halo);

    const core = document.createElementNS(SVG_NS, 'circle');
    core.setAttribute('r', 8);
    core.setAttribute('class', 'runner-core');
    g.appendChild(core);

    const label = document.createElementNS(SVG_NS, 'text');
    label.setAttribute('class', 'runner-label');
    label.setAttribute('y', 0.5);
    label.textContent = team.initial;
    g.appendChild(label);

    runnersG.appendChild(g);
    return { team, g, halo, core, label };
  });

  // -------------------------------------------------------------------------
  // Build leaderboard cards
  // -------------------------------------------------------------------------
  const standingEls = new Map();
  TEAMS.forEach((team) => {
    const li = document.createElement('li');
    li.className = 'standing';
    li.dataset.teamId = team.id;
    li.innerHTML = `
      <span class="rank" data-role="rank">–</span>
      <div class="team-info">
        <div class="team-name">
          <span class="team-swatch" style="--c:${team.color}"></span>
          <span>${team.name}</span>
        </div>
        <div class="team-meta" data-role="meta">Etappe 1 · 0,0 km</div>
      </div>
      <div class="team-status">
        <div class="team-time" data-role="time">0:00</div>
        <div class="team-progress" data-role="progress">0%</div>
      </div>
    `;
    standingsEl.appendChild(li);
    standingEls.set(team.id, {
      root: li,
      rank: li.querySelector('[data-role="rank"]'),
      meta: li.querySelector('[data-role="meta"]'),
      time: li.querySelector('[data-role="time"]'),
      progress: li.querySelector('[data-role="progress"]'),
    });
  });

  // -------------------------------------------------------------------------
  // Build splits table
  // -------------------------------------------------------------------------
  const splitCells = new Map(); // key = `${legIdx}-${teamId}`
  LEGS.forEach((leg, i) => {
    const tr = document.createElement('tr');
    tr.dataset.legIdx = i;
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = `${i + 1}. ${leg.name}`;
    tr.appendChild(th);
    TEAMS.forEach((team) => {
      const td = document.createElement('td');
      const split = team.splits[i];
      const prevTotal = i === 0 ? 0 : team.splits[i - 1].total;
      td.textContent = fmtTime(split.total - prevTotal);
      if (split.estimated) td.classList.add('estimated');
      td.dataset.teamId = team.id;
      tr.appendChild(td);
      splitCells.set(`${i}-${team.id}`, td);
    });
    splitsTbody.appendChild(tr);
  });

  // -------------------------------------------------------------------------
  // Render loop
  // -------------------------------------------------------------------------
  let raceTime = 0;            // seconds since common start
  let playing = false;
  let playbackSpeed = 60;
  let lastFrameTs = 0;
  const RACE_END = RACE_DURATION;

  timeTotalEl.textContent = fmtTime(RACE_END);

  function update(t) {
    raceTime = Math.max(0, Math.min(RACE_END, t));

    // Compute per-team state
    const positions = TEAMS.map((team, idx) => {
      const finishTime = team.splits[team.splits.length - 1].total;
      const tCapped = Math.min(raceTime, finishTime);
      const dist = distanceAt(team, tCapped);
      const leg = legAt(team, tCapped);
      const finished = raceTime >= finishTime;
      return { team, idx, dist, leg, finished, finishTime, displayTime: tCapped };
    });

    // Position runners on the path
    positions.forEach((p) => {
      const r = runnerEls[p.idx];
      const pt = pointAtMeters(p.dist);
      r.g.setAttribute('transform', `translate(${pt.x.toFixed(2)} ${pt.y.toFixed(2)})`);
      r.label.setAttribute('x', 0);
      r.label.setAttribute('y', 3);
    });

    // Sort for leaderboard: more distance first; ties by elapsed time.
    const ranked = [...positions].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.dist - a.dist;
    });

    ranked.forEach((p, rankIdx) => {
      const els = standingEls.get(p.team.id);
      els.rank.textContent = rankIdx + 1;
      els.time.textContent = fmtTime(p.displayTime);
      if (p.finished && p.team.overall) {
        els.meta.textContent = `#${p.team.overall.rank} av ${p.team.overall.total} · ${p.team.overall.percentile}`;
        els.progress.textContent = 'i mål';
      } else {
        els.meta.textContent = `Etappe ${Math.min(p.leg, 15)} · ${(p.dist / 1000).toFixed(1)} km`;
        els.progress.textContent = `${Math.round((p.dist / TOTAL_DISTANCE) * 100)}%`;
      }
      els.root.classList.toggle('is-leader', rankIdx === 0);
      els.root.classList.toggle('is-finished', p.finished);
      // Reorder DOM so the visual order matches ranking.
      standingsEl.appendChild(els.root);
    });

    // Active leg highlight in splits + leg readout (use leader's leg)
    const leaderLegIdx = Math.min(ranked[0].leg, 15) - 1;
    legNameEl.textContent = ranked[0].finished
      ? 'Alle i mål'
      : LEGS[leaderLegIdx].name;
    splitsTbody.querySelectorAll('tr').forEach((tr) => {
      tr.classList.toggle('is-active', Number(tr.dataset.legIdx) === leaderLegIdx);
    });

    // Per-team active cell highlight (cell for the leg they're currently on)
    splitCells.forEach((cell) => cell.classList.remove('is-pulse'));
    positions.forEach((p) => {
      if (p.finished) return;
      const idx = Math.min(p.leg, 15) - 1;
      const cell = splitCells.get(`${idx}-${p.team.id}`);
      if (cell) cell.classList.add('is-pulse');
    });

    // Clock + scrubber
    timeElapsedEl.textContent = fmtTime(raceTime);
    const pct = (raceTime / RACE_END) * 1000;
    scrubber.value = String(pct);
    scrubber.style.backgroundSize = `${(raceTime / RACE_END) * 100}% 100%`;
  }

  function tick(ts) {
    if (!playing) return;
    if (!lastFrameTs) lastFrameTs = ts;
    const dt = (ts - lastFrameTs) / 1000;
    lastFrameTs = ts;
    let next = raceTime + dt * playbackSpeed;
    if (next >= RACE_END) {
      next = RACE_END;
      update(next);
      setPlaying(false);
      return;
    }
    update(next);
    requestAnimationFrame(tick);
  }

  function setPlaying(p) {
    playing = p;
    playBtn.classList.toggle('is-playing', p);
    playBtn.setAttribute('aria-label', p ? 'Pause' : 'Spill av');
    if (p) {
      lastFrameTs = 0;
      if (raceTime >= RACE_END) raceTime = 0;
      requestAnimationFrame(tick);
    }
  }

  // -------------------------------------------------------------------------
  // Wire up controls
  // -------------------------------------------------------------------------
  playBtn.addEventListener('click', () => setPlaying(!playing));

  restartBtn.addEventListener('click', () => {
    setPlaying(false);
    update(0);
  });

  scrubber.addEventListener('input', (e) => {
    setPlaying(false);
    const v = Number(e.target.value);
    update((v / 1000) * RACE_END);
  });

  speedBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      speedBtns.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      playbackSpeed = Number(btn.dataset.speed);
    });
  });

  // Initial render
  update(0);
})();
