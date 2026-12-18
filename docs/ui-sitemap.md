# UI Sitemap

The single frontend serves two entry pages that share a backend and design language.

```mermaid
flowchart TD
    subgraph WH["Waste-Hunter store app (/) - expiry-driven rescue"]
        Welcome["/welcome Landing"] --> WLogin["/login"]
        Welcome --> WReg["/register"]
        WLogin --> WDash["/ Dashboard"]
        WReg --> WDash
        WDash --> Inv["/inventory"]
        WDash --> Sug["/suggestions"]
        WDash --> Mail["/emails -> /emails/:id"]
        WDash --> Active["/active & /history"]
        WDash --> Notif["/notifications"]
        WDash --> Dir["/ngos NGO directory"]
        WDash --> Prof["/profile"]
    end

    subgraph FS["FreshShare donor/NGO app (/freshshare.html) - photo freshness"]
        FLand["#/ Landing"] --> FLogin["#/login"]
        FLand --> FReg["#/register Donor/NGO toggle"]
        FLogin --> FDash["#/dashboard"]
        FReg --> FDash
        FDash -->|donor| Upload["#/donations/new UploadFood"]
        FDash -->|donor/ngo| Details["#/donations/:id DonationDetails"]
        Upload --> Details
        Details -->|donor| Nearby["#/ngos/nearby NearbyNgos map"]
        Nearby --> Details
        FDash -->|ngo| Pickups["#/pickups PickupTracking"]
    end

    WH -. "sidebar link" .-> FLand
    FS -. "navbar link back to Waste-Hunter" .-> WDash
```

## Waste-Hunter store app pages

- **Landing (`/welcome`)** - product story, expiry-radar / NGO-match / simulated-inbox
  features, workflow steps, CTA to sign in, register or open the FreshShare photo flow.
- **Login / Register** - store credentials and location (browser geolocation or manual);
  demo account `demo@wastehunter.app` / `demo1234`.
- **Dashboard** - counters for batches, near-expiry items, pending suggestions, emails
  sent and units at risk; recent suggestions, inbox preview and quick actions.
- **Inventory** - add/edit/delete batches, search, expiry countdown and urgency chips.
- **AI Suggestions** - ranked recommendations with food bank, distance, score, pickup
  summary and selection/send workflow.
- **Email Logs / Detail** - simulated inbox threads with donation offers and reply forms.
- **Active Workflows / History** - allocation tracking and completed/expired donations.
- **Notifications** - expiry and allocation notices.
- **NGO Directory** - seeded food banks with capacity, distance and editable email.
- **Profile** - store details and coordinates.

## FreshShare donor/NGO app pages

- **Landing** - photo-first surplus food rescue overview with donor/NGO CTAs.
- **Login / Register** - role toggle (Donor / NGO); registration collects contact,
  organization and geolocation (browser geolocation or defaults) plus NGO registration
  number, service radius and daily capacity.
- **Dashboard** - role-aware: donors see their donations and a "New Donation" CTA; NGOs
  see nearby open donations to claim and their claimed pickups.
- **UploadFood (`#/donations/new`)** - drag/drop image dropzone + food name, description
  and servings; server-side AI freshness assessment result (`FreshnessBadge`, score,
  confidence, estimated safe hours) and NGO match count.
- **DonationDetails (`#/donations/:id`)** - image, AI assessment, donor/NGO contact
  visibility by role, status timeline, claim action for NGOs, claims list with
  approve/split or reject for donors, pickup status controls for the assigned NGO and
  cancel for pending donations.
- **NearbyNgos (`#/ngos/nearby`)** - Leaflet map + ranked NGO match list for a donation.
- **PickupTracking (`#/pickups`)** - NGO's assigned donations filterable by status with
  "Mark picked up" / "Mark completed" actions.
- **Shared components** - role-aware Navbar (with link back to Waste-Hunter), Footer,
  FreshnessBadge/StatusBadge, DonationCard, UI primitives, dark-mode toggle persisted in
  `localStorage`.
