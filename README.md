# KEEP Simulator — Baseline

Retail operations simulator for MUSINSA STANDARD Lotte World Mall Jamsil.
Currently implements: **existing operation mode only**.

## How to run

**Option A — Python (recommended, no install needed if Python is present):**
```
cd keep_simulator
python -m http.server 8080
```
Then open `http://localhost:8080` in your browser.

**Option B — Open directly:**
Double-click `index.html`. Works in most browsers without a server because no ES modules are used.

**Option C — VS Code Live Server:**
Right-click `index.html` → "Open with Live Server".

## Files

| File | Purpose |
|------|---------|
| `index.html` | Entry point + UI layout |
| `css/style.css` | Minimal dark styling |
| `js/config.js` | 4-bucket configuration (all labeled values) |
| `js/entities.js` | Customer, Staff, FittingRoom classes + state enums + samplers |
| `js/metrics.js` | Metrics collector |
| `js/simulation.js` | Tick-based simulation engine |
| `js/ui.js` | DOM wiring and button handlers |

## Config value labels

Every value in `js/config.js` carries a `label` field:

| Label | Meaning |
|-------|---------|
| `confirmed` | Verified from official/field source |
| `estimated` | Based on comparable data or survey |
| `assumed` | Simulation assumption, no real basis |
| `lookup_needed` | Should be replaced with online/official lookup |

## Config buckets

1. **`CONFIG.spatial`** — Jamsil-only spatial structure (store-specific, do not substitute from other stores)
2. **`CONFIG.survey`** — Survey-based operational defaults (from our team's SPA field surveys)
3. **`CONFIG.lookup`** — Jamsil online lookup values (need verification)
4. **`CONFIG.assumptions`** — Pure simulation assumptions

## Simulation behavior

- Customers arrive at a Poisson rate (`arrival_rate_per_hour`)
- Each customer browses for a normally-distributed time
- ~35% of customers attempt a fitting room
- If all fitting rooms are occupied, customers queue
- Customers abandon the fitting queue after ~10 min (with individual variance)
- After fitting (or browsing), customers decide to purchase or leave
- Metrics update live every simulated tick (1 min per tick by default)

## What is NOT implemented yet

- KEEP-assisted operation mode
- KEEP-driven operation mode
- Time-of-day arrival curve (peak hours)
- Deep staff simulation (routing, explicit assist events)
- Scenario comparison output
- Purchase probability calibration

## Next steps

1. Replace `lookup_needed` values with verified Jamsil store data
2. Add time-of-day arrival curve (peak hour multiplier)
3. Calibrate behavior probabilities from survey data
4. Implement KEEP-assisted mode scaffold
