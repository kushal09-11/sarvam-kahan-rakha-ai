import secrets

from fastapi import Header

from .config import get_settings
from .exceptions import ProviderUnavailable


def require_service_auth(authorization: str | None = Header(default=None)):
    configured = get_settings().ai_secret
    if configured is None or not configured.get_secret_value():
        raise ProviderUnavailable()
    expected = f"Bearer {configured.get_secret_value()}"
    if authorization is None or not secrets.compare_digest(authorization, expected):
        from fastapi import HTTPException
        raise HTTPException(status_code=401, detail="Invalid service credentials")
