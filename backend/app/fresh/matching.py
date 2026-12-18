from dataclasses import dataclass
from math import asin, cos, radians, sin, sqrt

from sqlalchemy.orm import Session

from app.fresh.repositories import DonationRepository, NgoRepository
from app.models import NgoProfile

EARTH_RADIUS_KM = 6371.0
DEFAULT_MAX_RADIUS_KM = 50.0
URGENCY_HOURS_CEILING = 8.0
DISTANCE_WEIGHT = 0.7
URGENCY_WEIGHT = 0.3


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    phi1, phi2 = radians(lat1), radians(lat2)
    dphi = radians(lat2 - lat1)
    dlambda = radians(lng2 - lng1)
    a = sin(dphi / 2) ** 2 + cos(phi1) * cos(phi2) * sin(dlambda / 2) ** 2
    return 2 * EARTH_RADIUS_KM * asin(sqrt(min(1.0, a)))


def bounding_box(lat: float, lng: float, radius_km: float) -> tuple[float, float, float, float]:
    lat_delta = radius_km / 111.0
    lng_delta = radius_km / (111.0 * max(cos(radians(lat)), 0.0001))
    return lat - lat_delta, lat + lat_delta, lng - lng_delta, lng + lng_delta


@dataclass
class MatchCandidate:
    ngo: NgoProfile
    distance_km: float
    match_score: float


class MatchingService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.ngo_repo = NgoRepository(db)
        self.donation_repo = DonationRepository(db)

    def find_matches(
        self,
        *,
        latitude: float,
        longitude: float,
        estimated_safe_hours: float,
        max_radius_km: float = DEFAULT_MAX_RADIUS_KM,
        limit: int = 10,
    ) -> list[MatchCandidate]:
        lat_min, lat_max, lng_min, lng_max = bounding_box(latitude, longitude, max_radius_km)
        candidates = self.ngo_repo.list_verified_in_bounding_box(
            lat_min=lat_min, lat_max=lat_max, lng_min=lng_min, lng_max=lng_max
        )

        urgency_score = max(0.0, 1.0 - estimated_safe_hours / URGENCY_HOURS_CEILING)

        scored: list[MatchCandidate] = []
        for ngo in candidates:
            distance_km = haversine_km(latitude, longitude, ngo.latitude, ngo.longitude)
            if distance_km > ngo.service_radius_km:
                continue
            if self._is_at_capacity(ngo):
                continue

            distance_score = max(0.0, 1.0 - distance_km / ngo.service_radius_km)
            match_score = DISTANCE_WEIGHT * distance_score + URGENCY_WEIGHT * urgency_score
            scored.append(MatchCandidate(ngo=ngo, distance_km=distance_km, match_score=match_score))

        scored.sort(key=lambda c: c.match_score, reverse=True)
        return scored[:limit]

    def _is_at_capacity(self, ngo: NgoProfile) -> bool:
        claimed_today = self.donation_repo.count_claimed_today_for_ngo(ngo.user_id)
        # One claimed donation ~= one capacity slot (servings vs. kg simplification,
        # documented in docs/ngo-matching-algorithm.md).
        assumed_capacity_slots = max(1, int(ngo.daily_capacity_kg // 10))
        return claimed_today >= assumed_capacity_slots
