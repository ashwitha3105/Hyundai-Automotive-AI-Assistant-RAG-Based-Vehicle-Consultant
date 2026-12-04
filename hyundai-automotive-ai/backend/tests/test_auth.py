from app.core.security import hash_password, verify_password


def test_password_hashing_roundtrip():
    hashed = hash_password("HyundaiPass123")
    assert hashed != "HyundaiPass123"
    assert verify_password("HyundaiPass123", hashed) is True
    assert verify_password("WrongPass", hashed) is False


def test_register_login_and_protected_route(client):
    res = client.post(
        "/api/auth/register",
        json={
            "full_name": "Ananya Sharma",
            "email": "ananya@cyepro.com",
            "password": "HyundaiPass123",
            "confirm_password": "HyundaiPass123",
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert "access_token" in data
    assert "password_hash" not in data["user"]

    # Duplicate email prevented
    dup = client.post(
        "/api/auth/register",
        json={
            "full_name": "Ananya Duplicate",
            "email": "ananya@cyepro.com",
            "password": "HyundaiPass123",
            "confirm_password": "HyundaiPass123",
        },
    )
    assert dup.status_code == 409

    # Login succeeds
    login_res = client.post(
        "/api/auth/login",
        json={"email": "ananya@cyepro.com", "password": "HyundaiPass123"},
    )
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]

    # Protected /me requires valid token
    unauth = client.get("/api/auth/me")
    assert unauth.status_code == 401

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "ananya@cyepro.com"
