import pytest

from settings import settings


@pytest.fixture(autouse=True)
def reset_runtime_settings():
    snapshot = settings.model_dump()
    yield
    for key, val in snapshot.items():
        setattr(settings, key, val)


@pytest.fixture
def sample_incident_query() -> str:
    return "checkout-service latency spiked after deployment v2.3.1 with 12% error rate"
