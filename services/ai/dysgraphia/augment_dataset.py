"""Offline handwriting image augmentation for the dysgraphia dataset."""

from __future__ import annotations

import random
from pathlib import Path

import cv2
import numpy as np

DATASET_DIR = Path(__file__).resolve().parent / "DATASET DYSGRAPHIA HANDWRITING"
TARGET_PER_CLASS = 300
SEED = 42
IMAGE_EXTS = {".jpg", ".jpeg", ".png"}


def augment_image(img: np.ndarray, rng: random.Random) -> np.ndarray:
    """Apply handwriting-safe geometric and stroke-level augmentations."""
    h, w = img.shape[:2]

    # Small affine transform: slight rotation, zoom, and shift on black background
    angle = rng.uniform(-3.0, 3.0)
    scale = rng.uniform(0.94, 1.06)
    tx = rng.uniform(-0.03, 0.03) * w
    ty = rng.uniform(-0.03, 0.03) * h

    mat = cv2.getRotationMatrix2D((w / 2.0, h / 2.0), angle, scale)
    mat[0, 2] += tx
    mat[1, 2] += ty
    out = cv2.warpAffine(
        img,
        mat,
        (w, h),
        flags=cv2.INTER_LINEAR,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=(0, 0, 0) if img.ndim == 3 else 0,
    )

    # Slight stroke thickness variation
    morph_choice = rng.choice(["none", "dilate", "erode"])
    if morph_choice == "dilate":
        kernel = np.ones((2, 2), np.uint8)
        out = cv2.dilate(out, kernel, iterations=1)
    elif morph_choice == "erode":
        kernel = np.ones((2, 2), np.uint8)
        out = cv2.erode(out, kernel, iterations=1)

    # Slight contrast/brightness jitter
    alpha = rng.uniform(0.88, 1.12)
    beta = rng.uniform(-8, 8)
    out = cv2.convertScaleAbs(out, alpha=alpha, beta=beta)

    # Occasional light blur simulating camera softness
    if rng.random() < 0.35:
        out = cv2.GaussianBlur(out, (3, 3), sigmaX=0.5)

    return out


def main() -> None:
    rng = random.Random(SEED)
    if not DATASET_DIR.exists():
        raise FileNotFoundError(f"Dataset directory not found: {DATASET_DIR}")

    for class_dir in sorted(d for d in DATASET_DIR.iterdir() if d.is_dir()):
        # Remove previous augmented files so re-runs stay idempotent
        for old_aug in class_dir.glob("aug__*"):
            old_aug.unlink()

        originals = sorted(
            f for f in class_dir.iterdir()
            if f.is_file() and f.suffix.lower() in IMAGE_EXTS and not f.name.startswith("aug__")
        )
        needed = max(0, TARGET_PER_CLASS - len(originals))
        print(f"[{class_dir.name}] originals={len(originals)}, generating={needed}")

        variant_counts: dict[str, int] = {}
        for i in range(needed):
            src_path = originals[i % len(originals)]
            img = cv2.imread(str(src_path))
            if img is None:
                continue

            aug = augment_image(img, rng)
            v = variant_counts.get(src_path.stem, 0) + 1
            variant_counts[src_path.stem] = v
            out_path = class_dir / f"aug__{src_path.stem}__v{v}.jpg"
            cv2.imwrite(str(out_path), aug)

        total = len([f for f in class_dir.iterdir() if f.is_file() and f.suffix.lower() in IMAGE_EXTS])
        print(f"[{class_dir.name}] total after augmentation={total}")


if __name__ == "__main__":
    main()
