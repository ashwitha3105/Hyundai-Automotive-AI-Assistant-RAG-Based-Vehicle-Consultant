from app.services.pdf_service import detect_section_title, detect_vehicle_model
from app.utils.text_chunking import chunk_extracted_pages, split_text_with_overlap


def test_text_chunking_preserves_metadata_and_overlap():
    sample = " ".join(
        f"Hyundai brochure sentence {i} describes safety and engine specs." for i in range(15)
    )
    pieces = split_text_with_overlap(sample, chunk_size=220, chunk_overlap=50)
    assert len(pieces) >= 2

    chunks = chunk_extracted_pages(
        pages=[{"page_number": 7, "text": sample, "section_title": "Safety & ADAS"}],
        vehicle_model="Hyundai Alcazar",
        source_filename="Hyundai_Alcazar_Brochure.pdf",
        chunk_size=220,
        chunk_overlap=50,
    )
    assert chunks[0]["page_number"] == 7
    assert chunks[0]["section_title"] == "Safety & ADAS"
    assert chunks[0]["vehicle_model"] == "Hyundai Alcazar"
    assert chunks[0]["source_filename"] == "Hyundai_Alcazar_Brochure.pdf"


def test_vehicle_model_and_section_detection():
    assert detect_vehicle_model("hyundai_alcazar_2025.pdf", "") == "Hyundai Alcazar"
    assert detect_vehicle_model("brochure.pdf", "Explore the Hyundai Creta SUV") == "Hyundai Creta"
    assert detect_section_title("6 Airbags and Level 2 ADAS safety suite") == "Safety & ADAS"
