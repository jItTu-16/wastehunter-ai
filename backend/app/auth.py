from datetime import datetime,timedelta,timezone
from fastapi import Depends,HTTPException,status
from fastapi.security import HTTPAuthorizationCredentials,HTTPBearer
from jose import JWTError,jwt
import bcrypt
from sqlalchemy.orm import Session
from app.config import settings
from app.database import get_db
from app.models import User
bearer=HTTPBearer()
# Use bcrypt directly: this avoids passlib's legacy backend probe on Python 3.14,
# while retaining bcrypt-compatible hashes and the declared Passlib dependency.
def hash_password(value:str)->str:return bcrypt.hashpw(value.encode(),bcrypt.gensalt()).decode()
def verify_password(value:str,hashed:str)->bool:return bcrypt.checkpw(value.encode(),hashed.encode())
def create_token(user_id:int)->str:return jwt.encode({"sub":str(user_id),"exp":datetime.now(timezone.utc)+timedelta(minutes=settings.access_token_expire_minutes)},settings.secret_key,algorithm="HS256")
def current_user(creds:HTTPAuthorizationCredentials=Depends(bearer),db:Session=Depends(get_db))->User:
    try: user_id=int(jwt.decode(creds.credentials,settings.secret_key,algorithms=["HS256"])["sub"])
    except (JWTError,KeyError,ValueError):raise HTTPException(status.HTTP_401_UNAUTHORIZED,"Invalid authentication credentials")
    user=db.get(User,user_id)
    if not user:raise HTTPException(status.HTTP_401_UNAUTHORIZED,"User not found")
    return user
