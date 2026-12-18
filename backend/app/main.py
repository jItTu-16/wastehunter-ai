from contextlib import asynccontextmanager
from datetime import date, timedelta
from pathlib import Path
from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, inspect, select, text
from sqlalchemy.orm import Session
from app.agents import distance_km
from app.auth import create_token, current_user, hash_password, verify_password
from app.config import settings
from app.database import Base, SessionLocal, engine, get_db
from app.fresh.routes import fresh_router, register_fresh_error_handlers
from app.models import DonationAllocation, DonationRecommendation, DonationRequest, EmailLog, FoodBank, Inventory, Notification, PickupSchedule, User
from app.schemas import AllocationRead, Dashboard, DonationSend, EmailDetail, EmailRead, FoodBankEmailUpdate, FoodBankRead, InventoryCreate, InventoryRead, InventoryUpdate, Login, NotificationRead, RecommendationRead, SimulatedReply, Token, UserCreate, UserRead
from app.scheduler import scheduler, start_scheduler
from app.seed import seed_demo_data, seed_food_banks
from app.llm_email import LLMEmailService
from app.services import EmailSimulationService, PipelineService, remove_exhausted_inventory, urgency_label

def ensure_legacy_schema():
    # Preserve compatibility with schemas created before the newer optional fields.
    columns = {c["name"] for c in inspect(engine).get_columns("users")} if inspect(engine).has_table("users") else set()
    if columns:
        with engine.begin() as conn:
            if "store_name" not in columns: conn.execute(text("ALTER TABLE users ADD COLUMN store_name VARCHAR(160)"))
            if "address" not in columns: conn.execute(text("ALTER TABLE users ADD COLUMN address VARCHAR(300)"))
            if "latitude" not in columns: conn.execute(text("ALTER TABLE users ADD COLUMN latitude FLOAT"))
            if "longitude" not in columns: conn.execute(text("ALTER TABLE users ADD COLUMN longitude FLOAT"))
            if "role" not in columns: conn.execute(text("ALTER TABLE users ADD COLUMN role VARCHAR(20) DEFAULT 'store' NOT NULL"))
            if "phone" not in columns: conn.execute(text("ALTER TABLE users ADD COLUMN phone VARCHAR(20)"))
            if "is_active" not in columns: conn.execute(text("ALTER TABLE users ADD COLUMN is_active BOOLEAN DEFAULT 1 NOT NULL"))
            request_columns = {c["name"] for c in inspect(engine).get_columns("donation_requests")} if inspect(engine).has_table("donation_requests") else set()
            if request_columns and "offered_quantity" not in request_columns: conn.execute(text("ALTER TABLE donation_requests ADD COLUMN offered_quantity INTEGER"))
            allocation_columns = {c["name"] for c in inspect(engine).get_columns("donation_allocations")} if inspect(engine).has_table("donation_allocations") else set()
            if allocation_columns and "item_name" not in allocation_columns: conn.execute(text("ALTER TABLE donation_allocations ADD COLUMN item_name VARCHAR(200)"))
            email_columns = {c["name"] for c in inspect(engine).get_columns("email_logs")} if inspect(engine).has_table("email_logs") else set()
            for name, definition in {
                "thread_id": "VARCHAR(64)", "direction": "VARCHAR(20)", "sender_name": "VARCHAR(200)", "sender_email": "VARCHAR(255)",
                "recipient_name": "VARCHAR(200)", "recipient_email": "VARCHAR(255)", "recipient_type": "VARCHAR(20)",
                "generated_at": "TIMESTAMP", "parent_email_id": "INTEGER",
            }.items():
                if email_columns and name not in email_columns:
                    conn.execute(text(f"ALTER TABLE email_logs ADD COLUMN {name} {definition}"))

@asynccontextmanager
async def lifespan(_: FastAPI):
    ensure_legacy_schema(); Base.metadata.create_all(engine)
    db = SessionLocal()
    try:
        for item in db.scalars(select(Inventory).where(Inventory.quantity <= 0)):
            remove_exhausted_inventory(db, item)
        db.commit(); seed_food_banks(db)
        if settings.seed_demo:
            seed_demo_data(db)
        # Generate recommendations for anything already near expiry, so the
        # dashboard is useful immediately after the first start.
        try:
            PipelineService().run(db)
        except Exception:
            db.rollback()
    finally:
        db.close()
    if settings.scheduler_enabled:
        start_scheduler()
    yield
    if scheduler.running:
        scheduler.shutdown(wait=False)

app = FastAPI(title="Waste-Hunter + FreshShare API", version="2.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=settings.cors_origin_list, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
register_fresh_error_handlers(app)
app.include_router(fresh_router)
Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.upload_dir), name="uploads")

@app.get("/")
def root():
    return {"name": settings.app_name, "docs": "/docs", "health": "/health"}

@app.get("/health")
def health_get():
    return {"status": "ok"}

@app.head("/health")
def health_head():
    return None

@app.post("/auth/signup", response_model=Token, status_code=201)
def signup(data: UserCreate, db: Session = Depends(get_db)):
    if db.scalar(select(User).where(User.email == data.email)): raise HTTPException(409, "Email already registered")
    user = User(name=data.name, store_name=data.store_name, address=data.address, email=str(data.email), password_hash=hash_password(data.password), latitude=data.latitude, longitude=data.longitude)
    db.add(user); db.commit(); db.refresh(user); return Token(access_token=create_token(user.id))
@app.post("/auth/login", response_model=Token)
def login(data: Login, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == data.email))
    if not user or not verify_password(data.password, user.password_hash): raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
    return Token(access_token=create_token(user.id))
@app.post("/auth/logout", status_code=204)
def logout(_: User = Depends(current_user)): return None
@app.get("/auth/me", response_model=UserRead)
def me(user: User = Depends(current_user)): return user

@app.get("/inventory", response_model=list[InventoryRead])
def inventory(search: str | None = None, sort: str = "expiry_date", direction: str = "asc", days_left: int | None = Query(default=None, ge=0), user: User = Depends(current_user), db: Session = Depends(get_db)):
    """List all inventory, or available items expiring within `days_left` calendar days."""
    columns = {"expiry_date": Inventory.expiry_date, "item_name": Inventory.item_name, "quantity": Inventory.quantity}; col = columns.get(sort, Inventory.expiry_date)
    q = select(Inventory).where(Inventory.owner_id == user.id, Inventory.active.is_(True))
    if search: q = q.where(Inventory.item_name.ilike(f"%{search}%"))
    if days_left is not None:
        q = q.where(
            Inventory.active.is_(True),
            Inventory.quantity > 0,
            Inventory.expiry_date >= date.today(),
            Inventory.expiry_date <= date.today() + timedelta(days=days_left),
        )
    return list(db.scalars(q.order_by(col.desc() if direction == "desc" else col.asc())))
@app.post("/inventory", response_model=InventoryRead, status_code=201)
def create(data: InventoryCreate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    if user.latitude is None or user.longitude is None: raise HTTPException(400, "Store location is required before adding inventory")
    item = Inventory(owner_id=user.id, **data.model_dump(), latitude=user.latitude, longitude=user.longitude); db.add(item); db.commit(); db.refresh(item)
    # Evaluate newly added near-expiry inventory immediately; this only creates
    # recommendations/alerts and never sends a donation request on its own.
    PipelineService().run(db, owner_id=user.id)
    return item
def owned(item_id: int, user: User, db: Session) -> Inventory:
    item = db.get(Inventory, item_id)
    if not item or item.owner_id != user.id: raise HTTPException(404, "Inventory item not found")
    return item
@app.put("/inventory/{item_id}", response_model=InventoryRead)
def update(item_id: int, data: InventoryUpdate, user: User = Depends(current_user), db: Session = Depends(get_db)):
    item = owned(item_id, user, db)
    for key, value in data.model_dump().items(): setattr(item, key, value)
    db.commit(); db.refresh(item)
    PipelineService().run(db, owner_id=user.id)
    return item
@app.delete("/inventory/{item_id}", status_code=204)
def delete(item_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    db.delete(owned(item_id, user, db)); db.commit()

@app.get("/foodbanks", response_model=list[FoodBankRead])
def foodbanks(_: User = Depends(current_user), db: Session = Depends(get_db)): return list(db.scalars(select(FoodBank)))
@app.put("/foodbanks/{food_bank_id}", response_model=FoodBankRead)
def update_foodbank_email(food_bank_id: int, data: FoodBankEmailUpdate, _: User = Depends(current_user), db: Session = Depends(get_db)):
    food_bank = db.get(FoodBank, food_bank_id)
    if not food_bank: raise HTTPException(404, "Food bank not found")
    food_bank.email = str(data.email); db.commit(); db.refresh(food_bank); return food_bank
def recommendations_for(user: User, db: Session) -> list[RecommendationRead]:
    recs = db.scalars(select(DonationRecommendation).join(Inventory).where(
        Inventory.owner_id == user.id,
        Inventory.active.is_(True),
        Inventory.quantity > 0,
        Inventory.expiry_date >= date.today(),
        Inventory.expiry_date <= date.today() + timedelta(days=settings.expiry_days_threshold),
        DonationRecommendation.status == "pending",
    )).all(); out = []
    for r in recs:
        pickup = db.scalar(select(PickupSchedule).where(PickupSchedule.recommendation_id == r.id)); days = (r.inventory.expiry_date - date.today()).days
        out.append(RecommendationRead(id=r.id, inventory_id=r.inventory_id, item_name=r.inventory.item_name, quantity=r.inventory.quantity, expiry_date=r.inventory.expiry_date, urgency=urgency_label(days), food_bank=r.food_bank.name, distance_km=r.distance_km, score=r.score, status=r.status, pickup_summary=pickup.summary if pickup else None))
    return out
@app.get("/matching", response_model=list[RecommendationRead])
@app.get("/recommendations", response_model=list[RecommendationRead])
def matching(user: User = Depends(current_user), db: Session = Depends(get_db)): return recommendations_for(user, db)
@app.post("/recommendations/approve")
def approve_recommendations(data: DonationSend, user: User = Depends(current_user), db: Session = Depends(get_db)):
    # Records an owner review without dispatching anything; dispatch remains explicit at /donation/send.
    for item_id in set(data.inventory_ids): owned(item_id, user, db)
    return {"approved_inventory_ids": list(set(data.inventory_ids)), "selected_food_bank_ids": list(set(data.food_bank_ids)), "message": "Selections reviewed. Confirm Send Donation Requests to contact food banks."}

@app.post("/donation/send")
def send_donation(data: DonationSend, user: User = Depends(current_user), db: Session = Depends(get_db)):
    items = [owned(item_id, user, db) for item_id in set(data.inventory_ids)]
    banks = list(db.scalars(select(FoodBank).where(FoodBank.id.in_(set(data.food_bank_ids)))))
    if len(banks) != len(set(data.food_bank_ids)): raise HTTPException(404, "Food bank not found")
    items = [i for i in items if i.active and i.quantity > 0]
    if not items: raise HTTPException(400, "No available inventory selected")
    quantities = data.donation_quantities or {}
    selected_quantities = {item.id: quantities.get(item.id, item.quantity) for item in items}
    if any(quantity <= 0 or quantity > next(item.quantity for item in items if item.id == item_id) for item_id, quantity in selected_quantities.items()): raise HTTPException(422, "Donation quantity must be greater than 0 and cannot exceed inventory")
    sent = generated = 0
    for bank in banks:
        rows = [(item, round(distance_km(item.latitude, item.longitude, bank.latitude, bank.longitude), 2), selected_quantities[item.id]) for item in items]
        created: list[tuple[DonationRequest, Inventory, float]] = []
        for item, distance, quantity in rows:
            existing = db.scalar(select(DonationRequest).where(DonationRequest.inventory_id == item.id, DonationRequest.food_bank_id == bank.id, DonationRequest.status == "sent"))
            if existing:
                # A prior dispatch can have created the request but failed before an
                # opportunity email was logged. Re-selecting it retries that email.
                already_generated = db.scalar(select(EmailLog).where(
                    EmailLog.recommendation_id == select(DonationRecommendation.id).where(DonationRecommendation.inventory_id == existing.inventory_id, DonationRecommendation.food_bank_id == bank.id).scalar_subquery(),
                    EmailLog.direction == "OUTGOING",
                ))
                if not already_generated:
                    created.append((existing, item, existing.distance_km))
                continue
            request = DonationRequest(inventory_id=item.id, food_bank_id=bank.id, owner_id=user.id, distance_km=distance, offered_quantity=quantity, status="sent"); db.add(request)
            db.add(Notification(owner_id=user.id, inventory_id=item.id, kind="donation_generated", message=f"Donation email generated for {bank.name}: {item.item_name}.")); sent += 1
            created.append((request, item, distance))
        if created:
            db.flush()
            request, _, _ = created[0]
            # A donation opportunity email represents the owner's full selection
            # for this food bank, not only rows newly created in this request.
            email_rows = rows
            pickup = db.scalar(select(PickupSchedule).join(DonationRecommendation).where(DonationRecommendation.inventory_id == request.inventory_id))
            pickup_details = pickup.summary if pickup else "Please coordinate pickup directly with the participating store."
            subject, body = LLMEmailService().donation_request(request.id, user.store_name or user.name, user.name, user.email, bank.name, email_rows, pickup_details)
            rec = db.scalar(select(DonationRecommendation).where(DonationRecommendation.inventory_id == request.inventory_id, DonationRecommendation.status == "pending"))
            # A user may manually select an item before it has a pipeline-created recommendation.
            if not rec:
                rec = DonationRecommendation(inventory_id=request.inventory_id, food_bank_id=bank.id, distance_km=request.distance_km, score=0, status="sent")
                db.add(rec); db.flush()
            EmailSimulationService().create_outgoing(db, recommendation_id=rec.id, sender=user, food_bank=bank, subject=subject, body=body, items=[(item, quantity) for item, _, quantity in rows])
            generated += 1
    db.commit(); return {"requests_sent": sent, "emails_generated": generated, "message": "Donation emails were generated in the simulated inbox. No real emails were sent."}

@app.get("/notifications", response_model=list[NotificationRead])
def notifications(user: User = Depends(current_user), db: Session = Depends(get_db)): return list(db.scalars(select(Notification).where(Notification.owner_id == user.id).order_by(Notification.created_at.desc()).limit(50)))
@app.get("/allocations", response_model=list[AllocationRead])
def allocations(user: User = Depends(current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(DonationAllocation).join(DonationRequest).where(DonationRequest.owner_id == user.id).order_by(DonationAllocation.created_at.desc())).all()
    return [AllocationRead(id=x.id, item_name=x.item_name or "Deleted inventory item", food_bank=x.food_bank.name, requested_quantity=x.requested_quantity, allocated_quantity=x.allocated_quantity, remaining_quantity=x.remaining_quantity, status=x.status, created_at=x.created_at) for x in rows]
@app.get("/donation/status")
def donation_status(user: User = Depends(current_user), db: Session = Depends(get_db)):
    requests = list(db.scalars(select(DonationRequest).where(DonationRequest.owner_id == user.id)))
    return {"sent": sum(x.status == "sent" for x in requests), "allocated": sum(x.status == "allocated" for x in requests), "exhausted": sum(x.status == "exhausted" for x in requests)}
@app.get("/emails", response_model=list[EmailRead])
def emails(user: User = Depends(current_user), db: Session = Depends(get_db)):
    return EmailSimulationService().list_for_owner(db, user.id)

@app.get("/emails/{email_id}", response_model=EmailDetail)
def email_detail(email_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)):
    service = EmailSimulationService()
    message = service.get_for_owner(db, email_id, user.id)
    return {**EmailRead.model_validate(message).model_dump(), "items": message.items, "thread": service.thread_for_owner(db, message, user.id)}

@app.post("/emails/{email_id}/simulate-reply", response_model=EmailRead, status_code=201)
def simulate_email_reply(email_id: int, data: SimulatedReply, user: User = Depends(current_user), db: Session = Depends(get_db)):
    return EmailSimulationService().simulate_reply(db, email_id, user, data)
@app.get("/dashboard", response_model=Dashboard)
def dashboard(user: User = Depends(current_user), db: Session = Depends(get_db)):
    items = list(db.scalars(select(Inventory).where(Inventory.owner_id == user.id))); near = [x for x in items if x.active and date.today() <= x.expiry_date <= date.today() + timedelta(days=3)]
    recs = db.scalar(select(func.count()).select_from(DonationRecommendation).join(Inventory).where(
        Inventory.owner_id == user.id,
        Inventory.active.is_(True),
        Inventory.quantity > 0,
        Inventory.expiry_date >= date.today(),
        Inventory.expiry_date <= date.today() + timedelta(days=settings.expiry_days_threshold),
        DonationRecommendation.status == "pending",
    )) or 0
    sent = db.scalar(select(func.count()).select_from(EmailLog).join(DonationRecommendation).join(Inventory).where(Inventory.owner_id == user.id, EmailLog.direction == "OUTGOING")) or 0
    return Dashboard(inventory_count=len(items), near_expiry_count=len(near), recommendation_count=recs, emails_sent=sent, units_at_risk=sum(x.quantity for x in near))
