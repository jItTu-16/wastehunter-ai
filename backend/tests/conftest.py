import os
import shutil
import tempfile
import uuid
from collections.abc import Generator
from pathlib import Path
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

_TMP_DIR = Path(tempfile.mkdtemp(prefix="waste-hunter-tests-"))
os.environ["DATABASE_URL"] = f"sqlite:///{(_TMP_DIR / 'test.db').as_posix()}"
os.environ["UPLOAD_DIR"] = str(_TMP_DIR / "uploads")
os.environ["SCHEDULER_ENABLED"] = "false"
os.environ["SEED_DEMO"] = "false"
os.environ.setdefault("SECRET_KEY", "test-secret-key-do-not-use-in-production")

from app.fresh.ai_client import FreshnessPrediction  # noqa: E402
from app.fresh.schemas import FreshnessLabel  # noqa: E402
from app.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402

TEST_DATABASE_URL = os.environ["DATABASE_URL"]

engine = create_engine(TEST_DATABASE_URL, connect_args={"check_same_thread": False})
TestSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="session", autouse=True)
def _create_schema() -> Generator[None, None, None]:
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)
    engine.dispose()
    shutil.rmtree(_TMP_DIR, ignore_errors=True)


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    connection = engine.connect()
    transaction = connection.begin()
    session = TestSessionLocal(bind=connection)

    yield session

    session.close()
    transaction.rollback()
    connection.close()


@pytest.fixture
def client(db_session: Session) -> Generator[TestClient, None, None]:
    def override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def mock_ai_prediction():
    def _make(label: FreshnessLabel = FreshnessLabel.FRESH, safe_hours: float = 6.0):
        prediction = FreshnessPrediction(
            freshness_label=label,
            freshness_score=85.0,
            confidence_score=0.9,
            estimated_safe_hours=safe_hours,
            detected_food=True,
        )
        return patch(
            "app.fresh.services.AIClient.predict_freshness",
            new=AsyncMock(return_value=prediction),
        )

    return _make


def unique_email(prefix: str = "user") -> str:
    return f"{prefix}-{uuid.uuid4().hex[:10]}@example.com"
