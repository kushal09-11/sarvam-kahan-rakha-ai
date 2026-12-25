import json
from typing import Any

import httpx
from pydantic import BaseModel

from .config import Settings
from .exceptions import InvalidProviderResponse, ProviderTimeout, ProviderUnavailable


class SarvamClient:
    """Small HTTP client for Sarvam's documented V2 Chat Completions API."""

    def __init__(self, settings: Settings, client: httpx.Client | None = None):
        self.settings = settings
        self.client = client or httpx.Client(timeout=settings.sarvam_timeout_seconds)

    def complete(self, *, system: str, user: str, output_model: type[BaseModel]) -> dict[str, Any]:
        key = self.settings.sarvam_api_key
        if key is None or not key.get_secret_value():
            raise ProviderUnavailable()
        payload = {
            "model": self.settings.sarvam_model,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "response_format": {
                "type": "json_schema",
                "json_schema": {
                    "name": output_model.__name__.lower(),
                    "strict": True,
                    "schema": output_model.model_json_schema(),
                },
            },
        }
        try:
            response = self.client.post(
                self.settings.sarvam_base_url.rstrip("/") + "/v2/chat/completions",
                headers={"api-subscription-key": key.get_secret_value()}, json=payload,
            )
        except httpx.TimeoutException as exc:
            raise ProviderTimeout() from exc
        except httpx.HTTPError as exc:
            raise ProviderUnavailable() from exc
        if response.status_code >= 500 or response.status_code == 429:
            raise ProviderUnavailable()
        if response.is_error:
            raise ProviderUnavailable()
        try:
            content = response.json()["choices"][0]["message"]["content"]
            if not isinstance(content, str) or not content.strip():
                raise ValueError("empty content")
            decoded = json.loads(content)
            if not isinstance(decoded, dict):
                raise ValueError("object required")
            return decoded
        except (KeyError, IndexError, TypeError, ValueError, json.JSONDecodeError) as exc:
            raise InvalidProviderResponse() from exc
