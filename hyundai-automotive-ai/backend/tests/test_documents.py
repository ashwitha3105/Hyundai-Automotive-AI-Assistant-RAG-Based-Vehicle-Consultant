from app.utils.file_validation import validate_pdf_bytes


def test_pdf_validation_rejects_invalid_and_accepts_valid():
    ok, err, _ = validate_pdf_bytes("notes.txt", "text/plain", b"hello", 5_000_000)
    assert ok is False
    assert "Only .pdf" in err

    ok, err, _ = validate_pdf_bytes("fake.pdf", "application/pdf", b"not a pdf", 5_000_000)
    assert ok is False

    valid_pdf = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF"
    ok, err, safe = validate_pdf_bytes("../Hyundai Creta.pdf", "application/pdf", valid_pdf, 5_000_000)
    assert ok is True
    assert safe == "Hyundai_Creta.pdf"


def test_document_upload_rejects_invalid_extension(client):
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Doc Tester",
            "email": "docs@cyepro.com",
            "password": "HyundaiPass123",
            "confirm_password": "HyundaiPass123",
        },
    )
    token = reg.json()["access_token"]

    res = client.post(
        "/api/documents/upload",
        headers={"Authorization": f"Bearer {token}"},
        files={"file": ("bad.txt", b"plain text", "text/plain")},
    )
    assert res.status_code == 400
