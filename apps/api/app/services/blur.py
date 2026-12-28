import io

from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.errors import ApiError

BLUR_CHECK_WIDTH = 512


def blur_score(data: bytes) -> float:
    try:
        with Image.open(io.BytesIO(data)) as source:
            source.load()
            image = ImageOps.exif_transpose(source).convert("L")
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as error:
        raise ApiError(422, "invalid_file", "This file could not be read as an image") from error
    if image.width > BLUR_CHECK_WIDTH:
        height = max(1, round(image.height * BLUR_CHECK_WIDTH / image.width))
        image = image.resize((BLUR_CHECK_WIDTH, height))
    width, height = image.size
    if width < 3 or height < 3:
        return 0.0
    pixels = image.tobytes()
    values: list[int] = []
    for y in range(1, height - 1):
        row = y * width
        for x in range(1, width - 1):
            index = row + x
            values.append(
                pixels[index - width]
                + pixels[index + width]
                + pixels[index - 1]
                + pixels[index + 1]
                - 4 * pixels[index]
            )
    mean = sum(values) / len(values)
    return sum((value - mean) ** 2 for value in values) / len(values)


def ensure_sharp(data: bytes, threshold: float) -> None:
    if blur_score(data) < threshold:
        raise ApiError(
            422,
            "blurry_image",
            "This photo is too blurry to read. Please take the photo again.",
        )
