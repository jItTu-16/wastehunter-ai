from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import hash_password
from app.models import FoodBank, Inventory, User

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


def seed_demo_data(db: Session) -> User | None:
    """Create a ready-to-explore demo store the first time the app starts.

    Disable with SEED_DEMO=false in the environment.
    """
    existing = db.scalar(select(User).where(User.email == DEMO_EMAIL))
    if existing:
        return existing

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
    db.add_all(
        [
            Inventory(owner_id=demo.id, item_name="Whole Wheat Bread", quantity=24, expiry_date=today + timedelta(days=1), latitude=demo.latitude, longitude=demo.longitude),
            Inventory(owner_id=demo.id, item_name="Fresh Milk 1L", quantity=18, expiry_date=today + timedelta(days=2), latitude=demo.latitude, longitude=demo.longitude),
            Inventory(owner_id=demo.id, item_name="Banana Pack", quantity=40, expiry_date=today + timedelta(days=2), latitude=demo.latitude, longitude=demo.longitude),
            Inventory(owner_id=demo.id, item_name="Paneer 500g", quantity=12, expiry_date=today + timedelta(days=3), latitude=demo.latitude, longitude=demo.longitude),
            Inventory(owner_id=demo.id, item_name="Basmati Rice 5kg", quantity=9, expiry_date=today + timedelta(days=21), latitude=demo.latitude, longitude=demo.longitude),
        ]
    )
    db.commit()
    db.refresh(demo)
    return demo
