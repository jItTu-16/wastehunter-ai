from datetime import datetime
from enum import Enum
from typing import Annotated, Literal, Union

from pydantic import BaseModel, EmailStr, Field


class UserRole(str, Enum):
    STORE = "store"
    DONOR = "donor"
    NGO = "ngo"


class FreshnessLabel(str, Enum):
    FRESH = "fresh"
    MODERATELY_FRESH = "moderately_fresh"
    CONSUME_SOON = "consume_soon"
    NOT_RECOMMENDED = "not_recommended"


class DonationStatus(str, Enum):
    PENDING = "pending"
    MATCHED = "matched"
    ACCEPTED = "accepted"
    PICKED_UP = "picked_up"
    COMPLETED = "completed"
    EXPIRED = "expired"
    REJECTED = "rejected"


class DonorRegisterIn(BaseModel):
    role: Literal[UserRole.DONOR]
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    full_name: str = Field(min_length=1, max_length=255)
    phone: str = Field(min_length=6, max_length=20)
    organization_name: str | None = Field(default=None, max_length=255)
    address_line: str = Field(min_length=1, max_length=500)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


class NgoRegisterIn(BaseModel):
    role: Literal[UserRole.NGO]
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    full_name: str = Field(min_length=1, max_length=255)
    phone: str = Field(min_length=6, max_length=20)
    organization_name: str = Field(min_length=1, max_length=255)
    registration_number: str = Field(min_length=1, max_length=100)
    address_line: str = Field(min_length=1, max_length=500)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    service_radius_km: float = Field(default=10.0, gt=0, le=200)
    daily_capacity_kg: float = Field(default=50.0, gt=0)


RegisterIn = Annotated[Union[DonorRegisterIn, NgoRegisterIn], Field(discriminator="role")]


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    phone: str | None = None
    role: UserRole
    is_active: bool

    model_config = {"from_attributes": True}


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class DonorProfileOut(BaseModel):
    organization_name: str | None
    address_line: str
    latitude: float
    longitude: float

    model_config = {"from_attributes": True}


class NgoProfileOut(BaseModel):
    organization_name: str
    registration_number: str
    address_line: str
    latitude: float
    longitude: float
    service_radius_km: float
    daily_capacity_kg: float
    is_verified: bool

    model_config = {"from_attributes": True}


class MeOut(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    phone: str | None = None
    role: UserRole
    is_active: bool
    donor_profile: DonorProfileOut | None = None
    ngo_profile: NgoProfileOut | None = None

    model_config = {"from_attributes": True}


class UserUpdateIn(BaseModel):
    full_name: str | None = Field(default=None, min_length=1, max_length=255)
    phone: str | None = Field(default=None, min_length=6, max_length=20)
    address_line: str | None = Field(default=None, min_length=1, max_length=500)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    service_radius_km: float | None = Field(default=None, gt=0, le=200)
    daily_capacity_kg: float | None = Field(default=None, gt=0)


class DonationCreateIn(BaseModel):
    food_name: str = Field(min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=2000)
    quantity_servings: int = Field(gt=0, le=10000)


class DonationOut(BaseModel):
    id: str
    donor_id: int
    ngo_id: int | None
    food_name: str
    description: str | None
    quantity_servings: int
    image_url: str
    latitude: float
    longitude: float
    donor_address_line: str
    donor_name: str | None
    donor_phone: str | None
    ngo_organization_name: str | None
    ngo_registration_number: str | None
    ngo_address_line: str | None
    ngo_name: str | None
    ngo_phone: str | None
    viewer_has_claimed: bool
    freshness_label: FreshnessLabel
    freshness_score: float
    confidence_score: float
    estimated_safe_hours: float
    status: DonationStatus
    matched_at: datetime | None
    accepted_at: datetime | None
    picked_up_at: datetime | None
    completed_at: datetime | None
    expires_at: datetime
    created_at: datetime

    model_config = {"from_attributes": True}


class DonationCreateOut(DonationOut):
    matched_ngo_count: int


class DonationListOut(BaseModel):
    items: list[DonationOut]
    total: int
    page: int
    page_size: int


class NgoMatchOut(BaseModel):
    ngo_id: int
    organization_name: str
    address_line: str
    latitude: float
    longitude: float
    distance_km: float
    match_score: float


class ClaimDonationIn(BaseModel):
    requested_servings: int = Field(gt=0)


class DonationClaimOut(BaseModel):
    ngo_id: int
    organization_name: str
    registration_number: str
    address_line: str
    contact_name: str
    contact_phone: str
    requested_servings: int
    claimed_at: datetime


class ApproveClaimIn(BaseModel):
    accepted_servings: int = Field(gt=0)


class ApproveClaimOut(BaseModel):
    accepted: DonationOut
    remainder: DonationOut | None


class StatusUpdateIn(BaseModel):
    status: DonationStatus


class NgoOut(BaseModel):
    id: int
    organization_name: str
    registration_number: str
    address_line: str
    latitude: float
    longitude: float
    service_radius_km: float
    daily_capacity_kg: float
    is_verified: bool

    model_config = {"from_attributes": True}
