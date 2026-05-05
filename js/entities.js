// KEEP Simulator — Entity definitions and state enums

// ----------------------------------------------------------------
// State enums
// ----------------------------------------------------------------

const CustomerState = {
  ENTERING:      'ENTERING',
  BROWSING:      'BROWSING',
  FITTING_QUEUE: 'FITTING_QUEUE',
  FITTING:       'FITTING',
  CHECKOUT:      'CHECKOUT',
  EXITED:        'EXITED',
  ABANDONED:     'ABANDONED',
};

const StaffState = {
  IDLE:             'IDLE',
  ASSISTING:        'ASSISTING',
  AT_CASHIER:       'AT_CASHIER',
  MANAGING_FITTING: 'MANAGING_FITTING',
};

const FittingRoomState = {
  AVAILABLE: 'AVAILABLE',
  OCCUPIED:  'OCCUPIED',
};

// ----------------------------------------------------------------
// ID counters (reset by Simulation on reset)
// ----------------------------------------------------------------
let _customerId    = 0;
let _staffId       = 0;
let _fittingRoomId = 0;

// ----------------------------------------------------------------
// Customer
// ----------------------------------------------------------------
class Customer {
  constructor(arrivalTime) {
    this.id    = ++_customerId;
    this.state = CustomerState.ENTERING;

    this.arrivalTime    = arrivalTime;
    this.stateEnteredAt = arrivalTime;

    // Behavior — sampled from survey distributions at construction time
    const s = CONFIG.survey;
    this.browseTime         = sampleNormal(s.avg_browse_time_min.value, s.browse_time_std_min.value, 1);
    this.willAttemptFitting = Math.random() < s.fitting_attempt_probability.value;
    this.fittingTime        = sampleNormal(s.avg_fitting_time_min.value, s.fitting_time_std_min.value, 1);
    // Individual abandonment threshold: base ± 2 min
    this.abandonThreshold   = s.abandonment_queue_threshold_min.value + (Math.random() - 0.5) * 4;

    // Staff request: does this customer need help, and when?
    // needsStaff flips to false once the request is queued (one-shot trigger).
    this.needsStaff    = Math.random() < s.staff_request_probability.value;
    this.staffWaiting  = false; // true = currently in staffQueue waiting for help
    // Request triggers at a random point in the first 60% of browse time
    this.staffRequestAt = this.needsStaff
      ? arrivalTime + Math.random() * this.browseTime * 0.6
      : Infinity;

    // KEEP tag: does this customer request staff from inside the fitting room?
    // needsStaffInFitting flips false once queued (one-shot). staffInFittingRequestAt
    // is set to Infinity here and scheduled when the customer enters a fitting room.
    this.needsStaffInFitting      = Math.random() < s.tag_to_request_rate.value;
    this.staffInFittingRequestAt  = Infinity;

    // Decision made after browsing / fitting
    this.willPurchase = false;

    // Timestamps for metrics
    this.fittingQueueEnteredAt = null;
    this.fittingStartedAt      = null;
    this.exitTime              = null;
  }
}

// ----------------------------------------------------------------
// Staff
// ----------------------------------------------------------------
class Staff {
  constructor(role) {
    this.id   = ++_staffId;
    this.role = role; // 'floor' | 'cashier'
    this.state = role === 'cashier' ? StaffState.AT_CASHIER : StaffState.IDLE;
    this.currentCustomer = null;
    this.busyUntil       = 0;
  }
}

// ----------------------------------------------------------------
// FittingRoom
// ----------------------------------------------------------------
class FittingRoom {
  constructor() {
    this.id              = ++_fittingRoomId;
    this.state           = FittingRoomState.AVAILABLE;
    this.currentCustomer = null;
    this.occupiedSince   = null;
  }

  get isAvailable() {
    return this.state === FittingRoomState.AVAILABLE;
  }

  occupy(customer, simTime) {
    this.state           = FittingRoomState.OCCUPIED;
    this.currentCustomer = customer;
    this.occupiedSince   = simTime;
  }

  release() {
    const prev           = this.currentCustomer;
    this.state           = FittingRoomState.AVAILABLE;
    this.currentCustomer = null;
    this.occupiedSince   = null;
    return prev;
  }
}

// ----------------------------------------------------------------
// Utility samplers
// ----------------------------------------------------------------

/** Box-Muller normal sample, clamped to [minVal, Infinity]. */
function sampleNormal(mean, std, minVal = 0) {
  const u1 = Math.random() || 1e-10;
  const u2 = Math.random();
  const z  = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return Math.max(minVal, mean + z * std);
}

/** Poisson sample using Knuth algorithm. Safe for small λ. */
function samplePoisson(lambda) {
  if (lambda <= 0) return 0;
  const L = Math.exp(-lambda);
  let k = 0, p = 1;
  do { k++; p *= Math.random(); } while (p > L);
  return k - 1;
}
