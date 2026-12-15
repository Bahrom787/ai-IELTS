async def test_register_login_logout_me(anon):
    r = await anon.post("/api/auth/register", json={"email": "Kim@Example.com", "password": "password123", "name": "Ким"})
    assert r.status_code == 201
    user = r.json()
    assert user["email"] == "kim@example.com" and user["role"] == "user" and user["exam_type"] == "academic"
    assert "ielts_session" in r.cookies
    assert (await anon.get("/api/auth/me")).json()["name"] == "Ким"

    assert (await anon.post("/api/auth/logout")).json() == {"ok": True}
    anon.cookies.clear()
    assert (await anon.get("/api/auth/me")).status_code == 401

    bad = await anon.post("/api/auth/login", json={"email": "kim@example.com", "password": "wrong-password"})
    assert bad.status_code == 401
    ok = await anon.post("/api/auth/login", json={"email": "KIM@example.com", "password": "password123"})
    assert ok.status_code == 200
    assert (await anon.get("/api/auth/me")).status_code == 200


async def test_register_validation_and_duplicates(anon, client):
    assert (await anon.post("/api/auth/register", json={"email": "x@example.com", "password": "short"})).status_code == 422
    assert (await anon.post("/api/auth/register", json={"email": "not-an-email", "password": "password123"})).status_code == 422
    dup = await anon.post("/api/auth/register", json={"email": "ADA@example.com", "password": "password123"})
    assert dup.status_code == 409


async def test_profile_and_password(client):
    r = await client.patch("/api/auth/me", json={"target_band": 7.3, "exam_type": "general", "exam_date": "2027-03-01", "native_language": "Russian"})
    assert r.status_code == 200
    u = r.json()
    assert u["target_band"] == 7.5 and u["exam_type"] == "general" and u["exam_date"] == "2027-03-01"
    assert (await client.patch("/api/auth/me", json={"name": "  "})).status_code == 422

    assert (await client.post("/api/auth/change-password", json={"current_password": "nope", "new_password": "newpassword1"})).status_code == 400
    assert (await client.post("/api/auth/change-password", json={"current_password": "password123", "new_password": "newpassword1"})).status_code == 200
    client.cookies.clear()
    assert (await client.post("/api/auth/login", json={"email": "ada@example.com", "password": "newpassword1"})).status_code == 200


async def test_admin_email_gets_admin_role(admin):
    assert (await admin.get("/api/auth/me")).json()["role"] == "admin"


async def test_login_rate_limit(anon, client):
    codes = [(await anon.post("/api/auth/login", json={"email": "ada@example.com", "password": "bad-password"})).status_code for _ in range(21)]
    assert codes[-1] == 429


async def test_bearer_header_and_bad_token(anon, client):
    token = client.cookies.get("ielts_session")
    r = await anon.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    assert (await anon.get("/api/auth/me", headers={"Authorization": "Bearer garbage"})).status_code == 401
