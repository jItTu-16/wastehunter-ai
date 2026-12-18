class AppError(Exception):
    """Base application error, carries an API-facing error code and HTTP status."""

    code: str = "APP_ERROR"
    status_code: int = 400

    def __init__(self, message: str, code: str | None = None, status_code: int | None = None) -> None:
        self.message = message
        if code is not None:
            self.code = code
        if status_code is not None:
            self.status_code = status_code
        super().__init__(message)


class NotFoundError(AppError):
    code = "NOT_FOUND"
    status_code = 404


class ValidationAppError(AppError):
    code = "VALIDATION_ERROR"
    status_code = 400


class UnauthorizedError(AppError):
    code = "UNAUTHORIZED"
    status_code = 401


class ForbiddenError(AppError):
    code = "FORBIDDEN"
    status_code = 403


class ConflictError(AppError):
    code = "CONFLICT"
    status_code = 409


class InvalidStateTransitionError(AppError):
    code = "INVALID_STATE_TRANSITION"
    status_code = 422


class AIServiceError(AppError):
    code = "AI_SERVICE_ERROR"
    status_code = 502


class NoFoodDetectedError(AppError):
    code = "NO_FOOD_DETECTED"
    status_code = 422
