# NGO Matching Algorithm

Geolocation-based matching runs the moment a donation is created (and freshness passes
the `not_recommended` gate — see [[ai-workflow]]). It does not use a queue/background
job in the MVP: it runs synchronously in the request/response cycle of `POST
/donations`, since the candidate set is small (bounded to hackathon/regional scale) and
the computation is cheap.

## Steps (`app/fresh/matching.py`)

1. **Bounding-box pre-filter.** Before computing exact great-circle distance, cheaply
   narrow the candidate set with a lat/lng bounding box (±`max_radius_km` converted to
   degrees) in the SQL `WHERE` clause, using the `idx_ngo_profiles_lat_lng` index. This
   avoids a full table scan of `ngo_profiles` for the haversine step.

   ```sql
   SELECT * FROM ngo_profiles
   WHERE is_verified = true
     AND latitude  BETWEEN :lat_min AND :lat_max
     AND longitude BETWEEN :lng_min AND :lng_max
   ```

2. **Haversine distance.** For each pre-filtered NGO, compute exact great-circle
   distance in km between the donation's `(latitude, longitude)` and the NGO's:

   ```python
   def haversine_km(lat1, lng1, lat2, lng2):
       R = 6371.0
       phi1, phi2 = radians(lat1), radians(lat2)
       dphi = radians(lat2 - lat1)
       dlambda = radians(lng2 - lng1)
       a = sin(dphi / 2) ** 2 + cos(phi1) * cos(phi2) * sin(dlambda / 2) ** 2
       return 2 * R * asin(sqrt(a))
   ```

3. **Radius filter.** Keep NGOs where `distance_km <= ngo.service_radius_km`.

4. **Capacity filter.** Exclude NGOs whose donations assigned and accepted *today*
   (`ngo_id = user_id`, `accepted_at >= UTC midnight`) already reach their assumed slot
   count (`max(1, int(daily_capacity_kg // 10))`). Donations are tracked in servings, so
   one accepted donation is treated as one capacity slot - see note below.

5. **Score and rank.** Combine normalized distance and urgency into a single match
   score so the donor/NGO UI can show a ranked list, not just a filtered one:

   ```
   distance_score = max(0, 1 - distance_km / ngo.service_radius_km)   # 1.0 = right next door
   urgency_score  = max(0, 1 - estimated_safe_hours / 8)               # 1.0 = about to expire
   match_score    = 0.7 * distance_score + 0.3 * urgency_score
   ```

   Weighting favors proximity (pickup logistics dominate feasibility) while still
   surfacing near-expiry donations higher within a given distance band, so time-critical
   donations aren't buried under further-but-not-urgent ones.

6. **Return top N** (default 10) NGOs sorted by `match_score` descending via
   `GET /api/v1/donations/{id}/nearby-ngos`. This list is advisory: verified NGOs within
   their service area can browse open donations (`GET /api/v1/donations`) and claim them.
   Multiple NGOs may claim the same open donation; the first claim atomically moves the
   donation `pending -> matched` (race-safe `UPDATE ... WHERE status='pending'`), while
   the donor reviews all claims and approves one (assigning `ngo_id`, status `accepted`,
   optionally splitting a partial quantity into a new `pending` remainder donation) or
   rejects claims until none remain (donation returns to `pending`).

## Complexity

Bounding-box pre-filter makes this `O(k log n)` for the index scan plus `O(k)` haversine
calculations, where `k` is the number of NGOs in the bounding box — not `O(n)` over all
NGOs. This is deliberately simple (no PostGIS/geospatial extension) and appropriate for
the expected NGO count in a regional deployment; noted in [[deployment-architecture]] as
the first thing to swap for PostGIS `ST_DWithin` if the NGO count grows into the
thousands.

## Known simplification

Daily capacity is tracked as *accepted-donation count*, not summed kg/servings, because
donations record `quantity_servings` (a donor's estimate) rather than a normalized
weight. This is accurate enough to prevent overwhelming a small NGO but is flagged here
rather than silently presented as more precise than it is.
