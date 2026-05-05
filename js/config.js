// KEEP Simulator — Configuration
// All values carry a label: 'confirmed' | 'estimated' | 'assumed' | 'lookup_needed'
// Replace labeled values as real data becomes available.

const CONFIG = {

  // ============================================================
  // BUCKET 1: Jamsil-only spatial structure
  // Target store: MUSINSA STANDARD Lotte World Mall Jamsil (무신사스탠다드 롯데월드몰 잠실점)
  // DO NOT substitute values from surveys of other stores or locations.
  // ============================================================
  spatial: {
    store_area_m2:         { value: 350,  label: 'assumed',   note: 'No confirmed floor plan; typical flagship range 300-500m²' },
    num_fitting_rooms:     { value: 6,    label: 'estimated', note: '중형 SPA 매장 기준 피팅룸 수' },
    num_cashier_stations:  { value: 2,    label: 'assumed',   note: 'Pending on-site verification' },
    single_entry_exit:     { value: true, label: 'estimated', note: 'Mall B1 stores typically have one mall-facing entrance' },
    fitting_rooms_at_back: { value: true, label: 'estimated', note: 'Standard SPA layout: fitting rooms along rear wall' },
    cashier_near_entrance: { value: true, label: 'estimated', note: 'Standard SPA layout: cashier near entrance/exit' },
  },

  // ============================================================
  // BUCKET 2: Survey-based operational defaults
  // Source: field surveys at comparable Korean SPA stores by our team.
  // These are behavior/operational defaults — NOT Jamsil-specific spatial data.
  // ============================================================
  survey: {
    avg_browse_time_min:             { value: 8,    label: 'estimated', note: '매장 내 평균 둘러보기 시간 (분)' },
    browse_time_std_min:             { value: 3,    label: 'estimated', note: '둘러보기 시간 표준편차 (분)' },
    fitting_attempt_probability:     { value: 0.32, label: 'estimated', note: '피팅룸 시도 확률' },
    avg_fitting_time_min:            { value: 7,    label: 'estimated', note: '피팅룸 이용 평균 시간 (분)' },
    fitting_time_std_min:            { value: 3,    label: 'estimated', note: '피팅 시간 표준편차 (분)' },
    purchase_prob_after_fitting:     { value: 0.55, label: 'estimated', note: '피팅 완료 후 구매 전환율' },
    purchase_prob_no_fitting:        { value: 0.22, label: 'estimated', note: '피팅 없이 구매 전환율' },
    avg_checkout_time_min:           { value: 3,    label: 'estimated', note: '계산대 1인당 처리 시간 (분)' },
    abandonment_queue_threshold_min: { value: 5,    label: 'estimated', note: '피팅 대기 포기 한계 시간 (분)' },
    request_to_staff_seen_time_min:  { value: 2.5,  label: 'estimated', note: '요청 발생 → 직원 인지까지 걸리는 시간 (분)' },
    staff_seen_to_ready_time_min:    { value: 2.0,  label: 'estimated', note: '직원 인지 → 응대 완료까지 걸리는 추가 시간 (분)' },
    staff_request_probability:       { value: 0.18, label: 'estimated', note: '둘러보기 중 직원 호출 발생 확률' },
    tag_to_request_rate:             { value: 0,    label: 'assumed',   note: 'KEEP 태그를 통해 피팅룸에서 직원 호출하는 고객 비율' },
    unresolved_abandon_prob:         { value: 0.35, label: 'assumed',   note: '직원 요청 미처리 시 이탈 확률' },
    browse_exit_rate:                { value: 0.01, label: 'assumed',   note: '둘러보기 중 매 분 이탈 확률 (엔진 연동됨)' },
    extra_request_probability:       { value: 0.10, label: 'assumed',   note: '추가 직원 요청 발생 확률 (미연동)' },
    post_request_abandon_threshold_min: { value: 5, label: 'assumed',  note: '직원 요청 후 응답 없을 시 이탈 시작 대기 시간 (미연동)' },
    post_request_abandon_rate:       { value: 0.30, label: 'assumed',   note: '요청 대기 초과 시 이탈 확률 (미연동)' },
  },

  // ============================================================
  // BUCKET 3: Jamsil online lookup values
  // Jamsil-specific values not yet confirmed. Replace with verified data.
  // ============================================================
  lookup: {
    weekend_peak_multiplier:   { value: 2.8, label: 'lookup_needed', note: 'Weekend peak foot traffic multiplier vs base' },
    weekday_peak_multiplier:   { value: 1.6, label: 'lookup_needed', note: 'Weekday peak (lunch + evening) multiplier' },
    daily_customer_volume_avg: { value: 400, label: 'lookup_needed', note: 'Estimated daily visitors for Jamsil location' },
  },

  // ============================================================
  // SCHEDULE: Store hours + hourly arrival curve
  // open_hour / close_hour: lookup_needed (Lotte World Mall hours)
  // hourly_curve multipliers: assumed — shape based on typical Korean mall SPA patterns.
  // Each entry: mult × arrival_rate_per_hour = effective arrival rate for that hour.
  // Edit mult values here to adjust the daily traffic curve.
  // ============================================================
  schedule: {
    open_hour:  { value: 10, label: 'confirmed', note: '롯데월드몰 잠실점 공식 오픈 시 (온라인 확인)' },
    open_min:   { value: 30, label: 'confirmed', note: '롯데월드몰 잠실점 공식 오픈 분 (10:30)' },
    close_hour: { value: 22, label: 'confirmed', note: '롯데월드몰 잠실점 공식 마감 시 (온라인 확인)' },
    close_min:  { value: 0,  label: 'confirmed', note: '롯데월드몰 잠실점 공식 마감 분 (22:00)' },
    hourly_curve: [
      // { hour: store clock hour (24h), mult: arrival multiplier, period: label }
      { hour: 10, mult: 0.5,  period: '오픈',      label: 'assumed' },
      { hour: 11, mult: 0.8,  period: '오전',      label: 'assumed' },
      { hour: 12, mult: 1.3,  period: '점심 피크', label: 'assumed' },
      { hour: 13, mult: 1.4,  period: '이른 오후', label: 'assumed' },
      { hour: 14, mult: 1.0,  period: '오후',      label: 'assumed' },
      { hour: 15, mult: 1.0,  period: '오후',      label: 'assumed' },
      { hour: 16, mult: 1.2,  period: '늦은 오후', label: 'assumed' },
      { hour: 17, mult: 1.6,  period: '저녁 시작', label: 'assumed' },
      { hour: 18, mult: 2.2,  period: '저녁 피크', label: 'assumed' },
      { hour: 19, mult: 2.5,  period: '피크',      label: 'assumed' },
      { hour: 20, mult: 2.0,  period: '피크 이후', label: 'assumed' },
      { hour: 21, mult: 1.1,  period: '마감 전',   label: 'assumed' },
    ],
  },

  // ============================================================
  // BUCKET 4: Assumption-only values
  // Pure simulation assumptions. No field or online basis yet.
  // ============================================================
  assumptions: {
    arrival_rate_per_hour:  { value: 36,  label: 'assumed', note: '비피크 시간대 시간당 기본 고객 도착 수' },
    num_floor_staff:        { value: 4,   label: 'assumed', note: '매장 내 플로어 직원 수 (계산대 제외)' },
    num_cashier_staff:      { value: 2,   label: 'assumed', note: '계산대 전담 직원 수' },
    max_customers_in_store: { value: 80,  label: 'assumed', note: 'Practical store capacity ceiling' },
    sim_duration_hours:     { value: 2,   label: 'assumed', note: 'Default simulation run duration' },
    tick_duration_min:      { value: 1,   label: 'assumed', note: '1 simulated minute per engine tick' },
    sim_speed_multiplier:   { value: 2,   label: 'assumed', note: 'Playback speed ratio (2 = 2 sim-min per real-sec)' },
  },
};

// ============================================================
// STORE LAYOUT — 2D top-down spatial map
// Online-evidence-based approximation of MUSINSA STANDARD
// Lotte World Mall Jamsil B1F. NOT an exact architectural copy.
//
// Evidence base:
//   - Store located at Lotte World Mall B1F (confirmed)
//   - Single-floor, spacious open layout (review-based, estimated)
//   - Roughly 50/50 menswear / womenswear split (review-based, estimated)
//   - Wide mall-facing entrance with mannequins + front display tables
//     (storefront photo evidence, estimated)
//   - Long straight racks, wall-side displays, central table island
//     (interior photo evidence, estimated)
//   - Fitting rooms deeper inside, cashier near exit path (estimated)
//
// All coordinates: label = 'assumed' unless noted.
// Canvas: 1000 × 640 (y increases downward; entrance at bottom = mall side)
// ============================================================
const STORE_LAYOUT = {
  canvasWidth:  1000,
  canvasHeight: 640,
  zones: [
    {
      id: 'entrance', label: '입구',
      x: 80, y: 520, width: 260, height: 80,
      note: 'Wide mall-facing entrance — evidence: storefront photos show open corridor entry (estimated)',
    },
    {
      id: 'front_display', label: '프론트 디스플레이',
      x: 120, y: 390, width: 300, height: 110,
      note: 'Mannequins + new arrivals tables just past entrance — evidence: interior photos (estimated)',
    },
    {
      id: 'menswear_zone', label: '남성복',
      x: 80, y: 110, width: 360, height: 260,
      note: 'Left-side apparel zone (~50% menswear split) — evidence: review descriptions (estimated)',
    },
    {
      id: 'womenswear_zone', label: '여성복',
      x: 470, y: 110, width: 360, height: 260,
      note: 'Right-side apparel zone (~50% womenswear split) — evidence: review descriptions (estimated)',
    },
    {
      id: 'central_tables', label: '중앙 테이블',
      x: 350, y: 390, width: 260, height: 110,
      note: 'Folded goods / display island in center aisle — evidence: interior photos (estimated)',
    },
    {
      id: 'fitting_queue', label: '피팅 대기',
      x: 650, y: 390, width: 140, height: 110,
      note: 'Waiting area directly in front of fitting rooms (assumed)',
    },
    {
      id: 'fitting_rooms', label: '피팅룸',
      x: 790, y: 250, width: 170, height: 250,
      note: 'Back/right fitting room block — typical SPA back-wall placement (estimated)',
    },
    {
      id: 'cashier', label: '계산대',
      x: 700, y: 510, width: 190, height: 80,
      note: 'Side-positioned near exit path, not blocking entrance (assumed)',
    },
    {
      id: 'exit', label: '출구',
      x: 360, y: 520, width: 220, height: 80,
      note: 'Same mall-corridor side as entrance (assumed)',
    },
  ],
};

// ============================================================
// MODE PRESETS
// Two comparison modes. Values are copied into CONFIG on mode switch.
// ============================================================
const PRESETS = {
  analog: {
    label: '아날로그 모드',
    survey: {
      avg_browse_time_min:             8,
      avg_fitting_time_min:            7,
      avg_checkout_time_min:           3,
      fitting_attempt_probability:     0.32,
      staff_request_probability:       0.18,
      abandonment_queue_threshold_min: 5,
      request_to_staff_seen_time_min:  2.5,
      staff_seen_to_ready_time_min:    2.0,
      tag_to_request_rate:             0,
      unresolved_abandon_prob:         0.35,
      browse_exit_rate:                0.01,
      extra_request_probability:       0.10,
      post_request_abandon_threshold_min: 5,
      post_request_abandon_rate:       0.30,
    },
    assumptions: {
      arrival_rate_per_hour: 36,
      num_floor_staff:       4,
      num_cashier_staff:     2,
    },
    spatial: {
      num_fitting_rooms: 6,
    },
  },
  keep_assisted: {
    label: 'KEEP 지원 모드',
    survey: {
      avg_browse_time_min:             8,
      avg_fitting_time_min:            7,
      avg_checkout_time_min:           3,
      fitting_attempt_probability:     0.32,
      staff_request_probability:       0.18,
      abandonment_queue_threshold_min: 5,
      request_to_staff_seen_time_min:  0.5,
      staff_seen_to_ready_time_min:    1.2,
      tag_to_request_rate:             0.65,
      unresolved_abandon_prob:         0.35,
      browse_exit_rate:                0.01,
      extra_request_probability:       0.10,
      post_request_abandon_threshold_min: 5,
      post_request_abandon_rate:       0.30,
    },
    assumptions: {
      arrival_rate_per_hour: 36,
      num_floor_staff:       4,
      num_cashier_staff:     2,
    },
    spatial: {
      num_fitting_rooms: 6,
    },
  },
};
