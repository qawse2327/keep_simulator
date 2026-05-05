// KEEP Simulator — Metrics collector

class Metrics {
  constructor() {
    this.reset();
  }

  reset() {
    this.totalEntered       = 0;
    this.fittingAttempts    = 0;
    this.fittingCompletions = 0;
    this.abandonedCount     = 0;
    this.exitedCount        = 0;

    this._totalWaitTime = 0; // sum of fitting-queue wait times
    this._waitSamples   = 0;

    // Staff interruption metrics
    this.staffRequestsTotal  = 0; // customers who raised a staff request
    this.staffAssistsTotal   = 0; // requests that were fulfilled
    this.staffUnresolvedTotal = 0; // customer left before staff arrived

    this.eventLog = []; // [{t, msg}], capped at 200
  }

  recordEntry()           { this.totalEntered++; }
  recordFittingAttempt()  { this.fittingAttempts++; }
  recordAbandonment()     { this.abandonedCount++; }
  recordExit()            { this.exitedCount++; }
  recordStaffRequest()    { this.staffRequestsTotal++; }
  recordStaffAssist()     { this.staffAssistsTotal++; }
  recordStaffUnresolved() { this.staffUnresolvedTotal++; }

  recordFittingCompletion(waitMinutes) {
    this.fittingCompletions++;
    this._totalWaitTime += waitMinutes;
    this._waitSamples++;
  }

  avgWaitMin() {
    return this._waitSamples > 0
      ? (this._totalWaitTime / this._waitSamples).toFixed(1)
      : '—';
  }

  log(simTime, msg) {
    this.eventLog.push({ t: simTime, msg });
    if (this.eventLog.length > 200) this.eventLog.shift();
  }

  /** Live snapshot for UI rendering. Requires the live Simulation object. */
  snapshot(sim) {
    const active = sim.customers.filter(
      c => c.state !== CustomerState.EXITED && c.state !== CustomerState.ABANDONED
    );
    return {
      totalEntered:        this.totalEntered,
      fittingAttempts:     this.fittingAttempts,
      fittingCompletions:  this.fittingCompletions,
      abandonedCount:      this.abandonedCount,
      exitedCount:         this.exitedCount,
      avgWaitMin:          this.avgWaitMin(),
      currentInStore:      active.length,
      activeFittingRooms:  sim.fittingRooms.filter(r => !r.isAvailable).length,
      fittingQueueLen:     sim.fittingQueue.length,
      // Staff interruption
      staffRequests:       this.staffRequestsTotal,
      staffAssists:        this.staffAssistsTotal,
      staffUnresolved:     this.staffUnresolvedTotal,
      staffQueueLen:       sim.staffQueue.length,
      // Comparison metrics
      abandonmentRate: this.fittingAttempts > 0
        ? ((this.abandonedCount / this.fittingAttempts) * 100).toFixed(1) + '%'
        : '—',
    };
  }
}
