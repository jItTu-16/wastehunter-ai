from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field

class UserCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    store_name: str = Field(min_length=2, max_length=160)
    address: str = Field(min_length=5, max_length=300)
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
class Login(BaseModel): email: EmailStr; password: str
class DonorProfileRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    organization_name: str | None = None; address_line: str; latitude: float; longitude: float
class NgoProfileRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    organization_name: str; registration_number: str; address_line: str; latitude: float; longitude: float
    service_radius_km: float; daily_capacity_kg: float; is_verified: bool
class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int; name: str; store_name: str | None; address: str | None; email: EmailStr; latitude: float | None; longitude: float | None
    role: str = "store"; phone: str | None = None; is_active: bool = True
    donor_profile: DonorProfileRead | None = None; ngo_profile: NgoProfileRead | None = None
class Token(BaseModel): access_token: str; token_type: str = "bearer"
class InventoryCreate(BaseModel):
    item_name: str = Field(min_length=1, max_length=200); quantity: int = Field(gt=0); expiry_date: date
class InventoryUpdate(InventoryCreate): pass
class InventoryRead(InventoryCreate):
    model_config = ConfigDict(from_attributes=True)
    # Exhausted inventory remains visible to owners after an allocation sets it to 0.
    # Creation and editing still inherit the stricter quantity > 0 validation.
    quantity: int = Field(ge=0)
    latitude: float; longitude: float; id: int; created_at: datetime
class FoodBankRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int; name: str; email: EmailStr; latitude: float; longitude: float; capacity: int
class FoodBankEmailUpdate(BaseModel): email: EmailStr
class RecommendationRead(BaseModel):
    id: int; inventory_id: int; item_name: str; quantity: int; expiry_date: date; urgency: str; food_bank: str; distance_km: float; score: float; status: str; pickup_summary: str | None = None
class DonationSend(BaseModel):
    inventory_ids: list[int] = Field(min_length=1)
    food_bank_ids: list[int] = Field(min_length=1)
    donation_quantities: dict[int, int] | None = None
class NotificationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int; kind: str; message: str; read: bool; created_at: datetime
class AllocationRead(BaseModel): id: int; item_name: str; food_bank: str; requested_quantity: int; allocated_quantity: int; remaining_quantity: int; status: str; created_at: datetime
class EmailItemRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    inventory_id: int; item_name: str; available_quantity: int
class EmailRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int; thread_id: str | None; direction: str | None; sender_name: str | None; sender_email: str | None; recipient_name: str | None; recipient_email: str | None; recipient_type: str | None; subject: str; body: str; status: str; generated_at: datetime | None; parent_email_id: int | None
class EmailDetail(EmailRead):
    items: list[EmailItemRead] = []
    thread: list[EmailRead] = []
class SimulatedReplyItem(BaseModel):
    inventory_id: int
    requested_quantity: int = Field(ge=0)
class SimulatedReply(BaseModel):
    items: list[SimulatedReplyItem] = Field(min_length=1)
class Dashboard(BaseModel): inventory_count: int; near_expiry_count: int; recommendation_count: int; emails_sent: int; units_at_risk: int
