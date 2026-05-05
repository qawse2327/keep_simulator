// KEEP Simulator — UI controller (Nowon baseline)

let sim = null;

// ---- Helpers -----------------------------------------------

function fmtClock(absMinutes) {
  const h = Math.floor(absMinutes / 60) % 24;
  const m = Math.floor(absMinutes % 60);
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

function el(id) { return document.getElementById(id); }

// ---- Baseline summary panel --------------------------------

function _renderSummaryPanel() {
  const info = NOWON_BASELINE_INFO;
  const grid = el('bs-grid');
  if (!grid) return;

  const rows = [
    ['Store',              info.name],
    ['Scenario',          info.scenario],
    ['Traffic Level',     info.traffic_level],
    ['Total Staff',       info.total_staff_count],
    ['Fitting Rooms',     info.fitting_room_count],
    ['Fitting Queue',     info.fitting_queue_status],
    ['Main Request Type', info.main_request_type],
    ['Post-fitting Flow', info.post_fitting_flow],
  ];

  grid.innerHTML = rows.map(([label, val]) =>
    `<div class="bs-item"><span class="bs-label">${label}</span><span class="bs-val">${val}</span></div>`
  ).join('');

  const noteEl = el('bs-note');
  if (noteEl) noteEl.textContent = info.data_note;
}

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

// Nowon uses 'central_display' (not 'central_tables' as in Jamsil)
const BROWSE_ZONES = ['front_display', 'menswear_zone', 'womenswear_zone', 'central_display'];
const IDLE_STAFF_ZONES = ['menswear_zone', 'womenswear_zone', 'central_display'];

function _browseZone(c) { return BROWSE_ZONES[c.id % BROWSE_ZONES.length]; }

function _customerZone(c) {
  switch (c.state) {
    case CustomerState.ENTERING:      return 'entrance';
    case CustomerState.BROWSING:      return _browseZone(c);
    case CustomerState.FITTING_QUEUE: return 'fitting_queue';
    case CustomerState.FITTING:       return 'fitting_rooms';
    case CustomerState.CHECKOUT:      return 'cashier';
    default: return null; // EXITED / ABANDONED — not rendered
  }
}

function _staffZone(s) {
  if (s.state === StaffState.AT_CASHIER) return 'cashier';
  if (s.state === StaffState.ASSISTING && s.currentCustomer) return _browseZone(s.currentCustomer);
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
  return 'dot dot-browse';
}

function _staffDotClass(s) {
  if (s.state === StaffState.AT_CASHIER)  return 'dot dot-staff dot-staff-cashier';
  if (s.state === StaffState.ASSISTING)   return 'dot dot-staff dot-staff-assisting';
  return 'dot dot-staff dot-staff-idle';
}

// ---- Store map: render (every tick) -----------------------

function _renderStoreMap(simulation) {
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

  for (const z of STORE_LAYOUT.zones) {
    const dotsEl = el(`map-dots-${z.id}`);
    if (!dotsEl) continue;

    if (z.id === 'fitting_rooms') {
      dotsEl.innerHTML = simulation.fittingRooms.map(r =>
        `<div class="fr-cell ${r.isAvailable ? 'fr-free' : 'fr-occ'}" title="Room #${r.id} — ${r.isAvailable ? 'free' : 'occupied'}">${r.id}</div>`
      ).join('');
    } else {
      const sDots = staffByZone[z.id].map(s =>
        _dot(_staffDotClass(s), `Staff #${s.id} [${s.state}]`)
      );
      const cDots = custByZone[z.id].map(c =>
        _dot(_customerDotClass(c), `#${c.id} ${c.staffWaiting ? '[needs staff]' : '[' + c.state.toLowerCase() + ']'}`)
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
  el('sim-mult').textContent   = mult > 0 ? `${mult.toFixed(1)}×` : 'closed';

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
  const openMin = CONFIG.schedule.open_hour.value * 60;
  const entries = [...log].reverse().slice(0, 30);
  el('event-log').innerHTML = entries.map(e =>
    `<div class="log-row"><span class="log-t">[${fmtClock(e.t + openMin)}]</span>${e.msg}</div>`
  ).join('');
}

// ---- Main update hook (every tick) -------------------------

function onSimUpdate(simulation) {
  const snap = simulation.metrics.snapshot(simulation);
  _renderMetrics(snap, simulation);
  _renderStoreMap(simulation);
  _renderLog(simulation.metrics.eventLog);
}

// ---- Init --------------------------------------------------

document.addEventListener('DOMContentLoaded', () => {
  _renderSummaryPanel();
  _buildStoreMap();
  sim = new Simulation();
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
    sim.reset();
    el('btn-start').disabled = false;
    el('btn-pause').disabled = true;
  });

  el('speed-select').addEventListener('change', e => {
    sim.setSpeed(parseInt(e.target.value, 10));
  });
});
