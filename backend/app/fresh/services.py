from datetime import datetime, timedelta, timezone

from fastapi import UploadFile
from sqlalchemy.orm import Session

from app.auth import create_token, hash_password, verify_password
from app.fresh.ai_client import AIClient
from app.fresh.exceptions import (
    ConflictError,
    ForbiddenError,
    InvalidStateTransitionError,
    NoFoodDetectedError,
    NotFoundError,
    UnauthorizedError,
    ValidationAppError,
)
from app.fresh.matching import MatchingService, bounding_box
from app.fresh.repositories import (
    DonationClaimRepository,
    DonationRepository,
    NgoRepository,
    UserRepository,
)
from app.fresh.schemas import (
    ApproveClaimIn,
    DonationClaimOut,
    DonationCreateIn,
    DonationCreateOut,
    DonationOut,
    DonationStatus,
    DonorRegisterIn,
    FreshnessLabel,
    LoginIn,
    MeOut,
    NgoMatchOut,
    NgoRegisterIn,
    TokenOut,
    UserOut,
    UserRole,
    UserUpdateIn,
)
from app.fresh.storage import StorageService
from app.models import DonorProfile, FreshDonation, FreshDonationClaim, NgoProfile, User

VALID_TRANSITIONS: dict[str, set[str]] = {
    DonationStatus.ACCEPTED.value: {DonationStatus.PICKED_UP.value},
    DonationStatus.PICKED_UP.value: {DonationStatus.COMPLETED.value},
}


def _timezone_aware(value: datetime | None) -> datetime | None:
    """SQLite drops tzinfo; re-attach UTC so API timestamps stay unambiguous."""
    if value is None:
        return None
    return value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)


class AuthService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.users = UserRepository(db)

    def register(self, payload: DonorRegisterIn | NgoRegisterIn) -> TokenOut:
        if self.users.get_by_email(payload.email) is not None:
            raise ConflictError("An account with this email already exists.", code="EMAIL_TAKEN")

        role = payload.role.value if isinstance(payload.role, UserRole) else str(payload.role)
        user = User(
            email=str(payload.email),
            password_hash=hash_password(payload.password),
            name=payload.full_name,
            phone=payload.phone,
            role=role,
            store_name=payload.organization_name,
            address=payload.address_line,
            latitude=payload.latitude,
            longitude=payload.longitude,
            is_active=True,
        )
        self.users.create_user(user)

        if isinstance(payload, DonorRegisterIn):
            user.donor_profile = DonorProfile(
                organization_name=payload.organization_name,
                address_line=payload.address_line,
                latitude=payload.latitude,
                longitude=payload.longitude,
            )
        else:
            user.ngo_profile = NgoProfile(
                organization_name=payload.organization_name,
                registration_number=payload.registration_number,
                address_line=payload.address_line,
                latitude=payload.latitude,
                longitude=payload.longitude,
                service_radius_km=payload.service_radius_km,
                daily_capacity_kg=payload.daily_capacity_kg,
            )

        self.db.commit()
        self.db.refresh(user)
        token = create_token(user.id)
        return TokenOut(access_token=token, user=UserOut.model_validate(user))

    def login(self, payload: LoginIn) -> TokenOut:
        user = self.users.get_by_email(str(payload.email))
        if user is None or not verify_password(payload.password, user.password_hash):
            raise UnauthorizedError("Invalid email or password.", code="INVALID_CREDENTIALS")
        if not user.is_active:
            raise UnauthorizedError("This account has been deactivated.", code="ACCOUNT_INACTIVE")
        token = create_token(user.id)
        return TokenOut(access_token=token, user=UserOut.model_validate(user))


class UserService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.users = UserRepository(db)

    def update_me(self, user: User, payload: UserUpdateIn) -> User:
        if payload.full_name is not None:
            user.full_name = payload.full_name
        if payload.phone is not None:
            user.phone = payload.phone

        if user.role == UserRole.DONOR.value:
            profile = self.users.get_donor_profile(user.id)
            if profile is None:
                raise ValidationAppError("Donor profile not found.")
            if payload.address_line is not None:
                profile.address_line = payload.address_line
            if payload.latitude is not None:
                profile.latitude = payload.latitude
            if payload.longitude is not None:
                profile.longitude = payload.longitude
        elif user.role == UserRole.NGO.value:
            profile = self.users.get_ngo_profile(user.id)
            if profile is None:
                raise ValidationAppError("NGO profile not found.")
            if payload.address_line is not None:
                profile.address_line = payload.address_line
            if payload.latitude is not None:
                profile.latitude = payload.latitude
            if payload.longitude is not None:
                profile.longitude = payload.longitude
            if payload.service_radius_km is not None:
                profile.service_radius_km = payload.service_radius_km
            if payload.daily_capacity_kg is not None:
                profile.daily_capacity_kg = payload.daily_capacity_kg
        else:
            raise ValidationAppError("Only donor and NGO accounts can update FreshShare profiles.")

        self.db.commit()
        self.db.refresh(user)
        return user


def serialize_donation(donation: FreshDonation, viewer: User) -> DonationOut:
    """Build the API-facing donation view for a specific viewer.

    Donor contact details are only revealed to the donor themselves or the NGO
    whose claim was approved. NGOs browsing open donations see the location but
    not personal contact info. NGO details appear as soon as a claim exists so
    the donor can verify who is asking for the food.
    """
    reveal_contact = viewer.id == donation.donor_id or viewer.id == donation.ngo_id
    reveal_ngo = donation.ngo_id is not None and reveal_contact

    donor_profile = donation.donor.donor_profile
    ngo_user = donation.ngo
    ngo_profile = ngo_user.ngo_profile if ngo_user is not None else None

    donor_address = (
        donor_profile.address_line
        if donor_profile is not None
        else (donation.donor.address or "")
    )

    return DonationOut(
        id=donation.uuid,
        donor_id=donation.donor_id,
        ngo_id=donation.ngo_id,
        food_name=donation.food_name,
        description=donation.description,
        quantity_servings=donation.quantity_servings,
        image_url=donation.image_url,
        latitude=donation.latitude,
        longitude=donation.longitude,
        donor_address_line=donor_address,
        donor_name=donation.donor.full_name if reveal_contact else None,
        donor_phone=donation.donor.phone if reveal_contact else None,
        ngo_organization_name=ngo_profile.organization_name if reveal_ngo and ngo_profile else None,
        ngo_registration_number=ngo_profile.registration_number if reveal_ngo and ngo_profile else None,
        ngo_address_line=ngo_profile.address_line if reveal_ngo and ngo_profile else None,
        ngo_name=ngo_user.full_name if reveal_ngo and ngo_user else None,
        ngo_phone=ngo_user.phone if reveal_ngo and ngo_user else None,
        viewer_has_claimed=any(claim.ngo_id == viewer.id for claim in donation.claims),
        freshness_label=donation.freshness_label,
        freshness_score=donation.freshness_score,
        confidence_score=donation.confidence_score,
        estimated_safe_hours=donation.estimated_safe_hours,
        status=donation.status,
        matched_at=_timezone_aware(donation.matched_at),
        accepted_at=_timezone_aware(donation.accepted_at),
        picked_up_at=_timezone_aware(donation.picked_up_at),
        completed_at=_timezone_aware(donation.completed_at),
        expires_at=_timezone_aware(donation.expires_at),
        created_at=_timezone_aware(donation.created_at),
    )


def serialize_claim(claim: FreshDonationClaim) -> DonationClaimOut:
    profile = claim.ngo.ngo_profile
    return DonationClaimOut(
        ngo_id=claim.ngo_id,
        organization_name=profile.organization_name if profile else (claim.ngo.store_name or ""),
        registration_number=profile.registration_number if profile else "",
        address_line=profile.address_line if profile else (claim.ngo.address or ""),
        contact_name=claim.ngo.full_name,
        contact_phone=claim.ngo.phone or "",
        requested_servings=claim.requested_servings,
        claimed_at=_timezone_aware(claim.created_at),
    )


class DonationService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.donations = DonationRepository(db)
        self.claims = DonationClaimRepository(db)
        self.users = UserRepository(db)
        self.ngos = NgoRepository(db)
        self.storage = StorageService()
        self.ai_client = AIClient()
        self.matching = MatchingService(db)

    async def create_donation(
        self, donor: User, payload: DonationCreateIn, image: UploadFile
    ) -> DonationCreateOut:
        donor_profile = self.users.get_donor_profile(donor.id)
        if donor_profile is None:
            raise ValidationAppError("Donor profile is incomplete; cannot determine pickup location.")

        image_url, image_bytes = await self.storage.save_image(image)

        prediction = await self.ai_client.predict_freshness(
            filename=image.filename or "upload.jpg",
            content=image_bytes,
            content_type=image.content_type or "image/jpeg",
        )

        if not prediction.detected_food:
            raise NoFoodDetectedError(
                "No food item could be detected in the uploaded image. Please upload a clear photo of the food."
            )

        now = datetime.now(timezone.utc)
        is_rejected = prediction.freshness_label == FreshnessLabel.NOT_RECOMMENDED

        donation = FreshDonation(
            donor_id=donor.id,
            food_name=payload.food_name,
            description=payload.description,
            quantity_servings=payload.quantity_servings,
            image_url=image_url,
            latitude=donor_profile.latitude,
            longitude=donor_profile.longitude,
            freshness_label=prediction.freshness_label.value,
            freshness_score=prediction.freshness_score,
            confidence_score=prediction.confidence_score,
            estimated_safe_hours=prediction.estimated_safe_hours,
            status=DonationStatus.REJECTED.value if is_rejected else DonationStatus.PENDING.value,
            expires_at=now + timedelta(hours=max(prediction.estimated_safe_hours, 0.0)),
        )
        self.donations.create(donation)

        matched_count = 0
        if not is_rejected:
            matches = self.matching.find_matches(
                latitude=donor_profile.latitude,
                longitude=donor_profile.longitude,
                estimated_safe_hours=prediction.estimated_safe_hours,
            )
            matched_count = len(matches)

        self.db.commit()
        self.db.refresh(donation)
        return DonationCreateOut(
            **serialize_donation(donation, donor).model_dump(), matched_ngo_count=matched_count
        )

    def _get_or_404(self, donation_uuid: str) -> FreshDonation:
        donation = self.donations.get_by_uuid(donation_uuid)
        if donation is None:
            raise NotFoundError("Donation not found.")
        return donation

    def get_donation(self, donation_uuid: str, user: User) -> FreshDonation:
        donation = self._get_or_404(donation_uuid)

        is_owner_donor = donation.donor_id == user.id
        is_assigned_ngo = donation.ngo_id == user.id
        is_browsing_ngo = user.role == UserRole.NGO.value and donation.status in (
            DonationStatus.PENDING.value,
            DonationStatus.MATCHED.value,
        )

        if not (is_owner_donor or is_assigned_ngo or is_browsing_ngo):
            raise ForbiddenError("You do not have access to this donation.")

        return donation

    def list_donations(
        self, user: User, *, status: DonationStatus | None, page: int, page_size: int
    ) -> tuple[list[FreshDonation], int]:
        offset = (page - 1) * page_size

        if user.role == UserRole.DONOR.value:
            return self.donations.list_for_donor(user.id, status=status, offset=offset, limit=page_size)

        if user.role != UserRole.NGO.value:
            raise ForbiddenError("Only donor and NGO accounts can list photo donations.")

        ngo_profile = self.users.get_ngo_profile(user.id)
        if ngo_profile is None:
            raise ValidationAppError("NGO profile is incomplete; cannot determine service area.")

        lat_min, lat_max, lng_min, lng_max = bounding_box(
            ngo_profile.latitude, ngo_profile.longitude, ngo_profile.service_radius_km
        )
        return self.donations.list_nearby_pending(
            lat_min=lat_min,
            lat_max=lat_max,
            lng_min=lng_min,
            lng_max=lng_max,
            status=status,
            offset=offset,
            limit=page_size,
        )

    def get_nearby_ngos(self, donation_uuid: str, donor: User) -> list[NgoMatchOut]:
        donation = self._get_or_404(donation_uuid)
        if donation.donor_id != donor.id:
            raise ForbiddenError("You do not have access to this donation's matches.")

        matches = self.matching.find_matches(
            latitude=donation.latitude,
            longitude=donation.longitude,
            estimated_safe_hours=donation.estimated_safe_hours,
        )
        return [
            NgoMatchOut(
                ngo_id=match.ngo.user_id,
                organization_name=match.ngo.organization_name,
                address_line=match.ngo.address_line,
                latitude=match.ngo.latitude,
                longitude=match.ngo.longitude,
                distance_km=round(match.distance_km, 2),
                match_score=round(match.match_score, 4),
            )
            for match in matches
        ]

    def claim_donation(self, donation_uuid: str, ngo: User, requested_servings: int) -> FreshDonation:
        donation = self._get_or_404(donation_uuid)
        if donation.status not in (DonationStatus.PENDING.value, DonationStatus.MATCHED.value):
            raise ConflictError("This donation is no longer available to claim.", code="DONATION_ALREADY_CLAIMED")
        if self.claims.exists(donation.id, ngo.id):
            raise ConflictError("You have already claimed this donation.", code="ALREADY_CLAIMED_BY_YOU")
        if requested_servings > donation.quantity_servings:
            raise ValidationAppError(
                f"Cannot request {requested_servings} servings; only {donation.quantity_servings} are available."
            )

        self.claims.create(donation.id, ngo.id, requested_servings)
        self.donations.mark_matched_if_pending(donation.id, datetime.now(timezone.utc))

        self.db.commit()
        self.db.refresh(donation)
        return donation

    def list_claims(self, donation_uuid: str, donor: User) -> list[FreshDonationClaim]:
        donation = self._get_or_404(donation_uuid)
        if donation.donor_id != donor.id:
            raise ForbiddenError("Only the donor who created this donation can view its claims.")
        return self.claims.list_for_donation(donation.id)

    def approve_match(
        self, donation_uuid: str, donor: User, ngo_id: int, accepted_servings: int
    ) -> tuple[FreshDonation, FreshDonation | None]:
        donation = self._get_or_404(donation_uuid)
        if donation.donor_id != donor.id:
            raise ForbiddenError("Only the donor who created this donation can verify the claiming NGO.")
        if donation.status != DonationStatus.MATCHED.value:
            raise InvalidStateTransitionError(
                f"Cannot approve an NGO while donation is in '{donation.status}' status."
            )
        if not self.claims.exists(donation.id, ngo_id):
            raise NotFoundError("That NGO has not claimed this donation.")
        if accepted_servings > donation.quantity_servings:
            raise ValidationAppError(
                f"Cannot accept {accepted_servings} servings; only {donation.quantity_servings} are available."
            )

        remainder_servings = donation.quantity_servings - accepted_servings
        remainder_donation: FreshDonation | None = None
        if remainder_servings > 0:
            remainder_donation = FreshDonation(
                donor_id=donation.donor_id,
                food_name=donation.food_name,
                description=donation.description,
                quantity_servings=remainder_servings,
                image_url=donation.image_url,
                latitude=donation.latitude,
                longitude=donation.longitude,
                freshness_label=donation.freshness_label,
                freshness_score=donation.freshness_score,
                confidence_score=donation.confidence_score,
                estimated_safe_hours=donation.estimated_safe_hours,
                status=DonationStatus.PENDING.value,
                expires_at=donation.expires_at,
            )
            self.donations.create(remainder_donation)

        donation.quantity_servings = accepted_servings
        donation.ngo_id = ngo_id
        donation.status = DonationStatus.ACCEPTED.value
        donation.accepted_at = datetime.now(timezone.utc)
        self.claims.delete_all_for_donation(donation.id)

        self.db.commit()
        self.db.refresh(donation)
        if remainder_donation is not None:
            self.db.refresh(remainder_donation)
        return donation, remainder_donation

    def reject_claim(self, donation_uuid: str, donor: User, ngo_id: int) -> FreshDonation:
        donation = self._get_or_404(donation_uuid)
        if donation.donor_id != donor.id:
            raise ForbiddenError("Only the donor who created this donation can manage its claims.")
        if donation.status != DonationStatus.MATCHED.value:
            raise InvalidStateTransitionError(
                f"Cannot reject a claim while donation is in '{donation.status}' status."
            )

        claim = self.claims.get(donation.id, ngo_id)
        if claim is None:
            raise NotFoundError("That NGO has not claimed this donation.")
        self.claims.delete(claim)
        self.db.flush()

        if self.claims.count_for_donation(donation.id) == 0:
            donation.status = DonationStatus.PENDING.value
            donation.matched_at = None

        self.db.commit()
        self.db.refresh(donation)
        return donation

    def update_status(self, donation_uuid: str, ngo: User, new_status: DonationStatus) -> FreshDonation:
        donation = self._get_or_404(donation_uuid)
        if donation.ngo_id != ngo.id:
            raise ForbiddenError("Only the NGO assigned to this donation can update its status.")

        new_value = new_status.value
        allowed_next = VALID_TRANSITIONS.get(donation.status, set())
        if new_value not in allowed_next:
            raise InvalidStateTransitionError(
                f"Cannot transition donation from '{donation.status}' to '{new_value}'."
            )

        now = datetime.now(timezone.utc)
        donation.status = new_value
        if new_value == DonationStatus.PICKED_UP.value:
            donation.picked_up_at = now
        elif new_value == DonationStatus.COMPLETED.value:
            donation.completed_at = now

        self.db.commit()
        self.db.refresh(donation)
        return donation

    def cancel_donation(self, donation_uuid: str, donor: User) -> None:
        donation = self._get_or_404(donation_uuid)
        if donation.donor_id != donor.id:
            raise ForbiddenError("Only the donor who created this donation can cancel it.")
        if donation.status not in (DonationStatus.PENDING.value, DonationStatus.MATCHED.value):
            raise InvalidStateTransitionError("Only pending or matched donations can be cancelled.")

        self.db.delete(donation)
        self.db.commit()
