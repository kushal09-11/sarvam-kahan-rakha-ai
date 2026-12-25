class ServiceError(Exception):
    status_code = 502
    detail = "Invalid provider response"


class ProviderUnavailable(ServiceError):
    status_code = 503
    detail = "Provider unavailable"


class ProviderTimeout(ServiceError):
    status_code = 504
    detail = "Provider timeout"


class InvalidProviderResponse(ServiceError):
    status_code = 502
    detail = "Invalid provider response"
