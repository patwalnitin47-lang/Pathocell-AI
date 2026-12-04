"""
PathoCell AI - Health API Tests
"""

import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from fastapi.testclient import TestClient
from backend.app.main import app

client = TestClient(app)


def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["indicator"] in ("green", "amber")
    assert data["app_name"] == "PathoCell AI"
    assert data["model_loaded"] is True
    assert "disclaimer" in data
    assert "Research prototype" in data["disclaimer"]


def test_root_endpoint():
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["product"] == "PathoCell AI"
    assert data["clinician"] == "Dr. Sanket Kumar Tiwari"
