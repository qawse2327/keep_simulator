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

// ---- Dot rendering helpers ---------------------------------

const DOT_MAX = 24;

function _dot(cls, title) {
  return `<div class="${cls}" title="${title}"></div>`;
}

function _customerDotClass(c) {
  if (c.staffWaiting)                           return 'dot dot-staff-wait';
  if (c.state === CustomerState.FITTING_QUEUE)  return 'dot dot-fit-queue';
  if (c.state === CustomerState.CHECKOUT)       return 'dot dot-checkout';
  return 'dot dot-browse'; // ENTERING or BROWSING
}

function _staffDotClass(s) {
  if (s.state === StaffState.AT_CASHIER)  return 'dot dot-staff dot-staff-cashier';
  if (s.state === StaffState.ASSISTING)   return 'dot dot-staff dot-staff-assisting';
  return 'dot dot-staff dot-staff-idle';
}

// ---- Store map: render (every tick) -----------------------

function _renderStoreMap(simulation) {
  // Bucket customers and staff into zones
  const custByZone  = {};
  const staffByZone = {};
  for (const z of STORE_LAYOUT.zones) {
    custByZone[z.id]  = [];
    staffByZone[z.id] = [];
  }

  for (const c of simulation.customers) {
    if (c.state === CustomerState.EXITED || c.state === CustomerState.ABANDONED) continue;
    const zid = _customerZone(c);
    if (zid && custByZone[zid]) custByZone[zid].push(c);
  }
  for (const s of simulation.staff) {
    const zid = _staffZone(s);
    if (zid && staffByZone[zid]) staffByZone[zid].push(s);
  }

  // Update each zone's dot container
  for (const z of STORE_LAYOUT.zones) {
    const dotsEl = el(`map-dots-${z.id}`);
    if (!dotsEl) continue;

    if (z.id === 'fitting_rooms') {
      // Show the numbered fitting room cells (green = free, red = occupied)
      dotsEl.innerHTML = simulation.fittingRooms.map(r =>
        `<div class="fr-cell ${r.isAvailable ? 'fr-free' : 'fr-occ'}" title="피팅룸 #${r.id} — ${r.isAvailable ? '비어있음' : '사용 중'}">${r.id}</div>`
      ).join('');
    } else {
      // Staff dots first (so they appear beneath customer dots visually)
      const sDots = staffByZone[z.id].map(s =>
        _dot(_staffDotClass(s), `직원 #${s.id} [${s.state}]`)
      );
      const cDots = custByZone[z.id].map(c =>
        _dot(_customerDotClass(c), `#${c.id} ${c.staffWaiting ? '[직원 요청 중]' : '[' + c.state + ']'}`)
      );
      const all   = [...sDots, ...cDots];
      const shown = all.slice(0, DOT_MAX);
      const over  = all.length - shown.length;
      dotsEl.innerHTML = shown.join('') + (over > 0 ? `<span class="dot-overflow">+${over}</span>` : '');
    }
  }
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
  const snap = simulation.metrics.snapshot(simulation);
  _renderMetrics(snap, simulation);
  _renderCompareMetrics(snap);
  _renderStoreMap(simulation);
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
