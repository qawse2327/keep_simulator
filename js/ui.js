// KEEP Simulator — UI controller

let sim = null;
let currentMode = 'analog';

// ---- Mode preset loader ------------------------------------

function _applyPreset(modeName) {
  const p = PRESETS[modeName];
  for (const [k, v] of Object.entries(p.survey))      CONFIG.survey[k].value      = v;
  for (const [k, v] of Object.entries(p.assumptions)) CONFIG.assumptions[k].value = v;
  for (const [k, v] of Object.entries(p.spatial))     CONFIG.spatial[k].value     = v;

  currentMode = modeName;
  el('mode-badge').textContent = p.label;

  const isAnalog = modeName === 'analog';
  el('btn-mode-analog').className = 'mode-btn' + (isAnalog  ? ' analog-active' : '');
  el('btn-mode-keep').className   = 'mode-btn' + (!isAnalog ? ' keep-active'   : '');

  _syncInputsFromConfig();

  sim.reset();
  el('btn-start').disabled = false;
  el('btn-pause').disabled = true;
}

function _pad2(n) { return String(n).padStart(2, '0'); }

function _syncInputsFromConfig() {
  // Date: default to today if not set
  if (!el('v-date').value) el('v-date').value = new Date().toISOString().split('T')[0];

  // Times
  el('v-start-time').value = `${_pad2(CONFIG.schedule.open_hour.value)}:${_pad2(CONFIG.schedule.open_min.value)}`;
  el('v-end-time').value   = `${_pad2(CONFIG.schedule.close_hour.value)}:${_pad2(CONFIG.schedule.close_min.value)}`;

  // Basic
  el('v-arrival').value     = CONFIG.assumptions.arrival_rate_per_hour.value;
  el('v-staff-count').value = CONFIG.assumptions.num_floor_staff.value;
  el('v-rooms').value       = CONFIG.spatial.num_fitting_rooms.value;
  el('v-fit-prob').value    = CONFIG.survey.fitting_attempt_probability.value;
  el('v-staff-prob').value  = CONFIG.survey.staff_request_probability.value;
  el('v-abandon').value     = CONFIG.survey.abandonment_queue_threshold_min.value;
  el('v-seen-time').value   = CONFIG.survey.request_to_staff_seen_time_min.value;
  el('v-ready-time').value  = CONFIG.survey.staff_seen_to_ready_time_min.value;

  // Advanced
  el('v-tag-rate').value     = CONFIG.survey.tag_to_request_rate.value;
  el('v-unres-abandon').value= CONFIG.survey.unresolved_abandon_prob.value;
  el('v-browse-exit').value  = CONFIG.survey.browse_exit_rate.value;
  el('v-extra-req').value    = CONFIG.survey.extra_request_probability.value;
  el('v-post-thresh').value  = CONFIG.survey.post_request_abandon_threshold_min.value;
  el('v-post-rate').value    = CONFIG.survey.post_request_abandon_rate.value;

  _updateDateDisplay();
}

function _updateDateDisplay() {
  const raw = el('v-date').value;
  if (!raw) { el('sim-date').textContent = ''; return; }
  const d   = new Date(raw + 'T00:00:00');
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  el('sim-date').textContent =
    `${d.getFullYear()}년 ${d.getMonth()+1}월 ${d.getDate()}일 (${days[d.getDay()]})`;
}

function _wireVarInputs() {
  const bind = (id, setter) => el(id).addEventListener('change', e => {
    const v = parseFloat(e.target.value);
    if (!isNaN(v)) setter(v);
  });

  // Date display (no sim effect)
  el('v-date').addEventListener('change', _updateDateDisplay);

  // Time inputs → CONFIG.schedule
  el('v-start-time').addEventListener('change', e => {
    const [h, m] = e.target.value.split(':').map(Number);
    CONFIG.schedule.open_hour.value = h;
    CONFIG.schedule.open_min.value  = m;
  });
  el('v-end-time').addEventListener('change', e => {
    const [h, m] = e.target.value.split(':').map(Number);
    CONFIG.schedule.close_hour.value = h;
    CONFIG.schedule.close_min.value  = m;
  });

  // Basic
  bind('v-arrival',     v => { CONFIG.assumptions.arrival_rate_per_hour.value     = v; });
  bind('v-staff-count', v => { CONFIG.assumptions.num_floor_staff.value            = v; });
  bind('v-rooms',       v => { CONFIG.spatial.num_fitting_rooms.value              = v; });
  bind('v-fit-prob',    v => { CONFIG.survey.fitting_attempt_probability.value     = v; });
  bind('v-staff-prob',  v => { CONFIG.survey.staff_request_probability.value       = v; });
  bind('v-abandon',     v => { CONFIG.survey.abandonment_queue_threshold_min.value = v; });
  bind('v-seen-time',   v => { CONFIG.survey.request_to_staff_seen_time_min.value  = v; });
  bind('v-ready-time',  v => { CONFIG.survey.staff_seen_to_ready_time_min.value    = v; });

  // Advanced (wired)
  bind('v-tag-rate',      v => { CONFIG.survey.tag_to_request_rate.value        = v; });
  bind('v-unres-abandon', v => { CONFIG.survey.unresolved_abandon_prob.value    = v; });
  bind('v-browse-exit',   v => { CONFIG.survey.browse_exit_rate.value           = v; });
}

// ---- Helpers -----------------------------------------------

function fmtClock(absMinutes) {
  const h = Math.floor(absMinutes / 60) % 24;
  const m = Math.floor(absMinutes % 60);
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

function el(id) { return document.getElementById(id); }

// ---- Store map: build structure once on init ---------------

function _buildStoreMap() {
  const mapEl = el('store-map');
  if (!mapEl) return;
  mapEl.style.width  = STORE_LAYOUT.canvasWidth  + 'px';
  mapEl.style.height = STORE_LAYOUT.canvasHeight + 'px';

  for (const z of STORE_LAYOUT.zones) {
    const zoneDiv = document.createElement('div');
    zoneDiv.id        = `map-zone-${z.id}`;
    zoneDiv.className = `map-zone mz-${z.id}`;
    zoneDiv.style.cssText = `left:${z.x}px;top:${z.y}px;width:${z.width}px;height:${z.height}px`;
    zoneDiv.title = z.note;

    const labelDiv = document.createElement('div');
    labelDiv.className   = 'map-zone-label';
    labelDiv.textContent = z.label;

    const dotsDiv = document.createElement('div');
    dotsDiv.id        = `map-dots-${z.id}`;
    dotsDiv.className = z.id === 'fitting_rooms'
      ? 'map-zone-dots mz-rooms-grid'
      : 'map-zone-dots';

    zoneDiv.appendChild(labelDiv);
    zoneDiv.appendChild(dotsDiv);
    mapEl.appendChild(zoneDiv);
  }

  // Absolute overlay — agent dots are positioned here
  const agentLayer = document.createElement('div');
  agentLayer.id = 'agent-layer';
  mapEl.appendChild(agentLayer);

  _startAgentRAF();
}

// ---- Agent movement layer ----------------------------------

// key → { el, x, y, tx, ty }
const _agentStates     = new Map();
// key → timeout id (fade-out timer)
const _agentExitTimers = new Map();

function _agentKey(type, id) { return type + '_' + id; }

// Quasi-random but deterministic scatter within a zone (golden-ratio sequence)
function _stableZonePos(zoneId, entityId) {
  const z = STORE_LAYOUT.zones.find(z => z.id === zoneId);
  if (!z) return null;
  const phi = 0.618033988749895;
  const u   = (entityId * phi)       % 1;
  const v   = (entityId * phi * 2.0 + 0.3) % 1;
  const padX = 14, padY = 24;
  const iw   = Math.max(0, z.width  - padX * 2);
  const ih   = Math.max(0, z.height - padY * 2);
  return { x: z.x + padX + u * iw, y: z.y + padY + v * ih };
}

function _customerAgentClass(c) {
  if (c.staffWaiting)                          return 'agent agent-customer agent-staff-wait';
  if (c.state === CustomerState.FITTING_QUEUE) return 'agent agent-customer agent-fit-queue';
  if (c.state === CustomerState.FITTING)       return 'agent agent-customer agent-fitting';
  if (c.state === CustomerState.CHECKOUT)      return 'agent agent-customer agent-checkout';
  return 'agent agent-customer agent-browse';
}

function _staffAgentClass(s) {
  if (s.state === StaffState.AT_CASHIER) return 'agent agent-staff agent-staff-cashier';
  if (s.state === StaffState.ASSISTING)  return 'agent agent-staff agent-staff-assisting';
  return 'agent agent-staff agent-staff-idle';
}

function _clearAllAgents() {
  for (const a of _agentStates.values())    a.el.remove();
  for (const t of _agentExitTimers.values()) clearTimeout(t);
  _agentStates.clear();
  _agentExitTimers.clear();
}

// Continuous RAF loop — lerps every agent 2% toward its target per frame.
// At 60 fps a 300 px journey takes ~2.5 s, clearly visible.
let _rafStarted = false;
function _startAgentRAF() {
  if (_rafStarted) return;
  _rafStarted = true;
  function loop() {
    for (const a of _agentStates.values()) {
      const dx = a.tx - a.x;
      const dy = a.ty - a.y;
      if (Math.abs(dx) > 0.3 || Math.abs(dy) > 0.3) {
        a.x += dx * 0.02;
        a.y += dy * 0.02;
        a.el.style.left = Math.round(a.x) + 'px';
        a.el.style.top  = Math.round(a.y) + 'px';
      }
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

// Create or update a visible agent; spawns customers at entrance for entry animation
function _upsertAgent(key, entityId, layer, zoneId, cls, title) {
  const pos = _stableZonePos(zoneId, entityId);
  if (!pos) return;

  if (_agentExitTimers.has(key)) {
    clearTimeout(_agentExitTimers.get(key));
    _agentExitTimers.delete(key);
  }

  let a = _agentStates.get(key);
  if (!a) {
    // Customers spawn at entrance and walk to their first zone (visible entry animation)
    const spawnPos = key.startsWith('c_')
      ? (_stableZonePos('entrance', entityId) || pos)
      : pos;

    const agentEl = document.createElement('div');
    // Label: C1…Cn for customers, S1…Sn for staff
    agentEl.textContent = key.startsWith('c_') ? 'C' + entityId : 'S' + entityId;
    agentEl.style.left  = Math.round(spawnPos.x) + 'px';
    agentEl.style.top   = Math.round(spawnPos.y) + 'px';
    // Set class BEFORE appending so the browser records opacity:0 as the start state.
    // Then on the next rAF we flip to agent-visible, triggering the CSS fade-in.
    agentEl.className = cls;
    layer.appendChild(agentEl);
    requestAnimationFrame(() => agentEl.classList.add('agent-visible'));

    a = { el: agentEl, x: spawnPos.x, y: spawnPos.y, tx: pos.x, ty: pos.y };
    _agentStates.set(key, a);
  } else {
    // Update class (color/state change) without touching textContent or position
    a.el.className = cls + ' agent-visible';
  }

  a.el.title = title;
  a.tx = pos.x;
  a.ty = pos.y;
}

// Begin opacity fade-out, then remove element and state entry
function _fadeOutAgent(key) {
  const a = _agentStates.get(key);
  if (!a || _agentExitTimers.has(key)) return;
  a.el.classList.remove('agent-visible');
  a.el.classList.add('agent-exiting');
  const timer = setTimeout(() => {
    const ag = _agentStates.get(key);
    if (ag) { ag.el.remove(); _agentStates.delete(key); }
    _agentExitTimers.delete(key);
  }, 600);
  _agentExitTimers.set(key, timer);
}

function _renderAgents(simulation) {
  const layer = document.getElementById('agent-layer');
  if (!layer) return;

  const activeSeen = new Set();

  for (const c of simulation.customers) {
    const key = _agentKey('c', c.id);
    if (c.state === CustomerState.EXITED || c.state === CustomerState.ABANDONED) {
      _fadeOutAgent(key);
    } else {
      const zoneId = _customerZone(c);
      if (zoneId) {
        activeSeen.add(key);
        _upsertAgent(key, c.id, layer, zoneId, _customerAgentClass(c),
          `#${c.id} ${c.staffWaiting ? '[직원 요청 중]' : '[' + c.state + ']'}`);
      }
    }
  }

  for (const s of simulation.staff) {
    const key = _agentKey('s', s.id);
    activeSeen.add(key);
    _upsertAgent(key, s.id, layer, _staffZone(s), _staffAgentClass(s),
      `직원 #${s.id} [${s.state}]`);
  }

  // Orphan cleanup after reset (IDs restart from 0, old keys won't be in activeSeen)
  for (const [key, a] of _agentStates) {
    if (!activeSeen.has(key) && !_agentExitTimers.has(key)) {
      a.el.remove();
      _agentStates.delete(key);
    }
  }
}

// ---- Zone mapping: state → zone id -------------------------

// 4 browse sub-zones; customer assigned by ID (stable, display-only)
const BROWSE_ZONES = ['front_display', 'menswear_zone', 'womenswear_zone', 'central_tables'];

// Idle staff rotate across the 3 apparel/table zones (not front_display)
const IDLE_STAFF_ZONES = ['menswear_zone', 'womenswear_zone', 'central_tables'];

function _browseZone(c) { return BROWSE_ZONES[c.id % BROWSE_ZONES.length]; }

function _customerZone(c) {
  switch (c.state) {
    case CustomerState.ENTERING:      return 'entrance';
    case CustomerState.BROWSING:      return _browseZone(c); // orange if staffWaiting, same zone
    case CustomerState.FITTING_QUEUE: return 'fitting_queue';
    case CustomerState.FITTING:       return 'fitting_rooms';
    case CustomerState.CHECKOUT:      return 'cashier';
    default: return null; // EXITED / ABANDONED — not rendered
  }
}

function _staffZone(s) {
  if (s.state === StaffState.AT_CASHIER) return 'cashier';
  // Assisting: appear in the same browse zone as their customer
  if (s.state === StaffState.ASSISTING && s.currentCustomer) return _browseZone(s.currentCustomer);
  // Idle floor staff distributed across menswear / womenswear / central tables
  return IDLE_STAFF_ZONES[s.id % IDLE_STAFF_ZONES.length];
}

// ---- Store map: render (every tick) -----------------------

function _renderStoreMap(simulation) {
  // Only update fitting-room status cells; all entity movement is in _renderAgents
  const dotsEl = el('map-dots-fitting_rooms');
  if (!dotsEl) return;
  dotsEl.innerHTML = simulation.fittingRooms.map(r =>
    `<div class="fr-cell ${r.isAvailable ? 'fr-free' : 'fr-occ'}" title="피팅룸 #${r.id} — ${r.isAvailable ? '비어있음' : '사용 중'}">${r.id}</div>`
  ).join('');
}

// ---- Metrics panel -----------------------------------------

function _renderMetrics(snap, simulation) {
  const mult = simulation._arrivalMultiplier();
  el('sim-time').textContent   = fmtClock(simulation.clockMinutes());
  el('sim-period').textContent = simulation.currentPeriod();
  el('sim-mult').textContent   = mult > 0 ? `${mult.toFixed(1)}×` : '마감';

  el('m-entered').textContent      = snap.totalEntered;
  el('m-in-store').textContent     = snap.currentInStore;
  el('m-fit-attempts').textContent = snap.fittingAttempts;
  el('m-fit-active').textContent   = snap.activeFittingRooms;
  el('m-fit-queue').textContent    = snap.fittingQueueLen;
  el('m-fit-done').textContent     = snap.fittingCompletions;
  el('m-abandoned').textContent    = snap.abandonedCount;
  el('m-avg-wait').textContent     = snap.avgWaitMin;
  el('m-exited').textContent       = snap.exitedCount;
  el('m-staff-req').textContent    = snap.staffRequests;
  el('m-staff-done').textContent   = snap.staffAssists;
  el('m-staff-unres').textContent  = snap.staffUnresolved;
}

// ---- Event log ---------------------------------------------

function _renderLog(log) {
  const openMin = CONFIG.schedule.open_hour.value * 60 + CONFIG.schedule.open_min.value;
  const entries = [...log].reverse().slice(0, 30);
  el('event-log').innerHTML = entries.map(e =>
    `<div class="log-row"><span class="log-t">[${fmtClock(e.t + openMin)}]</span>${e.msg}</div>`
  ).join('');
}

// ---- Comparison metrics panel ------------------------------

function _renderCompareMetrics(snap) {
  const seen  = CONFIG.survey.request_to_staff_seen_time_min.value;
  const ready = CONFIG.survey.staff_seen_to_ready_time_min.value;
  el('cm-seen-time').textContent    = seen.toFixed(1);
  el('cm-ready-time').textContent   = ready.toFixed(1);
  el('cm-total-time').textContent   = (seen + ready).toFixed(1);
  el('cm-avg-wait').textContent     = snap.avgWaitMin;
  el('cm-abandon-rate').textContent = snap.abandonmentRate;
  el('cm-unresolved').textContent   = snap.staffUnresolved;
}

// ---- Main update hook (every tick) -------------------------

function onSimUpdate(simulation) {
  if (simulation.simTime === 0) _clearAllAgents();
  const snap = simulation.metrics.snapshot(simulation);
  _renderMetrics(snap, simulation);
  _renderCompareMetrics(snap);
  _renderStoreMap(simulation);
  _renderAgents(simulation);
  _renderLog(simulation.metrics.eventLog);
}

// ---- Init --------------------------------------------------

document.addEventListener('DOMContentLoaded', () => {
  _buildStoreMap();
  sim = new Simulation();
  _syncInputsFromConfig();
  _wireVarInputs();
  el('btn-mode-analog').addEventListener('click', () => _applyPreset('analog'));
  el('btn-mode-keep').addEventListener('click',   () => _applyPreset('keep_assisted'));

  // 3D map toggle (visual only)
  el('btn-3d').addEventListener('click', () => {
    const mapEl = el('store-map');
    const scroll = mapEl.parentElement;
    mapEl.classList.toggle('map-3d');
    el('btn-3d').classList.toggle('active');
    scroll.style.overflow = mapEl.classList.contains('map-3d') ? 'visible' : '';
  });

  // Advanced settings toggle
  el('toggle-advanced').addEventListener('click', () => {
    const grid = el('advanced-grid');
    const open = grid.style.display !== 'none';
    grid.style.display            = open ? 'none' : 'grid';
    el('toggle-advanced').textContent = open ? '고급 설정 ▸' : '고급 설정 ▾';
  });

  onSimUpdate(sim);

  el('btn-start').addEventListener('click', () => {
    sim.start();
    el('btn-start').disabled = true;
    el('btn-pause').disabled = false;
  });

  el('btn-pause').addEventListener('click', () => {
    sim.pause();
    el('btn-start').disabled = false;
    el('btn-pause').disabled = true;
  });

  el('btn-reset').addEventListener('click', () => {
    sim.reset();               // simulation.reset() calls onSimUpdate() internally
    el('btn-start').disabled = false;
    el('btn-pause').disabled = true;
  });

  el('speed-select').addEventListener('change', e => {
    sim.setSpeed(parseInt(e.target.value, 10));
  });
});
