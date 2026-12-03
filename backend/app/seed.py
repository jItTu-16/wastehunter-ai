from datetime import date, timedelta

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.auth import hash_password
from app.models import (
    DonationHistory,
    DonationRecommendation,
    EmailItem,
    EmailLog,
    FoodBank,
    Inventory,
    Notification,
    PickupSchedule,
    User,
)

BANKS = [
    ("Dehradun Community Food Bank", "dehradun-food-bank@example.org", 30.3275, 78.0455, 200),
    ("Rajpur Road Relief Shelter", "rajpur-relief@example.org", 30.341, 78.07, 120),
    ("Clement Town Charity Kitchen", "clement-kitchen@example.org", 30.287, 78.011, 90),
    ("Chakrata Road Food Aid Center", "chakrata-aid@example.org", 30.334, 77.985, 150),
    ("Sahastradhara Helping Hands", "sahastradhara-hands@example.org", 30.365, 78.081, 100),
    ("Selaqui Rural Support Trust", "selaqui-trust@example.org", 30.375, 77.87, 250),
    ("Paltan Bazaar Shelter Home", "paltan-shelter@example.org", 30.321, 78.036, 80),
    ("Premnagar Hope Foundation", "premnagar-hope@example.org", 30.348, 77.955, 110),
]

# (item name, quantity, days from today). Offsets are applied at seed time and
# re-applied on startup, so the demo stays useful instead of silently expiring.
DEMO_BATCHES = [
    ("Whole Wheat Bread", 24, 0),
    ("Fresh Milk 1L", 18, 1),
    ("Banana Pack", 40, 2),
    ("Paneer 500g", 12, 2),
    ("Curd 400g", 16, 3),
    ("Cooked Veg Curry", 8, 0),
    ("Mixed Vegetable Box", 22, 3),
    ("Mango Juice 1L", 14, 6),
    ("Basmati Rice 5kg", 9, 21),
    ("Whole Wheat Atta 10kg", 6, 30),
]

DEMO_EMAIL = "demo@wastehunter.app"
DEMO_PASSWORD = "demo1234"


def seed_food_banks(db: Session):
    if db.scalar(select(FoodBank.id).limit(1)):
        return
    db.add_all(
        [
            FoodBank(name=n, email=e, latitude=lat, longitude=lon, capacity=c)
            for n, e, lat, lon, c in BANKS
        ]
    )
    db.commit()


def _demo_batch(owner: User, name: str, quantity: int, offset: int, today: date) -> Inventory:
    return Inventory(
        owner_id=owner.id,
        item_name=name,
        quantity=quantity,
        expiry_date=today + timedelta(days=offset),
        latitude=owner.latitude,
        longitude=owner.longitude,
    )


def _clear_pending_plans(db: Session, inventory_ids: list[int]) -> None:
    """Drop pending suggestions and their generated alerts after dates move.

    Keeping them would leave scores and pickup slots calculated for the old
    expiry dates. Confirmed history, allocations and sent offers are untouched.
    """
    rec_ids = list(
        db.scalars(
            select(DonationRecommendation.id).where(
                DonationRecommendation.inventory_id.in_(inventory_ids),
                DonationRecommendation.status == "pending",
            )
        )
    )
    if not rec_ids:
        return
    email_ids = list(db.scalars(select(EmailLog.id).where(EmailLog.recommendation_id.in_(rec_ids))))
    if email_ids:
        db.execute(delete(EmailItem).where(EmailItem.email_id.in_(email_ids)))
        db.execute(delete(EmailLog).where(EmailLog.id.in_(email_ids)))
    db.execute(delete(Notification).where(Notification.inventory_id.in_(inventory_ids), Notification.kind == "expiry_alert"))
    db.execute(delete(PickupSchedule).where(PickupSchedule.recommendation_id.in_(rec_ids)))
    db.execute(delete(DonationHistory).where(DonationHistory.recommendation_id.in_(rec_ids)))
    db.execute(delete(DonationRecommendation).where(DonationRecommendation.id.in_(rec_ids)))


def refresh_demo_inventory(db: Session, demo: User) -> None:
    """Align the demo batches with today's date and add any new demo items."""
    today = date.today()
    existing = {
        item.item_name: item
        for item in db.scalars(select(Inventory).where(Inventory.owner_id == demo.id))
    }
    touched: list[int] = []
    for name, quantity, offset in DEMO_BATCHES:
        expiry = today + timedelta(days=offset)
        item = existing.get(name)
        if item is None:
            item = _demo_batch(demo, name, quantity, offset, today)
            db.add(item)
            db.flush()
            touched.append(item.id)
        elif item.expiry_date != expiry:
            item.expiry_date = expiry
            touched.append(item.id)
    if touched:
        _clear_pending_plans(db, touched)
    db.commit()


def seed_demo_data(db: Session) -> User | None:
    """Create a ready-to-explore demo store the first time the app starts.

    Disable with SEED_DEMO=false in the environment. Existing demo stores keep
    their data, but the seeded batches are re-dated so the dashboard still has
    near-expiry stock to work with.
    """
    demo = db.scalar(select(User).where(User.email == DEMO_EMAIL))
    if demo:
        refresh_demo_inventory(db, demo)
        return demo

    demo = User(
        name="Jitendra Singh",
        store_name="Green Basket Supermarket",
        address="Rajpur Road, Dehradun, Uttarakhand",
        email=DEMO_EMAIL,
        password_hash=hash_password(DEMO_PASSWORD),
        latitude=30.3255,
        longitude=78.0422,
    )
    db.add(demo)
    db.flush()

    today = date.today()
    db.add_all([_demo_batch(demo, name, quantity, offset, today) for name, quantity, offset in DEMO_BATCHES])
    db.commit()
    db.refresh(demo)
    return demo
