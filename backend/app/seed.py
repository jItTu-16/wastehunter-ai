from sqlalchemy import select
from sqlalchemy.orm import Session
from app.models import FoodBank
BANKS=[("Dehradun Community Food Bank","dehradun-food-bank@example.org",30.3255,78.0422,200),("Rajpur Road Relief Shelter","rajpur-relief@example.org",30.341,78.07,120),("Clement Town Charity Kitchen","clement-kitchen@example.org",30.287,78.011,90),("Chakrata Road Food Aid Center","chakrata-aid@example.org",30.334,77.985,150),("Sahastradhara Helping Hands","sahastradhara-hands@example.org",30.365,78.081,100),("Selaqui Rural Support Trust","selaqui-trust@example.org",30.375,77.87,250),("Paltan Bazaar Shelter Home","paltan-shelter@example.org",30.321,78.036,80),("Premnagar Hope Foundation","premnagar-hope@example.org",30.348,77.955,110)]
def seed_food_banks(db:Session):
    if db.scalar(select(FoodBank.id).limit(1)):return
    db.add_all([FoodBank(name=n,email=e,latitude=lat,longitude=lon,capacity=c) for n,e,lat,lon,c in BANKS]);db.commit()
