from dataclasses import dataclass
from datetime import date,datetime,timedelta
from math import atan2,cos,radians,sin,sqrt
from app.models import FoodBank,Inventory
def distance_km(a:float,b:float,c:float,d:float)->float:
    x,y=radians(c-a),radians(d-b); h=sin(x/2)**2+cos(radians(a))*cos(radians(c))*sin(y/2)**2;return 6371*2*atan2(sqrt(h),sqrt(1-h))
@dataclass(frozen=True)
class Candidate: inventory:Inventory; urgency:int
class InventoryAgent:
    def candidates(self,items:list[Inventory],threshold:int)->list[Inventory]:return [x for x in items if x.active and date.today()<=x.expiry_date<=date.today()+timedelta(days=threshold)]
class ExpiryDetectionAgent:
    def prioritize(self,items:list[Inventory])->list[Candidate]:return sorted([Candidate(x,(x.expiry_date-date.today()).days) for x in items],key=lambda x:x.urgency)
class FoodBankDiscoveryAgent:
    def nearby(self,item:Inventory,banks:list[FoodBank])->list[tuple[FoodBank,float]]:return [(b,round(distance_km(item.latitude,item.longitude,b.latitude,b.longitude),2)) for b in banks]
class MatchingAgent:
    def best(self,nearby:list[tuple[FoodBank,float]],urgency:int)->tuple[FoodBank,float,float]|None:
        if not nearby:return None
        bank,distance=min(nearby,key=lambda x:x[1]);return bank,distance,round(max(0,100-distance*2-urgency),2)
class LogisticsAgent:
    def schedule(self,item:Inventory,bank:FoodBank,distance:float)->tuple[datetime,str]:
        when=datetime.now().replace(minute=0,second=0,microsecond=0)+timedelta(hours=2);return when,f"Pickup for {item.quantity} × {item.item_name}; {distance} km to {bank.name}."
class EmailAgent:
    disclaimer = "This donation request has been generated and managed by the Waste-Hunter AI Agent.\n\nIf you have any direct enquiries regarding the donated items, you may contact the store owner using the contact details provided above.\n\nTo confirm your interest in receiving these items, please reply with your requested quantities. The AI Agent will process requests on a first-come-first-served basis and allocate available inventory accordingly."
    def expiry_alert(self, item:Inventory, store:str, urgency:str)->tuple[str,str]:
        return f"Expiry alert: {item.item_name}", f"{store},\n\n{item.item_name}\nQuantity: {item.quantity}\nExpiry date: {item.expiry_date}\nUrgency: {urgency}\nRecommended action: Review and select this item for donation if appropriate.\n\nWaste-Hunter"
    def donation_request(self, store:str, owner_email:str, bank:FoodBank, rows:list[tuple[Inventory,float]])->tuple[str,str]:
        items = "\n".join(f"- {i.item_name}: {i.quantity} available | expiry {i.expiry_date} | {distance} km from store" for i, distance in rows)
        return f"Donation request from {store}", f"Hello {bank.name},\n\nStore Name: {store}\nStore Owner Contact Email: {owner_email}\n\nSelected items:\n{items}\n\n{self.disclaimer}"
