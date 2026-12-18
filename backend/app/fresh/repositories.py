from datetime import datetime, timezone

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.fresh.schemas import DonationStatus
from app.models import DonorProfile, FreshDonation, FreshDonationClaim, NgoProfile, User


def status_value(status: DonationStatus | str | None) -> str | None:
    if status is None:
        return None
    return status.value if isinstance(status, DonationStatus) else str(status)


class UserRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, user_id: int) -> User | None:
        return self.db.get(User, user_id)

    def get_by_email(self, email: str) -> User | None:
        return self.db.scalar(select(User).where(User.email == email))

    def create_user(self, user: User) -> User:
        self.db.add(user)
        self.db.flush()
        return user

    def get_donor_profile(self, user_id: int) -> DonorProfile | None:
        return self.db.scalar(select(DonorProfile).where(DonorProfile.user_id == user_id))

    def get_ngo_profile(self, user_id: int) -> NgoProfile | None:
        return self.db.scalar(select(NgoProfile).where(NgoProfile.user_id == user_id))

    def commit(self) -> None:
        self.db.commit()


class NgoRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_id(self, ngo_profile_id: int) -> NgoProfile | None:
        return self.db.get(NgoProfile, ngo_profile_id)

    def get_by_user_id(self, user_id: int) -> NgoProfile | None:
        return self.db.scalar(select(NgoProfile).where(NgoProfile.user_id == user_id))

    def list_verified(self) -> list[NgoProfile]:
        return list(self.db.scalars(select(NgoProfile).where(NgoProfile.is_verified.is_(True))))

    def list_verified_in_bounding_box(
        self, *, lat_min: float, lat_max: float, lng_min: float, lng_max: float
    ) -> list[NgoProfile]:
        stmt = select(NgoProfile).where(
            NgoProfile.is_verified.is_(True),
            NgoProfile.latitude.between(lat_min, lat_max),
            NgoProfile.longitude.between(lng_min, lng_max),
        )
        return list(self.db.scalars(stmt))


class DonationRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, donation: FreshDonation) -> FreshDonation:
        self.db.add(donation)
        self.db.flush()
        return donation

    def get_by_uuid(self, donation_uuid: str) -> FreshDonation | None:
        return self.db.scalar(select(FreshDonation).where(FreshDonation.uuid == donation_uuid))

    def list_for_donor(
        self, donor_id: int, *, status: DonationStatus | None, offset: int, limit: int
    ) -> tuple[list[FreshDonation], int]:
        stmt = select(FreshDonation).where(FreshDonation.donor_id == donor_id)
        status_text = status_value(status)
        if status_text is not None:
            stmt = stmt.where(FreshDonation.status == status_text)
        return self._paginate(stmt, offset, limit)

    def list_nearby_pending(
        self,
        *,
        lat_min: float,
        lat_max: float,
        lng_min: float,
        lng_max: float,
        status: DonationStatus | None,
        offset: int,
        limit: int,
    ) -> tuple[list[FreshDonation], int]:
        stmt = select(FreshDonation).where(
            FreshDonation.latitude.between(lat_min, lat_max),
            FreshDonation.longitude.between(lng_min, lng_max),
        )
        status_text = status_value(status)
        if status_text is not None:
            stmt = stmt.where(FreshDonation.status == status_text)
        else:
            stmt = stmt.where(FreshDonation.status.in_([DonationStatus.PENDING.value, DonationStatus.MATCHED.value]))
        return self._paginate(stmt, offset, limit)

    def list_for_ngo(
        self, ngo_id: int, *, status: DonationStatus | None, offset: int, limit: int
    ) -> tuple[list[FreshDonation], int]:
        stmt = select(FreshDonation).where(FreshDonation.ngo_id == ngo_id)
        status_text = status_value(status)
        if status_text is not None:
            stmt = stmt.where(FreshDonation.status == status_text)
        return self._paginate(stmt, offset, limit)

    def _paginate(self, stmt, offset: int, limit: int) -> tuple[list[FreshDonation], int]:
        total = self.db.execute(select(func.count()).select_from(stmt.subquery())).scalar_one()
        stmt = stmt.order_by(FreshDonation.created_at.desc(), FreshDonation.id.desc()).offset(offset).limit(limit)
        items = list(self.db.scalars(stmt).unique())
        return items, total

    def count_claimed_today_for_ngo(self, ngo_id: int) -> int:
        today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        return (
            self.db.scalar(
                select(func.count()).where(
                    FreshDonation.ngo_id == ngo_id,
                    FreshDonation.accepted_at.is_not(None),
                    FreshDonation.accepted_at >= today_start,
                )
            )
            or 0
        )

    def mark_matched_if_pending(self, donation_id: int, now: datetime) -> None:
        """Race-safe PENDING -> MATCHED transition on the first claim."""
        self.db.execute(
            update(FreshDonation)
            .where(FreshDonation.id == donation_id, FreshDonation.status == DonationStatus.PENDING.value)
            .values(status=DonationStatus.MATCHED.value, matched_at=now)
        )


class DonationClaimRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def create(self, donation_id: int, ngo_id: int, requested_servings: int) -> FreshDonationClaim:
        claim = FreshDonationClaim(donation_id=donation_id, ngo_id=ngo_id, requested_servings=requested_servings)
        self.db.add(claim)
        self.db.flush()
        return claim

    def get(self, donation_id: int, ngo_id: int) -> FreshDonationClaim | None:
        return self.db.scalar(
            select(FreshDonationClaim).where(
                FreshDonationClaim.donation_id == donation_id, FreshDonationClaim.ngo_id == ngo_id
            )
        )

    def exists(self, donation_id: int, ngo_id: int) -> bool:
        return self.get(donation_id, ngo_id) is not None

    def list_for_donation(self, donation_id: int) -> list[FreshDonationClaim]:
        stmt = (
            select(FreshDonationClaim)
            .where(FreshDonationClaim.donation_id == donation_id)
            .order_by(FreshDonationClaim.created_at.asc(), FreshDonationClaim.id.asc())
        )
        return list(self.db.scalars(stmt))

    def count_for_donation(self, donation_id: int) -> int:
        return (
            self.db.scalar(select(func.count()).where(FreshDonationClaim.donation_id == donation_id)) or 0
        )

    def delete(self, claim: FreshDonationClaim) -> None:
        self.db.delete(claim)

    def delete_all_for_donation(self, donation_id: int) -> None:
        for claim in self.list_for_donation(donation_id):
            self.db.delete(claim)
