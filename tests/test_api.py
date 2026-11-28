from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_home():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["status"] == "running"


def test_health():
    response = client.get("/health")
    assert response.status_code == 200


def test_invalid_service_state():
    response = client.post("/simulate/invalid")
    assert response.status_code == 400


def test_incidents():
    response = client.get("/incidents")
    assert response.status_code == 200
    assert "incidents" in response.json()