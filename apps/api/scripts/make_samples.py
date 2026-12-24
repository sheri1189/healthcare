from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SAMPLES = Path(__file__).resolve().parents[1] / "samples"

SHEETS: dict[str, list[str]] = {
    "sample_prescription_2.png": [
        "SAMPLE PRESCRIPTION - FICTIONAL DATA",
        "Clinic: Example Family Clinic",
        "Patient: Sample Patient    Age: 52",
        "",
        "1. Tab. Fevrex 500 mg   1 + 1 + 1   3 days",
        "2. Tab. Painoff 500 mg   1 + 0 + 1   3 days",
        "3. Syp. Coughsoothe   1 tsp twice a day   5 days",
        "",
        "This image is synthetic and is used only for tests.",
    ],
}


def main() -> None:
    font = ImageFont.load_default(size=26)
    for name, lines in SHEETS.items():
        image = Image.new("RGB", (900, 700), "white")
        draw = ImageDraw.Draw(image)
        y = 40
        for line in lines:
            draw.text((40, y), line, fill="black", font=font)
            y += 56
        if name == "sample_prescription_2.png":
            draw.rectangle((520, 372, 600, 410), fill="black")
            draw.text((40, 560), "(a smudge covers one field on purpose)", fill="gray", font=font)
        image.save(SAMPLES / name, format="PNG")

    image = Image.new("RGB", (900, 700), "white")
    draw = ImageDraw.Draw(image)
    lines = [
        "SAMPLE PRESCRIPTION - FICTIONAL DATA",
        "Clinic: Example Family Clinic",
        "Patient: Sample Patient    Age: 35",
        "",
        "1. Tab.                  250 mg   1 + 1 + 0   7 days",
        "2. Cap. Demovit-C   1 once daily   30 days",
        "",
        "This image is synthetic and is used only for tests.",
    ]
    y = 40
    for line in lines:
        draw.text((40, y), line, fill="black", font=font)
        y += 56
    draw.rectangle((115, 256, 300, 288), fill="black")
    draw.text((40, 520), "(a blot covers one name on purpose)", fill="gray", font=font)
    image.save(SAMPLES / "sample_prescription_3.png", format="PNG")


if __name__ == "__main__":
    main()
