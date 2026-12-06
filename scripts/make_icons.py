from pathlib import Path

from PIL import Image, ImageDraw


def make_icon(size: int) -> Image.Image:
    image = Image.new("RGBA", (256, 256))
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((8, 8, 247, 247), radius=54, fill="#B42923")
    draw.rounded_rectangle((111, 48, 145, 129), radius=11, fill="white")
    draw.line(((81, 107), (128, 154), (175, 107)), fill="white", width=24, joint="curve")
    draw.ellipse((69, 95, 92, 118), fill="white")
    draw.ellipse((163, 95, 186, 118), fill="white")
    draw.rounded_rectangle((60, 178, 196, 203), radius=12, fill="white")
    return image.resize((size, size), Image.Resampling.LANCZOS)


if __name__ == "__main__":
    output = Path(__file__).resolve().parent.parent / "extension" / "icons"
    output.mkdir(exist_ok=True)
    for size in (16, 32, 48, 128):
        make_icon(size).save(output / f"icon-{size}.png")
