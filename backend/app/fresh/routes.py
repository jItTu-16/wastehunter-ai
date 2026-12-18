import logging
from collections.abc import Callable

from fastapi import APIRouter, Depends, FastAPI, File, Form, Query, Request, UploadFile
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.fresh.exceptions import AppError, ForbiddenError, NotFoundError, UnauthorizedError
from app.fresh.matching import haversine_km
from app.fresh.repositories import DonationRepository, NgoRepository
from app.fresh.schemas import (
    ApproveClaimIn,
    ApproveClaimOut,
    ClaimDonationIn,
    DonationClaimOut,
    DonationCreateIn,
    DonationCreateOut,
    DonationListOut,
    DonationOut,
    DonationStatus,
    LoginIn,
    MeOut,
    NgoMatchOut,
    NgoOut,
    RegisterIn,
    StatusUpdateIn,
    TokenOut,
    UserOut,
    UserRole,
    UserUpdateIn,
)
from app.fresh.services import (
    AuthService,
    DonationService,
    UserService,
    serialize_claim,
    serialize_donation,
)
from app.models import User

logger = logging.getLogger(__name__)

bearer_scheme = HTTPBearer(auto_error=False)


def fresh_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None:
        raise UnauthorizedError("Missing authentication credentials.", code="MISSING_TOKEN")
    try:
        payload = jwt.decode(credentials.credentials, settings.secret_key, algorithms=[settings.algorithm])
        user_id = int(payload.get("sub"))
    except (JWTError, TypeError, ValueError) as exc:
        raise UnauthorizedError("Invalid authentication token.", code="INVALID_TOKEN") from exc

    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise UnauthorizedError("User not found or inactive.", code="INVALID_USER")
    return user


def require_role(*roles: UserRole) -> Callable[..., User]:
    allowed = {role.value for role in roles}

    def dependency(user: User = Depends(fresh_current_user)) -> User:
        if user.role not in allowed:
            raise ForbiddenError(
                f"This action requires role(s): {', '.join(sorted(allowed))}.",
                code="ROLE_FORBIDDEN",
            )
        return user

    return dependency


require_donor = require_role(UserRole.DONOR)
require_ngo = require_role(UserRole.NGO)

auth_router = APIRouter(prefix="/auth", tags=["freshshare-auth"])
users_router = APIRouter(prefix="/users", tags=["freshshare-users"])
donations_router = APIRouter(prefix="/donations", tags=["freshshare-donations"])
ngos_router = APIRouter(prefix="/ngos", tags=["freshshare-ngos"])


@auth_router.post("/register", response_model=TokenOut, status_code=201)
def register(payload: RegisterIn, db: Session = Depends(get_db)) -> TokenOut:
    return AuthService(db).register(payload)


@auth_router.post("/login", response_model=TokenOut)
def login(payload: LoginIn, db: Session = Depends(get_db)) -> TokenOut:
    return AuthService(db).login(payload)


@auth_router.get("/me", response_model=UserOut)
def read_me(user: User = Depends(fresh_current_user)) -> UserOut:
    return UserOut.model_validate(user)


@users_router.get("/me", response_model=MeOut)
def read_profile(user: User = Depends(fresh_current_user)) -> MeOut:
    return MeOut.model_validate(user)


@users_router.patch("/me", response_model=MeOut)
def update_profile(
    payload: UserUpdateIn, user: User = Depends(fresh_current_user), db: Session = Depends(get_db)
) -> MeOut:
    updated = UserService(db).update_me(user, payload)
    return MeOut.model_validate(updated)


@donations_router.post("", response_model=DonationCreateOut, status_code=201)
async def create_donation(
    food_name: str = Form(...),
    quantity_servings: int = Form(...),
    description: str | None = Form(default=None),
    image: UploadFile = File(...),
    donor: User = Depends(require_donor),
    db: Session = Depends(get_db),
) -> DonationCreateOut:
    payload = DonationCreateIn(food_name=food_name, description=description, quantity_servings=quantity_servings)
    return await DonationService(db).create_donation(donor, payload, image)


@donations_router.get("", response_model=DonationListOut)
def list_donations(
    status: DonationStatus | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    user: User = Depends(fresh_current_user),
    db: Session = Depends(get_db),
) -> DonationListOut:
    items, total = DonationService(db).list_donations(user, status=status, page=page, page_size=page_size)
    return DonationListOut(
        items=[serialize_donation(item, user) for item in items], total=total, page=page, page_size=page_size
    )


@donations_router.get("/{donation_uuid}", response_model=DonationOut)
def get_donation(
    donation_uuid: str, user: User = Depends(fresh_current_user), db: Session = Depends(get_db)
) -> DonationOut:
    donation = DonationService(db).get_donation(donation_uuid, user)
    return serialize_donation(donation, user)


@donations_router.get("/{donation_uuid}/nearby-ngos", response_model=list[NgoMatchOut])
def get_nearby_ngos(
    donation_uuid: str, donor: User = Depends(require_donor), db: Session = Depends(get_db)
) -> list[NgoMatchOut]:
    return DonationService(db).get_nearby_ngos(donation_uuid, donor)


@donations_router.post("/{donation_uuid}/claim", response_model=DonationOut)
def claim_donation(
    donation_uuid: str,
    payload: ClaimDonationIn,
    ngo: User = Depends(require_ngo),
    db: Session = Depends(get_db),
) -> DonationOut:
    donation = DonationService(db).claim_donation(donation_uuid, ngo, payload.requested_servings)
    return serialize_donation(donation, ngo)


@donations_router.get("/{donation_uuid}/claims", response_model=list[DonationClaimOut])
def list_claims(
    donation_uuid: str, donor: User = Depends(require_donor), db: Session = Depends(get_db)
) -> list[DonationClaimOut]:
    claims = DonationService(db).list_claims(donation_uuid, donor)
    return [serialize_claim(claim) for claim in claims]


@donations_router.post("/{donation_uuid}/claims/{ngo_id}/approve", response_model=ApproveClaimOut)
def approve_match(
    donation_uuid: str,
    ngo_id: int,
    payload: ApproveClaimIn,
    donor: User = Depends(require_donor),
    db: Session = Depends(get_db),
) -> ApproveClaimOut:
    accepted, remainder = DonationService(db).approve_match(
        donation_uuid, donor, ngo_id, payload.accepted_servings
    )
    return ApproveClaimOut(
        accepted=serialize_donation(accepted, donor),
        remainder=serialize_donation(remainder, donor) if remainder is not None else None,
    )


@donations_router.post("/{donation_uuid}/claims/{ngo_id}/reject", response_model=DonationOut)
def reject_claim(
    donation_uuid: str,
    ngo_id: int,
    donor: User = Depends(require_donor),
    db: Session = Depends(get_db),
) -> DonationOut:
    donation = DonationService(db).reject_claim(donation_uuid, donor, ngo_id)
    return serialize_donation(donation, donor)


@donations_router.patch("/{donation_uuid}/status", response_model=DonationOut)
def update_status(
    donation_uuid: str,
    payload: StatusUpdateIn,
    ngo: User = Depends(require_ngo),
    db: Session = Depends(get_db),
) -> DonationOut:
    donation = DonationService(db).update_status(donation_uuid, ngo, payload.status)
    return serialize_donation(donation, ngo)


@donations_router.delete("/{donation_uuid}", status_code=204)
def cancel_donation(
    donation_uuid: str, donor: User = Depends(require_donor), db: Session = Depends(get_db)
) -> None:
    DonationService(db).cancel_donation(donation_uuid, donor)


@ngos_router.get("", response_model=list[NgoOut])
def list_ngos(
    lat: float | None = Query(default=None, ge=-90, le=90),
    lng: float | None = Query(default=None, ge=-180, le=180),
    radius_km: float = Query(default=50.0, gt=0, le=500),
    user: User = Depends(fresh_current_user),
    db: Session = Depends(get_db),
) -> list[NgoOut]:
    ngos = NgoRepository(db).list_verified()
    if lat is not None and lng is not None:
        ngos = [n for n in ngos if haversine_km(lat, lng, n.latitude, n.longitude) <= radius_km]
    return [NgoOut.model_validate(n) for n in ngos]


@ngos_router.get("/me/donations", response_model=DonationListOut)
def list_my_claimed_donations(
    status: DonationStatus | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    ngo: User = Depends(require_ngo),
    db: Session = Depends(get_db),
) -> DonationListOut:
    offset = (page - 1) * page_size
    items, total = DonationRepository(db).list_for_ngo(ngo.id, status=status, offset=offset, limit=page_size)
    return DonationListOut(
        items=[serialize_donation(item, ngo) for item in items], total=total, page=page, page_size=page_size
    )


@ngos_router.get("/{ngo_id}", response_model=NgoOut)
def get_ngo(
    ngo_id: int, user: User = Depends(fresh_current_user), db: Session = Depends(get_db)
) -> NgoOut:
    ngo = NgoRepository(db).get_by_id(ngo_id)
    if ngo is None:
        raise NotFoundError("NGO not found.")
    return NgoOut.model_validate(ngo)


fresh_router = APIRouter(prefix="/api/v1")
fresh_router.include_router(auth_router)
fresh_router.include_router(users_router)
fresh_router.include_router(donations_router)
fresh_router.include_router(ngos_router)


def register_fresh_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def handle_app_error(request: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": {"code": exc.code, "message": exc.message, "status_code": exc.status_code}},
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
        return JSONResponse(
            status_code=422,
            content={
                "error": {
                    "code": "VALIDATION_ERROR",
                    "message": "Request validation failed.",
                    "status_code": 422,
                    "details": jsonable_encoder(exc.errors()),
                }
            },
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled exception while processing %s %s", request.method, request.url)
        return JSONResponse(
            status_code=500,
            content={
                "error": {
                    "code": "INTERNAL_ERROR",
                    "message": "An unexpected error occurred.",
                    "status_code": 500,
                }
            },
        )
