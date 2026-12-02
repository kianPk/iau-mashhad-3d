"""Downsample Poly Haven nature textures (diff/alpha/nor/rough) for web use."""
from pathlib import Path
from PIL import Image

src = Path(r"C:\Users\kian\Downloads\textures")
dst = Path(__file__).resolve().parents[1] / "public" / "campus" / "nature"
dst.mkdir(parents=True, exist_ok=True)

SIZE = 1536

# (src, dest, size, mode)  mode: RGB | L | RGBA-pair handled later
jobs = [
    # bark / trunk
    ("pine_tree_01_bark_diff_4k.png", "bark_pine_diff.jpg", SIZE, "RGB"),
    ("pine_tree_01_bark_nor_gl_4k.png", "bark_pine_nor.jpg", SIZE, "RGB"),
    ("pine_tree_01_bark_rough_4k.png", "bark_pine_rough.jpg", SIZE, "L"),
    ("jacaranda_tree_trunk_diff_4k.png", "bark_jac_diff.jpg", SIZE, "RGB"),
    ("jacaranda_tree_trunk_nor_gl_4k.png", "bark_jac_nor.jpg", SIZE, "RGB"),
    ("jacaranda_tree_trunk_rough_4k.png", "bark_jac_rough.jpg", SIZE, "L"),
    ("island_tree_02_branches_diff_4k.png", "bark_island_diff.jpg", SIZE, "RGB"),
    ("island_tree_02_branches_nor_gl_4k.png", "bark_island_nor.jpg", SIZE, "RGB"),
    ("island_tree_02_branches_rough_4k.png", "bark_island_rough.jpg", SIZE, "L"),
    ("tree_small_02_branch_diff_4k.png", "branch_small_diff.jpg", SIZE, "RGB"),
    ("tree_small_02_branch_nor_gl_4k.png", "branch_small_nor.jpg", SIZE, "RGB"),
    ("tree_small_02_branch_rough_4k.png", "branch_small_rough.jpg", SIZE, "L"),
    # leaves / twigs
    ("tree_small_02_leaves_diff_4k.png", "leaf_broad_diff.jpg", SIZE, "RGB"),
    ("tree_small_02_leaves_alpha_4k.png", "leaf_broad_alpha.jpg", SIZE, "L"),
    ("tree_small_02_leaves_nor_gl_4k.png", "leaf_broad_nor.jpg", SIZE, "RGB"),
    ("tree_small_02_leaves_rough_4k.png", "leaf_broad_rough.jpg", SIZE, "L"),
    ("jacaranda_tree_leaves_diff_4k.png", "leaf_jac_diff.jpg", SIZE, "RGB"),
    ("jacaranda_tree_leaves_alpha_4k.png", "leaf_jac_alpha.jpg", SIZE, "L"),
    ("jacaranda_tree_leaves_nor_gl_4k.png", "leaf_jac_nor.jpg", SIZE, "RGB"),
    ("jacaranda_tree_leaves_rough_4k.png", "leaf_jac_rough.jpg", SIZE, "L"),
    ("island_tree_02_leaves_diff_4k.png", "leaf_island_diff.jpg", SIZE, "RGB"),
    ("island_tree_02_leaves_alpha_4k.png", "leaf_island_alpha.jpg", SIZE, "L"),
    ("island_tree_02_leaves_nor_gl_4k.png", "leaf_island_nor.jpg", SIZE, "RGB"),
    ("island_tree_02_leaves_rough_4k.png", "leaf_island_rough.jpg", SIZE, "L"),
    ("pine_tree_01_twig_diff_4k.png", "pine_twig_diff.jpg", SIZE, "RGB"),
    ("pine_tree_01_twig_alpha_4k.png", "pine_twig_alpha.jpg", SIZE, "L"),
    ("pine_tree_01_twig_nor_gl_4k.png", "pine_twig_nor.jpg", SIZE, "RGB"),
    ("pine_tree_01_twig_rough_4k.png", "pine_twig_rough.jpg", SIZE, "L"),
    # plant
    ("celandine_01_diff_4k.jpg", "plant_celandine_diff.jpg", SIZE, "RGB"),
    ("celandine_01_alpha_4k.png", "plant_celandine_alpha.jpg", SIZE, "L"),
]

for src_name, out_name, size, mode in jobs:
    p = src / src_name
    if not p.exists():
        print("MISSING", src_name)
        continue
    im = Image.open(p).convert(mode)
    im = im.resize((size, size), Image.Resampling.LANCZOS)
    out = dst / out_name
    if mode == "L":
        im.save(out, quality=88, optimize=True)
    else:
        im.save(out, quality=88, optimize=True)
    print(f"{out_name:28s} {out.stat().st_size/1024:7.1f} KB")

# RGBA packs for foliage (diff + alpha) at 1024 for GPU memory
rgba_pairs = [
    ("leaf_broad", 1024),
    ("leaf_jac", 1024),
    ("leaf_island", 1024),
    ("pine_twig", 1024),
    ("plant_celandine", 1024),
]
for name, size in rgba_pairs:
    diff = Image.open(dst / f"{name}_diff.jpg").convert("RGB").resize((size, size), Image.Resampling.LANCZOS)
    alpha = Image.open(dst / f"{name}_alpha.jpg").convert("L").resize((size, size), Image.Resampling.LANCZOS)
    rgba = diff.copy()
    rgba.putalpha(alpha)
    out = dst / f"{name}_rgba.png"
    rgba.save(out, optimize=True)
    print(f"{out.name:28s} {out.stat().st_size/1024:7.1f} KB")

# also resize normals/rough for leaves to 1024 to match rgba
for name in ["leaf_broad", "leaf_jac", "leaf_island", "pine_twig"]:
    for suffix in ["nor", "rough"]:
        p = dst / f"{name}_{suffix}.jpg"
        if not p.exists():
            continue
        im = Image.open(p)
        im = im.resize((1024, 1024), Image.Resampling.LANCZOS)
        im.save(p, quality=88, optimize=True)

print("done ->", dst)
