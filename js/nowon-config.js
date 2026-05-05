// KEEP Simulator — MUSINSA STANDARD Nowon Baseline Configuration
// ================================================================
// Scenario: Friday 13:00–15:00, low-traffic weekday afternoon
// Store: MUSINSA STANDARD Nowon (무신사스탠다드 노원점)
//
// Data labeling:
//   'observed'  — directly seen / logged during field observation
//   'estimated' — inferred from context or comparable reference
//   'assumed'   — simulation assumption, no direct basis
//
// This is NOT an exact architectural copy.
// This is a simulation-oriented approximation using field observation
// values and reasonable assumptions for a low-traffic SPA baseline.
// ================================================================

// ---- Baseline metadata (summary panel only — not simulation logic) ----
const NOWON_BASELINE_INFO = {
  name:                'MUSINSA STANDARD Nowon',
  scenario:            'Friday 13:00–15:00',
  traffic_level:       'Low',
  total_staff_count:   6,
  fitting_room_count:  4,
  fitting_queue_status:'Not visibly observed (low traffic period)',
  main_request_type:   'Item location',
  post_fitting_flow:   'Rebrowse → purchase or exit',
  data_note:           'Field-observation + estimated values. Online-evidence approximation only.',
};

// ---- Simulation configuration ----
const CONFIG = {

  // ============================================================
  // BUCKET 1: Nowon-only spatial structure
  // Store-specific physical layout values.
  // DO NOT substitute values from other stores or locations.
  // ============================================================
  spatial: {
    store_area_m2:        { value: 220,  label: 'estimated', note: 'Typical Nowon MUSINSA STANDARD unit; smaller than Jamsil flagship' },
    num_fitting_rooms:    { value: 4,    label: 'estimated', note: 'Observed fitting area: 4 rooms estimated; exact count not confirmed' },
    num_cashier_stations: { value: 1,    label: 'observed',  note: 'Single cashier counter observed during visit' },
    single_entry_exit:    { value: true, label: 'estimated', note: 'One main entrance/exit typical for this store format' },
    fitting_rooms_at_back:{ value: true, label: 'observed',  note: 'Fitting rooms located deep inside store, back area' },
    cashier_inside:       { value: true, label: 'observed',  note: 'Cashier positioned inside store near fitting flow, not at entrance' },
  },

  // ============================================================
  // BUCKET 2: Field-observed operational values
  // Source: team field observation, MUSINSA STANDARD Nowon,
  // Friday afternoon low-traffic period.
  // ============================================================
  survey: {
    avg_browse_time_min:             { value: 8,    label: 'observed',  note: 'Customers averaged ~8 min browse before decision' },
    browse_time_std_min:             { value: 3,    label: 'estimated', note: 'Moderate variance; calm low-traffic period' },
    fitting_attempt_probability:     { value: 0.18, label: 'observed',  note: 'fitting_intent_rate = 0.18 (observed Friday PM)' },
    avg_fitting_time_min:            { value: 6,    label: 'observed',  note: 'fitting_duration_avg_min = 6 (observed)' },
    fitting_time_std_min:            { value: 2,    label: 'estimated', note: 'Low variance; staff present to manage flow' },
    purchase_prob_after_fitting:     { value: 0.60, label: 'estimated', note: 'High; post-fitting rebrowse commonly leads to purchase' },
    purchase_prob_no_fitting:        { value: 0.22, label: 'estimated', note: 'Browse-only purchase rate; comparable to Jamsil baseline' },
    avg_checkout_time_min:           { value: 2,    label: 'observed',  note: 'checkout_time_avg_min = 2 (observed)' },
    abandonment_queue_threshold_min: { value: 5,    label: 'observed',  note: 'fitting_queue_abandon_threshold_min = 5 (observed)' },
    staff_response_time_min:         { value: 2,    label: 'estimated', note: 'Combined: move(40s) + respond(30s) + confirm(2min) ≈ 3min total; fast response observed' },
    staff_request_probability:       { value: 0.10, label: 'observed',  note: 'staff_request_rate = 0.10; main type: item location' },
    // Additional observed values (stored for reference; not all used by engine yet)
    staff_wait_abandon_threshold_min:{ value: 3,    label: 'observed',  note: 'Staff-wait abandon threshold observed at ~3 min' },
    additional_request_during_fitting:{ value: 0.15, label: 'estimated', note: 'Rate of additional requests while in fitting room' },
    items_per_customer_avg:          { value: 2.5,  label: 'observed',  note: 'Customers typically carry 2–3 items' },
    max_concurrent_staff_tasks:      { value: 1,    label: 'observed',  note: 'No multi-interrupt spike observed; staff handles one task at a time' },
  },

  // ============================================================
  // BUCKET 3: Nowon lookup values
  // Not yet confirmed from official sources. Replace when available.
  // ============================================================
  lookup: {
    weekend_peak_multiplier:   { value: 2.0, label: 'assumed',       note: 'Nowon weekend peak — not confirmed' },
    weekday_peak_multiplier:   { value: 1.0, label: 'lookup_needed', note: 'Flat during observed Friday PM window' },
    daily_customer_volume_avg: { value: 150, label: 'assumed',       note: 'Low-traffic store; rough assumption' },
  },

  // ============================================================
  // SCHEDULE: Observation window — Friday 13:00–15:00
  // Multiplier flat at 1.0 for both hours (calm, consistent traffic).
  // ============================================================
  schedule: {
    open_hour:  { value: 13, label: 'assumed', note: 'Simulation window starts at 13:00 (observation start)' },
    close_hour: { value: 15, label: 'assumed', note: 'Simulation window ends at 15:00 (observation end)' },
    hourly_curve: [
      { hour: 13, mult: 1.0, period: 'early afternoon', label: 'observed' },
      { hour: 14, mult: 1.0, period: 'mid afternoon',   label: 'observed' },
    ],
  },

  // ============================================================
  // BUCKET 4: Simulation assumptions
  // ============================================================
  assumptions: {
    // customers_per_10min = 5 → 30/hr base rate
    arrival_rate_per_hour:  { value: 30,  label: 'observed', note: 'customers_per_10min=5 → 30/hr; Friday PM low traffic' },
    // floor(4) + fitting(1) = 5 floor-role staff; cashier(1) separate
    num_floor_staff:        { value: 5,   label: 'observed', note: 'floor_staff(4) + fitting_staff(1) = 5 in floor role' },
    num_cashier_staff:      { value: 1,   label: 'observed', note: 'cashier_staff_count = 1' },
    max_customers_in_store: { value: 40,  label: 'assumed',  note: 'Low-traffic store capacity estimate' },
    sim_duration_hours:     { value: 2,   label: 'assumed',  note: '13:00–15:00 = 2-hour observation window' },
    tick_duration_min:      { value: 1,   label: 'assumed',  note: '1 simulated minute per engine tick' },
    sim_speed_multiplier:   { value: 60,  label: 'assumed',  note: 'Playback speed ratio (60 = 1 sim-hr per real-min)' },
  },
};

// ============================================================
// NOWON STORE LAYOUT — 2D top-down spatial map
// Field-observation + online-evidence approximation.
// NOT an exact architectural copy.
//
// Layout orientation: mall entrance at BOTTOM of canvas.
// Customer flow: entrance → front_display → browse →
//               fitting_queue → fitting_rooms → cashier → exit
//
// All zone positions: label = 'assumed' unless noted.
// Canvas: 1000 × 640 (y increases downward)
// ============================================================
const STORE_LAYOUT = {
  canvasWidth:  1000,
  canvasHeight: 640,
  zones: [
    {
      id: 'entrance', label: 'Entrance',
      x: 80,  y: 540, width: 260, height: 80,
      note: 'Main entrance from mall corridor — bottom/front of map (assumed)',
    },
    {
      id: 'front_display', label: 'Front Display',
      x: 80,  y: 410, width: 250, height: 110,
      note: 'Mannequins, new arrivals, display tables near entrance (estimated from typical SPA layout)',
    },
    {
      id: 'menswear_zone', label: 'Menswear',
      x: 80,  y: 130, width: 310, height: 260,
      note: 'Left-side menswear browsing zone — field observation: left half of store (observed)',
    },
    {
      id: 'womenswear_zone', label: 'Womenswear',
      x: 420, y: 130, width: 310, height: 240,
      note: 'Right-side womenswear browsing zone — field observation: right half of store (observed)',
    },
    {
      id: 'central_display', label: 'Central Display',
      x: 350, y: 410, width: 250, height: 110,
      note: 'Center display island — folded goods, campaign tables (estimated from SPA interior photos)',
    },
    {
      id: 'fitting_queue', label: 'Fitting Queue',
      x: 620, y: 380, width: 140, height: 120,
      note: 'Waiting area directly in front of fitting rooms — queue rarely observed in this period (observed: avg=0)',
    },
    {
      id: 'fitting_rooms', label: 'Fitting Rooms',
      x: 780, y: 220, width: 170, height: 280,
      note: 'Back/right fitting room block — deep inside store, staff-managed (observed: fitting_staff_present=true)',
    },
    {
      id: 'cashier', label: 'Cashier',
      x: 680, y: 510, width: 190, height: 80,
      note: 'Inside store, side-positioned near fitting flow and exit path (observed: cashier_inside=true)',
    },
    {
      id: 'exit', label: 'Exit',
      x: 360, y: 540, width: 220, height: 80,
      note: 'Same mall-corridor side as entrance (assumed)',
    },
  ],
};
