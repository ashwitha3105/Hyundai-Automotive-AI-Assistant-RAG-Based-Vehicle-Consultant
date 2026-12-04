from app.services.comparison_service import build_vehicle_comparison
from app.services.rag_service import route_intent


def test_intent_router_cases():
    assert route_intent("List all features of Hyundai Alcazar.")["intent"] == "vehicle_feature_query"
    assert route_intent("Compare Hyundai Alcazar and Hyundai Creta.")["intent"] == "vehicle_comparison"
    assert route_intent("Compare the different Hyundai Alcazar variants.")["intent"] == "variant_comparison"
    assert route_intent("Should I choose Hyundai i20 or Hyundai Aura?")["intent"] == "recommendation"
    assert route_intent("What is the weather tomorrow?")["intent"] == "unsupported_or_unrelated"


def test_missing_information_handled_honestly_in_chat(client):
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Chat Tester",
            "email": "chat@cyepro.com",
            "password": "HyundaiPass123",
            "confirm_password": "HyundaiPass123",
        },
    )
    token = reg.json()["access_token"]

    res = client.post(
        "/api/chat",
        headers={"Authorization": f"Bearer {token}"},
        json={"message": "List all features of Hyundai Alcazar."},
    )
    assert res.status_code == 200
    body = res.json()
    assert "assistant_message" in body
    assert "do not provide sufficient information" in body["assistant_message"]["content"]


def test_comparison_marks_missing_brochures_explicitly():
    comp = build_vehicle_comparison("Hyundai Alcazar", "Hyundai Creta", [], [])
    for row in comp["rows"]:
        assert row["vehicleAValue"] == "Not specified in uploaded brochures"
        assert row["vehicleBValue"] == "Not specified in uploaded brochures"
