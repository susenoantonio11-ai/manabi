"""Warna dasar landing page: dibaca publik, diubah hanya akun official (admin)."""
from tests.conftest import register, register_admin


def test_default_is_warm_and_public(client):
    r = client.get("/api/v1/site/landing-theme")
    assert r.status_code == 200
    assert r.json() == {"background": "warm"}


def test_learner_cannot_change(client):
    register(client)
    r = client.put("/api/v1/admin/site/landing-theme", json={"background": "white"})
    assert r.status_code == 403
    assert client.get("/api/v1/site/landing-theme").json()["background"] == "warm"


def test_anonymous_cannot_change(client):
    r = client.put("/api/v1/admin/site/landing-theme", json={"background": "white"})
    assert r.status_code == 401


def test_admin_switches_and_back(client):
    register_admin(client)
    r = client.put("/api/v1/admin/site/landing-theme", json={"background": "white"})
    assert r.status_code == 200 and r.json() == {"background": "white"}
    assert client.get("/api/v1/site/landing-theme").json()["background"] == "white"
    assert client.put("/api/v1/admin/site/landing-theme", json={"background": "warm"}).json()["background"] == "warm"
    assert client.put("/api/v1/admin/site/landing-theme", json={"background": "pink"}).status_code == 422
