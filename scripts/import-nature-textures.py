"""Downsample Poly Haven nature textures into public/campus/nature for web use."""
from pathlib import Path
from PIL import Image

src = Path(r"C:\Users\kian\Downloads\textures")
dst = Path(__file__).resolve().parents[1] / "public" / "campus" / "nature"
dst.mkdir(parents=True, exist_ok=True)

jobs = [
    ("tree_small_02_leaves_diff_4k.png", "leaf_broad_diff.jpg", 1024, "RGB"),
    ("tree_small_02_leaves_alpha_4k.png", "leaf_broad_alpha.jpg", 1024, "L"),
    ("tree_small_02_branch_diff_4k.png", "branch_small_diff.jpg", 1024, "RGB"),
    ("pine_tree_01_bark_diff_4k.png", "bark_pine_diff.jpg", 1024, "RGB"),
    ("pine_tree_01_bark_nor_gl_4k.png", "bark_pine_nor.jpg", 1024, "RGB"),
    ("pine_tree_01_twig_diff_4k.png", "pine_twig_diff.jpg", 1024, "RGB"),
    ("pine_tree_01_twig_alpha_4k.png", "pine_twig_alpha.jpg", 1024, "L"),
    ("jacaranda_tree_leaves_diff_4k.png", "leaf_jac_diff.jpg", 1024, "RGB"),
    ("jacaranda_tree_leaves_alpha_4k.png", "leaf_jac_alpha.jpg", 1024, "L"),
    ("jacaranda_tree_trunk_diff_4k.png", "bark_jac_diff.jpg", 1024, "RGB"),
    ("island_tree_02_leaves_diff_4k.png", "leaf_island_diff.jpg", 1024, "RGB"),
    ("island_tree_02_leaves_alpha_4k.png", "leaf_island_alpha.jpg", 1024, "L"),
    ("island_tree_02_branches_diff_4k.png", "bark_island_diff.jpg", 1024, "RGB"),
    ("celandine_01_diff_4k.jpg", "plant_celandine_diff.jpg", 1024, "RGB"),
    ("celandine_01_alpha_4k.png", "plant_celandine_alpha.jpg", 1024, "L"),
]

for src_name, out_name, size, mode in jobs:
    p = src / src_name
    if not p.exists():
        print("MISSING", src_name)
        continue
    im = Image.open(p)
    im = im.convert(mode)
    im = im.resize((size, size), Image.Resampling.LANCZOS)
    out = dst / out_name
    im.save(out, quality=85, optimize=True)
    print(f"{out_name:28s} {out.stat().st_size/1024:7.1f} KB")

print("done ->", dst)
