import uuid
from pathlib import Path

from fastapi import UploadFile

from app.config import settings
from app.fresh.exceptions import ValidationAppError

ALLOWED_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}


class StorageService:
    def __init__(self) -> None:
        self.upload_dir = Path(settings.upload_dir)
        self.max_bytes = settings.max_upload_size_mb * 1024 * 1024
        self.upload_dir.mkdir(parents=True, exist_ok=True)

    async def save_image(self, file: UploadFile) -> tuple[str, bytes]:
        if file.content_type not in ALLOWED_CONTENT_TYPES:
            raise ValidationAppError(
                f"Unsupported image type '{file.content_type}'. Allowed: {', '.join(ALLOWED_CONTENT_TYPES)}.",
                code="UNSUPPORTED_IMAGE_TYPE",
            )

        contents = await file.read()
        if len(contents) > self.max_bytes:
            raise ValidationAppError(
                f"Image exceeds maximum size of {self.max_bytes // (1024 * 1024)}MB.",
                code="IMAGE_TOO_LARGE",
            )

        extension = Path(file.filename or "").suffix or ".jpg"
        filename = f"{uuid.uuid4().hex}{extension}"
        destination = self.upload_dir / filename
        destination.write_bytes(contents)

        return f"/uploads/{filename}", contents
