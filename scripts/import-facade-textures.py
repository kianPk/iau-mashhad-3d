"""Import building facade + street lamp textures from Downloads."""
from pathlib import Path
from PIL import Image

src = Path(r"C:\Users\kian\Downloads\textures")
dst = Path(__file__).resolve().parents[1] / "public" / "campus" / "facades"
dst.mkdir(parents=True, exist_ok=True)

SIZE = 1536
jobs = [
    ("modular_urban_apartments_facade_plaster_diff_4k.png", "plaster_diff.jpg", SIZE, "RGB"),
    ("modular_urban_apartments_facade_plaster_nor_gl_4k.png", "plaster_nor.jpg", SIZE, "RGB"),
    ("modular_urban_apartments_facade_plaster_rough_4k.png", "plaster_rough.jpg", SIZE, "L"),
    ("modular_urban_apartments_facade_trim_01_diff_4k.png", "trim_diff.jpg", 1024, "RGB"),
    ("modular_urban_apartments_facade_trim_01_nor_gl_4k.png", "trim_nor.jpg", 1024, "RGB"),
    ("modular_urban_apartments_facade_trim_01_rough_4k.png", "trim_rough.jpg", 1024, "L"),
    ("modular_factory_facade_brick_diff_4k.png", "brick_diff.jpg", SIZE, "RGB"),
    ("modular_factory_facade_brick_nor_gl_4k.png", "brick_nor.jpg", SIZE, "RGB"),
    ("modular_factory_facade_brick_rough_4k.png", "brick_rough.jpg", SIZE, "L"),
    ("modular_factory_facade_windows_diff_4k.png", "windows_diff.jpg", 1024, "RGB"),
    ("modular_factory_facade_windows_nor_gl_4k.png", "windows_nor.jpg", 1024, "RGB"),
    ("modular_factory_facade_windows_rough_4k.png", "windows_rough.jpg", 1024, "L"),
    ("modular_factory_facade_windows_alpha_4k.png", "windows_alpha.jpg", 1024, "L"),
    ("modular_factory_facade_doors_diff_4k.png", "doors_diff.jpg", 1024, "RGB"),
    ("street_lamp_01_diff_4k.jpg", "lamp_diff.jpg", 1024, "RGB"),
    ("street_lamp_01_opacity_4k.png", "lamp_opacity.jpg", 1024, "L"),
    ("covered_car_diff_4k.jpg", "covered_car_diff.jpg", 1024, "RGB"),
]

for src_name, out_name, size, mode in jobs:
    p = src / src_name
    if not p.exists():
        print("MISSING", src_name)
        continue
    im = Image.open(p).convert(mode).resize((size, size), Image.Resampling.LANCZOS)
    out = dst / out_name
    im.save(out, quality=88, optimize=True)
    print(f"{out_name:24s} {out.stat().st_size/1024:7.1f} KB")

# windows rgba
diff = Image.open(dst / "windows_diff.jpg").convert("RGB")
alpha = Image.open(dst / "windows_alpha.jpg").convert("L")
rgba = diff.copy()
rgba.putalpha(alpha)
rgba.save(dst / "windows_rgba.png", optimize=True)
print("windows_rgba.png", round((dst / "windows_rgba.png").stat().st_size / 1024, 1), "KB")
print("done ->", dst)
