from datetime import date, datetime
from uuid import uuid4

from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.database import Base

class Entity(Base):
    __abstract__ = True
    id: Mapped[int] = mapped_column(primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

class User(Entity):
    __tablename__ = "users"
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    name: Mapped[str] = mapped_column(String(120))
    store_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    address: Mapped[str | None] = mapped_column(String(300), nullable=True)
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    # "store" (expiry-tracked inventory), "donor" or "ngo" (photo freshness flow).
    role: Mapped[str] = mapped_column(String(20), default="store", server_default="store")
    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="1")
    inventory: Mapped[list["Inventory"]] = relationship(back_populates="owner", cascade="all, delete-orphan")
    donor_profile: Mapped["DonorProfile | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    ngo_profile: Mapped["NgoProfile | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )

    @property
    def full_name(self) -> str:
        """Alias used by the FreshShare donor/NGO API."""
        return self.name

    @full_name.setter
    def full_name(self, value: str) -> None:
        self.name = value

class Inventory(Entity):
    __tablename__ = "inventory"
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    item_name: Mapped[str] = mapped_column(String(200), index=True)
    quantity: Mapped[int] = mapped_column(Integer)
    expiry_date: Mapped[date] = mapped_column(Date, index=True)
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    owner: Mapped[User] = relationship(back_populates="inventory")

class FoodBank(Entity):
    __tablename__ = "food_banks"
    name: Mapped[str] = mapped_column(String(200), unique=True)
    email: Mapped[str] = mapped_column(String(255))
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    capacity: Mapped[int] = mapped_column(Integer)

class DonationRecommendation(Entity):
    __tablename__ = "donation_recommendations"
    inventory_id: Mapped[int] = mapped_column(ForeignKey("inventory.id"), index=True)
    food_bank_id: Mapped[int] = mapped_column(ForeignKey("food_banks.id"))
    distance_km: Mapped[float] = mapped_column(Float)
    score: Mapped[float] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(30), default="pending")
    inventory: Mapped[Inventory] = relationship()
    food_bank: Mapped[FoodBank] = relationship()

class DonationRequest(Entity):
    __tablename__ = "donation_requests"
    inventory_id: Mapped[int] = mapped_column(ForeignKey("inventory.id"), index=True)
    food_bank_id: Mapped[int] = mapped_column(ForeignKey("food_banks.id"), index=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    distance_km: Mapped[float] = mapped_column(Float)
    offered_quantity: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="sent")
    inventory: Mapped[Inventory] = relationship()
    food_bank: Mapped[FoodBank] = relationship()

class DonationAllocation(Entity):
    __tablename__ = "donation_allocations"
    donation_request_id: Mapped[int] = mapped_column(ForeignKey("donation_requests.id"), unique=True)
    inventory_id: Mapped[int] = mapped_column(ForeignKey("inventory.id"), index=True)
    food_bank_id: Mapped[int] = mapped_column(ForeignKey("food_banks.id"))
    item_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    requested_quantity: Mapped[int] = mapped_column(Integer)
    allocated_quantity: Mapped[int] = mapped_column(Integer)
    remaining_quantity: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(30), default="allocated")
    donation_request: Mapped[DonationRequest] = relationship()
    inventory: Mapped[Inventory] = relationship()
    food_bank: Mapped[FoodBank] = relationship()

class FoodBankResponse(Entity):
    __tablename__ = "food_bank_responses"
    donation_request_id: Mapped[int] = mapped_column(ForeignKey("donation_requests.id"), unique=True)
    requested_quantity: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(30))
    donation_request: Mapped[DonationRequest] = relationship()

class Notification(Entity):
    __tablename__ = "notifications"
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    inventory_id: Mapped[int | None] = mapped_column(ForeignKey("inventory.id"), nullable=True)
    kind: Mapped[str] = mapped_column(String(40))
    message: Mapped[str] = mapped_column(Text)
    read: Mapped[bool] = mapped_column(Boolean, default=False)

class PickupSchedule(Entity):
    __tablename__ = "pickup_schedules"
    recommendation_id: Mapped[int] = mapped_column(ForeignKey("donation_recommendations.id"), unique=True)
    scheduled_for: Mapped[datetime] = mapped_column(DateTime)
    summary: Mapped[str] = mapped_column(Text)

class DonationHistory(Entity):
    __tablename__ = "donation_history"
    recommendation_id: Mapped[int] = mapped_column(ForeignKey("donation_recommendations.id"), unique=True)
    status: Mapped[str] = mapped_column(String(30))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

class EmailLog(Entity):
    __tablename__ = "email_logs"
    recommendation_id: Mapped[int | None] = mapped_column(ForeignKey("donation_recommendations.id"), nullable=True, index=True)
    thread_id: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    direction: Mapped[str | None] = mapped_column(String(20), nullable=True)
    sender_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    sender_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    recipient_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    recipient_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    recipient_type: Mapped[str | None] = mapped_column(String(20), nullable=True)
    # Retained temporarily for compatibility with databases created before the simulator.
    recipient: Mapped[str | None] = mapped_column(String(255), nullable=True)
    subject: Mapped[str] = mapped_column(String(255))
    body: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(30), default="GENERATED")
    generated_at: Mapped[datetime | None] = mapped_column(DateTime, server_default=func.now(), nullable=True)
    parent_email_id: Mapped[int | None] = mapped_column(ForeignKey("email_logs.id"), nullable=True, index=True)
    items: Mapped[list["EmailItem"]] = relationship(back_populates="email", cascade="all, delete-orphan")

class EmailItem(Entity):
    __tablename__ = "email_items"
    email_id: Mapped[int] = mapped_column(ForeignKey("email_logs.id"), index=True)
    inventory_id: Mapped[int] = mapped_column(ForeignKey("inventory.id"), index=True)
    item_name: Mapped[str] = mapped_column(String(200))
    available_quantity: Mapped[int] = mapped_column(Integer)
    email: Mapped[EmailLog] = relationship(back_populates="items")

class AgentRun(Entity):
    __tablename__ = "agent_runs"
    owner_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(30))
    summary: Mapped[str] = mapped_column(Text)


class DonorProfile(Entity):
    """FreshShare donor profile, linked to the unified users table."""

    __tablename__ = "donor_profiles"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True)
    organization_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    address_line: Mapped[str] = mapped_column(String(500))
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    user: Mapped[User] = relationship(back_populates="donor_profile")


class NgoProfile(Entity):
    """FreshShare NGO profile (login-capable NGO partner for photo donations)."""

    __tablename__ = "ngo_profiles"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True)
    organization_name: Mapped[str] = mapped_column(String(255))
    registration_number: Mapped[str] = mapped_column(String(100))
    address_line: Mapped[str] = mapped_column(String(500))
    latitude: Mapped[float] = mapped_column(Float, index=True)
    longitude: Mapped[float] = mapped_column(Float, index=True)
    service_radius_km: Mapped[float] = mapped_column(Float, default=10.0)
    daily_capacity_kg: Mapped[float] = mapped_column(Float, default=50.0)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=True, server_default="1")
    user: Mapped[User] = relationship(back_populates="ngo_profile")


class FreshDonation(Entity):
    """Photo-assessed surplus cooked-food donation (FreshShare flow)."""

    __tablename__ = "fresh_donations"
    uuid: Mapped[str] = mapped_column(String(36), unique=True, index=True, default=lambda: str(uuid4()))
    donor_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    ngo_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    food_name: Mapped[str] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    quantity_servings: Mapped[int] = mapped_column(Integer)
    image_url: Mapped[str] = mapped_column(String(1000))
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    freshness_label: Mapped[str] = mapped_column(String(30))
    freshness_score: Mapped[float] = mapped_column(Float)
    confidence_score: Mapped[float] = mapped_column(Float)
    estimated_safe_hours: Mapped[float] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(20), default="pending", index=True)
    matched_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    picked_up_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    donor: Mapped[User] = relationship(foreign_keys=[donor_id])
    ngo: Mapped[User | None] = relationship(foreign_keys=[ngo_id])
    claims: Mapped[list["FreshDonationClaim"]] = relationship(
        back_populates="donation", cascade="all, delete-orphan"
    )


class FreshDonationClaim(Entity):
    """An NGO's expression of interest in a photo-assessed donation."""

    __tablename__ = "fresh_donation_claims"
    __table_args__ = (UniqueConstraint("donation_id", "ngo_id", name="uq_fresh_donation_claims_donation_ngo"),)
    donation_id: Mapped[int] = mapped_column(ForeignKey("fresh_donations.id", ondelete="CASCADE"), index=True)
    ngo_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    requested_servings: Mapped[int] = mapped_column(Integer)
    donation: Mapped[FreshDonation] = relationship(back_populates="claims")
    ngo: Mapped[User] = relationship(foreign_keys=[ngo_id])
