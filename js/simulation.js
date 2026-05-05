// KEEP Simulator — Tick-based simulation engine
// Mode: existing operation baseline (no KEEP assistance)

class Simulation {
  constructor() {
    this.customers    = [];
    this.staff        = [];
    this.fittingRooms = [];
    this.fittingQueue = []; // customers waiting for a fitting room
    this.staffQueue   = []; // customers waiting for staff assistance

    this.simTime      = 0;  // simulated minutes elapsed
    this.metrics      = new Metrics();
    this.running      = false;
    this._handle      = null;

    this._build();
  }

  // ---- Setup ------------------------------------------------

  _build() {
    const sp = CONFIG.spatial;
    const as = CONFIG.assumptions;

    for (let i = 0; i < sp.num_fitting_rooms.value; i++)
      this.fittingRooms.push(new FittingRoom());

    for (let i = 0; i < as.num_floor_staff.value; i++)
      this.staff.push(new Staff('floor'));

    for (let i = 0; i < as.num_cashier_staff.value; i++)
      this.staff.push(new Staff('cashier'));
  }

  // ---- Controls ---------------------------------------------

  start() {
    if (this.running) return;
    this.running = true;
    const msPerTick = this._msPerTick();
    this._handle = setInterval(() => this._tick(), msPerTick);
  }

  pause() {
    if (!this.running) return;
    this.running = false;
    clearInterval(this._handle);
    this._handle = null;
  }

  reset() {
    this.pause();
    _customerId = _staffId = _fittingRoomId = 0;
    this.customers = this.staff = this.fittingRooms = this.fittingQueue = this.staffQueue = [];
    this.simTime = 0;
    this.metrics.reset();
    this._build();
    if (typeof onSimUpdate === 'function') onSimUpdate(this);
  }

  setSpeed(multiplier) {
    CONFIG.assumptions.sim_speed_multiplier.value = multiplier;
    if (this.running) { this.pause(); this.start(); }
  }

  _msPerTick() {
    // 1 tick = tick_duration_min simulated minutes
    // At speed S, 1 real second = S simulated minutes
    // → ms per tick = (tick_duration_min / S) * 1000
    const S   = CONFIG.assumptions.sim_speed_multiplier.value;
    const tdm = CONFIG.assumptions.tick_duration_min.value;
    return Math.max(50, (tdm / S) * 1000);
  }

  // ---- Main tick --------------------------------------------

  _tick() {
    this.simTime += CONFIG.assumptions.tick_duration_min.value;

    this._generateArrivals();
    this._updateCustomers();
    this._processStaffRequests();
    this._processQueue();

    if (typeof onSimUpdate === 'function') onSimUpdate(this);
  }

  // ---- Time-of-day helpers ----------------------------------

  /** Absolute minutes from midnight for the current sim moment. */
  clockMinutes() {
    return CONFIG.schedule.open_hour.value * 60 + CONFIG.schedule.open_min.value + this.simTime;
  }

  /** Current store clock hour based on absolute wall time. */
  storeHour() {
    return Math.floor(this.clockMinutes() / 60);
  }

  /** Arrival multiplier for the current simulated hour. Returns 0 when closed. */
  _arrivalMultiplier() {
    const now      = this.clockMinutes();
    const closeAbs = CONFIG.schedule.close_hour.value * 60 + CONFIG.schedule.close_min.value;
    if (now >= closeAbs) return 0;
    const hour  = Math.floor(now / 60);
    const entry = CONFIG.schedule.hourly_curve.find(e => e.hour === hour);
    return entry ? entry.mult : 1.0;
  }

  /** Human-readable period label for the current simulated hour. */
  currentPeriod() {
    const now      = this.clockMinutes();
    const closeAbs = CONFIG.schedule.close_hour.value * 60 + CONFIG.schedule.close_min.value;
    if (now >= closeAbs) return '마감';
    const hour  = Math.floor(now / 60);
    const entry = CONFIG.schedule.hourly_curve.find(e => e.hour === hour);
    return entry ? entry.period : '';
  }

  // ---- Customer generation ----------------------------------

  _generateArrivals() {
    const mult = this._arrivalMultiplier();
    if (mult === 0) return; // store is closed

    const rate   = CONFIG.assumptions.arrival_rate_per_hour.value * mult;
    const td     = CONFIG.assumptions.tick_duration_min.value;
    const lambda = (rate / 60) * td; // expected arrivals this tick
    const n      = samplePoisson(lambda);

    for (let i = 0; i < n; i++) {
      const c = new Customer(this.simTime);
      this.customers.push(c);
      this.metrics.recordEntry();
      c.state          = CustomerState.BROWSING;
      c.stateEnteredAt = this.simTime;
      this.metrics.log(this.simTime, `고객 #${c.id} 입장`);
    }
  }

  // ---- State machine update ---------------------------------

  _updateCustomers() {
    for (const c of this.customers) {
      if (c.state === CustomerState.EXITED || c.state === CustomerState.ABANDONED) continue;

      const elapsed = this.simTime - c.stateEnteredAt;

      switch (c.state) {

        case CustomerState.BROWSING:
          // Per-tick early exit (boredom / no interest)
          if (CONFIG.survey.browse_exit_rate.value > 0 &&
              Math.random() < CONFIG.survey.browse_exit_rate.value) {
            c.state    = CustomerState.EXITED;
            c.exitTime = this.simTime;
            this.metrics.recordExit();
            this.metrics.log(this.simTime, `고객 #${c.id} 관심 없어 이탈`);
            break;
          }
          // One-shot staff request trigger
          if (c.needsStaff && this.simTime >= c.staffRequestAt) {
            c.needsStaff    = false; // prevent re-trigger
            c.staffWaiting  = true;
            this.staffQueue.push(c);
            this.metrics.recordStaffRequest();
            this.metrics.log(this.simTime, `고객 #${c.id} 직원 도움 요청`);
          }
          // Browse time elapsed
          if (elapsed >= c.browseTime) {
            if (c.staffWaiting) {
              this.staffQueue = this.staffQueue.filter(x => x !== c);
              c.staffWaiting  = false;
              this.metrics.recordStaffUnresolved();
              this.metrics.log(this.simTime, `고객 #${c.id} 직원 도움 없이 이탈`);
              if (Math.random() < CONFIG.survey.unresolved_abandon_prob.value) {
                c.state    = CustomerState.ABANDONED;
                c.exitTime = this.simTime;
                this.metrics.recordAbandonment();
                this.metrics.log(this.simTime, `고객 #${c.id} 직원 미처리로 이탈`);
                break;
              }
            }
            if (c.willAttemptFitting) {
              this._joinFittingQueue(c);
            } else {
              this._decideAndLeave(c, /*fittingDone=*/false);
            }
          }
          break;

        case CustomerState.FITTING_QUEUE: {
          const waited = this.simTime - c.fittingQueueEnteredAt;
          if (waited >= c.abandonThreshold) {
            // Give up on fitting room
            this.fittingQueue = this.fittingQueue.filter(x => x !== c);
            this.metrics.recordAbandonment();
            this.metrics.log(this.simTime, `고객 #${c.id} 피팅 대기 포기 (${waited.toFixed(0)}분 대기)`);
            this._decideAndLeave(c, /*fittingDone=*/false);
          }
          break;
        }

        case CustomerState.FITTING:
          if (c.needsStaffInFitting && this.simTime >= c.staffInFittingRequestAt) {
            c.needsStaffInFitting = false;
            c.staffWaiting        = true;
            this.staffQueue.push(c);
            this.metrics.recordStaffRequest();
            this.metrics.log(this.simTime, `고객 #${c.id} 피팅룸에서 직원 호출 (KEEP 태그)`);
          }
          if (elapsed >= c.fittingTime) {
            this._exitFittingRoom(c);
          }
          break;

        case CustomerState.CHECKOUT:
          if (elapsed >= CONFIG.survey.avg_checkout_time_min.value) {
            c.state    = CustomerState.EXITED;
            c.exitTime = this.simTime;
            this.metrics.recordExit();
            this.metrics.log(this.simTime, `고객 #${c.id} 구매 후 퇴장`);
          }
          break;
      }
    }
  }

  // ---- Helper transitions -----------------------------------

  _joinFittingQueue(c) {
    c.state                  = CustomerState.FITTING_QUEUE;
    c.stateEnteredAt         = this.simTime;
    c.fittingQueueEnteredAt  = this.simTime;
    this.fittingQueue.push(c);
    this.metrics.recordFittingAttempt();
    this.metrics.log(this.simTime, `고객 #${c.id} 피팅 대기열 합류 (대기: ${this.fittingQueue.length}명)`);
  }

  _exitFittingRoom(c) {
    const room = this.fittingRooms.find(r => r.currentCustomer === c);
    if (room) room.release();

    c.staffWaiting = false; // clear so stale-queue filter removes any pending tag request
    const waitTime = (c.fittingStartedAt - c.fittingQueueEnteredAt);
    this.metrics.recordFittingCompletion(waitTime);
    this.metrics.log(this.simTime, `고객 #${c.id} 피팅 완료 (대기 ${waitTime.toFixed(1)}분)`);

    this._decideAndLeave(c, /*fittingDone=*/true);
  }

  _decideAndLeave(c, fittingDone) {
    const prob = fittingDone
      ? CONFIG.survey.purchase_prob_after_fitting.value
      : CONFIG.survey.purchase_prob_no_fitting.value;

    c.willPurchase = Math.random() < prob;

    if (c.willPurchase) {
      c.state        = CustomerState.CHECKOUT;
      c.stateEnteredAt = this.simTime;
      this.metrics.log(this.simTime, `고객 #${c.id} 계산대로 이동`);
    } else {
      c.state    = CustomerState.EXITED;
      c.exitTime = this.simTime;
      this.metrics.recordExit();
      this.metrics.log(this.simTime, `고객 #${c.id} 미구매 퇴장`);
    }
  }

  // ---- Staff request processor ------------------------------

  _processStaffRequests() {
    // Release staff whose assist is finished
    for (const s of this.staff) {
      if (s.state === StaffState.ASSISTING && this.simTime >= s.busyUntil) {
        this.metrics.log(this.simTime, `직원 #${s.id} 응대 완료`);
        s.state          = StaffState.IDLE;
        s.currentCustomer = null;
        s.busyUntil      = 0;
      }
    }

    // Drop stale entries (customer moved on while waiting)
    this.staffQueue = this.staffQueue.filter(c => c.staffWaiting);

    // Assign idle floor staff to waiting customers
    for (const s of this.staff) {
      if (this.staffQueue.length === 0) break;
      if (s.role !== 'floor' || s.state !== StaffState.IDLE) continue;

      const c          = this.staffQueue.shift();
      s.state          = StaffState.ASSISTING;
      s.currentCustomer = c;
      const totalAssistMin = CONFIG.survey.request_to_staff_seen_time_min.value
                           + CONFIG.survey.staff_seen_to_ready_time_min.value;
      s.busyUntil      = this.simTime + totalAssistMin;
      c.staffWaiting   = false;
      this.metrics.recordStaffAssist();
      this.metrics.log(this.simTime, `직원 #${s.id} → 고객 #${c.id} 응대 시작 (${totalAssistMin}분)`);
    }
  }

  // ---- Fitting room queue processor -------------------------

  _processQueue() {
    for (const room of this.fittingRooms) {
      if (!room.isAvailable || this.fittingQueue.length === 0) continue;

      // Take next valid customer from queue
      let next = null;
      while (this.fittingQueue.length > 0) {
        const candidate = this.fittingQueue[0];
        if (candidate.state === CustomerState.FITTING_QUEUE) {
          next = this.fittingQueue.shift();
          break;
        }
        this.fittingQueue.shift(); // stale entry, discard
      }
      if (!next) continue;

      room.occupy(next, this.simTime);
      next.state            = CustomerState.FITTING;
      next.stateEnteredAt   = this.simTime;
      next.fittingStartedAt = this.simTime;
      if (next.needsStaffInFitting) {
        next.staffInFittingRequestAt = this.simTime + Math.random() * next.fittingTime * 0.6;
      }
      this.metrics.log(
        this.simTime,
        `고객 #${next.id} 피팅룸 #${room.id} 입실 (대기 ${(this.simTime - next.fittingQueueEnteredAt).toFixed(1)}분)`
      );
    }
  }
}
