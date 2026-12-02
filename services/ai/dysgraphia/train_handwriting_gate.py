"""
Latih gate "tulisan tangan vs bukan tulisan tangan" untuk layanan disgrafia.

Kenapa ada gate ini:
    Model disgrafia dilatih hanya pada tulisan tangan anak. Input cetak (print)
    tidak punya variabilitas yang diukur model, jadi hasilnya tidak bermakna.
    Gate ini menolak input non-tulisan-tangan SEBELUM klasifikasi disgrafia.

Kenapa rule, bukan classifier:
    Dua fitur sudah memisahkan data dengan 0 false-reject dan recall lebih
    tinggi daripada RandomForest, tanpa file model tambahan:

        height_cov            = std/mean tinggi komponen huruf
        aspect_ratio_char_std = std rasio lebar/tinggi komponen huruf

    Teks cetak memakai glyph yang identik, jadi tinggi dan rasio hurufnya
    hampir seragam -> kedua nilai kecil. Tulisan tangan anak selalu bervariasi.

Cara kerja:
    1. Fitur dihitung lewat pipeline produksi (app.preprocess_image +
       app.extract_features), BUKAN dari dysgraphia_features.csv, karena CSV
       dibuat pipeline notebook yang berbeda (tanpa blur/dilasi, pad 4).
    2. Positif (tulisan tangan): 249 citra dataset, masing-masing dihitung dua
       kali - format asli latar hitam dan versi kertas putih - karena app.py
       memakai jalur preprocessing berbeda untuk keduanya.
    3. Negatif (print): teks satu baris dirender dengan font sistem, lalu
       diaugmentasi (rotasi, blur, JPEG, noise, skala, gradasi cahaya).
       Font dipisah: train dan test memakai font berbeda (held-out).
    4. Ambang dicari HANYA dari data train dengan syarat 0 false-reject, lalu
       diambil ambang dengan recall train tertinggi (seri: margin terlebar).
       Data test tidak pernah dipakai untuk memilih ambang.
    5. Simpan handwriting_gate_metadata.json + assert target terpenuhi.

Jalankan: python train_handwriting_gate.py
"""

import io
import json
import os
import random
import tempfile
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from app import extract_features, preprocess_image

BASE = Path(__file__).parent.resolve()
DATASET = BASE / "DATASET DYSGRAPHIA HANDWRITING"
FONT_DIR = Path(r"C:\Windows\Fonts")
CACHE_DIR = Path(tempfile.gettempdir()) / "gate_print_cache_v2"
SEED = 42

# Opsional: handwriting tambahan (IAM/HF) untuk memperkuat gate positif.
# Hanya dipakai bila direktori ada; tidak mengubah perilaku default.
EXTRA_HANDWRITING_DIRS = [
    Path(os.environ.get("EXTRA_HANDWRITING_DIR", "")),
    Path(r"C:\Users\AcerAG14\AppData\Local\Temp\opencode\hf_dysgraphia\trainset"),
    Path(r"C:\Users\AcerAG14\AppData\Local\Temp\opencode\hf_dysgraphia\validationset"),
    Path(r"C:\Users\AcerAG14\AppData\Local\Temp\opencode\hf_dysgraphia\testdata\dysgraphic"),
]
EXTRA_HANDWRITING_LIMIT = 250  # sample untuk menjaga runtime wajar

GATE_FEATURES = ["height_cov", "aspect_ratio_char_std"]

# Font train dan test sengaja dipisah: metrik test diukur pada font yang tidak
# pernah dilihat proses pemilihan ambang.
TRAIN_FONTS = [
    "arial.ttf", "arialbd.ttf", "ariali.ttf",
    "times.ttf", "timesi.ttf",
    "calibri.ttf", "calibrib.ttf", "calibrii.ttf",
    "consola.ttf", "consolab.ttf",
    "georgia.ttf", "georgiai.ttf",
    "verdana.ttf", "verdanai.ttf",
]
TEST_FONTS = [
    "cour.ttf", "courbd.ttf",
    "tahoma.ttf", "tahomabd.ttf",
    "segoeui.ttf", "segoeuib.ttf",
    "trebuc.ttf", "trebucbd.ttf",
]

TEXTS = [
    "Budi suka makan apel dan minum susu setiap pagi",
    "Ibu membeli sayur di pasar dekat rumah kami",
    "Anak anak bermain bola di lapangan sekolah",
    "Hari ini cuaca cerah sekali ya teman teman",
    "Kami belajar menulis huruf dan angka baru",
    "Ayah membaca koran sambil minum kopi hangat",
    "Sekolah kami mengadakan lomba menggambar minggu ini",
    "Tolong bawa buku tulis dan pensil besok pagi",
    "Kucing kecil itu tidur di bawah meja kayu",
    "Paman pergi ke kota naik bus berwarna biru",
]

SAMPLES_PER_FONT_TRAIN = 30
SAMPLES_PER_FONT_TEST = 20


def render_print(font_name, size, white_bg, text):
    """Render satu baris teks. white_bg=True -> kertas putih, tinta hitam."""
    font = ImageFont.truetype(str(FONT_DIR / font_name), size)
    probe = Image.new("L", (10, 10), 255 if white_bg else 0)
    box = ImageDraw.Draw(probe).textbbox((0, 0), text, font=font)
    pad = 40
    w = box[2] - box[0] + 2 * pad
    h = box[3] - box[1] + 2 * pad
    img = Image.new("L", (w, h), 255 if white_bg else 0)
    ImageDraw.Draw(img).text(
        (pad - box[0], pad - box[1]), text, font=font, fill=0 if white_bg else 255
    )
    return np.array(img)


def augment(arr, white_bg, rng):
    """Tiru variasi foto ponsel: skala, rotasi, blur, gradasi cahaya, JPEG, noise."""
    h, w = arr.shape
    scale = rng.uniform(0.6, 1.0)
    if scale < 1.0:
        arr = cv2.resize(arr, (max(8, int(w * scale)), max(8, int(h * scale))),
                         interpolation=cv2.INTER_AREA)
        h, w = arr.shape

    angle = rng.uniform(-3.0, 3.0)
    m = cv2.getRotationMatrix2D((w / 2.0, h / 2.0), angle, 1.0)
    arr = cv2.warpAffine(arr, m, (w, h), flags=cv2.INTER_LINEAR,
                         borderValue=255 if white_bg else 0)

    if white_bg:
        # Gradasi cahaya ringan: foto kertas jarang benar-benar rata.
        grad = np.linspace(rng.uniform(0.82, 0.9), 1.0, w, dtype=np.float32)[None, :]
        arr = np.clip(arr.astype(np.float32) * grad, 0, 255).astype(np.uint8)

    k = rng.choice([0, 0, 3, 5])
    if k:
        arr = cv2.GaussianBlur(arr, (k, k), 0)

    noise_rng = np.random.default_rng(rng.randint(0, 10 ** 6))
    arr = np.clip(arr.astype(np.float32)
                  + noise_rng.normal(0, rng.uniform(1.0, 5.0), arr.shape),
                  0, 255).astype(np.uint8)

    buf = io.BytesIO()
    Image.fromarray(arr).save(buf, format="JPEG", quality=rng.randint(55, 92))
    buf.seek(0)
    return np.array(Image.open(buf).convert("L"))


def gate_features_via_pipeline(gray, tmp_dir, tag):
    path = tmp_dir / f"{tag}.jpg"
    Image.fromarray(gray).save(path, quality=95)
    _, cropped_gray, cropped_binary, _, _ = preprocess_image(path)
    feats = extract_features(cropped_gray, cropped_binary)
    return [feats[name] for name in GATE_FEATURES]


def build_print_set(fonts, per_font, tmp_dir, rng, tag):
    rows, groups, meta = [], [], []
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    for font in fonts:
        for i in range(per_font):
            size = rng.choice([24, 28, 32, 36, 42, 48, 56, 64])
            white_bg = rng.random() < 0.75
            text = rng.choice(TEXTS)
            cache = CACHE_DIR / f"{tag}_{font}_{i}.png"
            if cache.exists():
                arr = np.array(Image.open(cache).convert("L"))
            else:
                arr = augment(render_print(font, size, white_bg, text), white_bg, rng)
                Image.fromarray(arr).save(cache)
            rows.append(gate_features_via_pipeline(arr, tmp_dir, f"{tag}_{font}_{i}"))
            groups.append(f"{tag}_{font}_{i}")
            meta.append(f"{font}|{size}|{int(white_bg)}|{text}")
    return np.array(rows), groups, meta


def collect_handwriting_paths():
    """Kumpulkan semua citra tulisan tangan (dataset repo + sumber tambahan opsional)."""
    paths = sorted(DATASET.glob("*/*.jpg"))
    extra = []
    seen = {p.resolve() for p in paths}
    for d in EXTRA_HANDWRITING_DIRS:
        if not d or not d.exists() or not d.is_dir():
            continue
        cands = sorted(
            p for p in d.rglob("*")
            if p.suffix.lower() in {".png", ".jpg", ".jpeg"} and p.is_file()
        )
        for p in cands:
            try:
                if p.resolve() in seen:
                    continue
            except OSError:
                continue
            extra.append(p)
    # Batasi jumlah sampel tambahan agar runtime wajar.
    if len(extra) > EXTRA_HANDWRITING_LIMIT:
        step = len(extra) / EXTRA_HANDWRITING_LIMIT
        extra = [extra[int(i * step)] for i in range(EXTRA_HANDWRITING_LIMIT)]
    return paths + extra


def build_handwriting_set(tmp_dir):
    rows, groups = [], []
    paths = collect_handwriting_paths()
    for path in paths:
        gray = cv2.imread(str(path), cv2.IMREAD_GRAYSCALE)
        if gray is None:
            continue
        variants = [("black", gray)]
        if gray.mean() <= 120:  # dataset berformat latar hitam
            variants.append(("white", 255 - gray))
        for suffix, arr in variants:
            rows.append(gate_features_via_pipeline(arr, tmp_dir, f"hand_{path.stem}_{suffix}"))
            groups.append(path.name)
    return np.array(rows), groups, len(paths)


def reject_ratio(values, thresholds):
    """Rasio ternormalisasi terhadap ambang; < 1 berarti ditolak gerbang."""
    return np.max(np.stack([values[:, i] / t for i, t in enumerate(thresholds)], axis=1),
                  axis=1)


def search_rule(hand, print_train):
    """Cari ambang dengan 0 false-reject dan recall train tertinggi.

    Ambang hanya boleh dilihat dari data train. Margin dipakai sebagai
    tie-breaker: jarak ternormalisasi antara tulisan tangan yang paling mirip
    print dan print yang paling mirip tulisan tangan.
    """
    best = None
    for t1 in np.linspace(0.20, 0.70, 251):
        for t2 in np.linspace(0.20, 4.00, 191):
            thresholds = (float(t1), float(t2))
            h_ratio = reject_ratio(hand, thresholds)
            if (h_ratio < 1).any():
                continue
            p_ratio = reject_ratio(print_train, thresholds)
            recall = float((p_ratio < 1).mean())
            margin = float(h_ratio.min() - p_ratio.max())
            score = (recall, margin)
            if best is None or score > best[0]:
                best = (score, thresholds)
    return best[1], best[0]


def main():
    rng = random.Random(SEED)
    tmp_dir = Path(tempfile.mkdtemp(prefix="gate_"))

    print("[1/4] Hitung fitur tulisan tangan (249 citra x 2 varian preprocessing)")
    hand, hand_groups, n_images = build_handwriting_set(tmp_dir)
    print(f"      {len(hand)} sampel dari {n_images} citra")

    print("[2/4] Render print sintetis (train + font held-out)")
    print_train, _, _ = build_print_set(
        TRAIN_FONTS, SAMPLES_PER_FONT_TRAIN, tmp_dir, rng, "print_train")
    print_test, test_groups, test_meta = build_print_set(
        TEST_FONTS, SAMPLES_PER_FONT_TEST, tmp_dir, rng, "print_test")
    print(f"      train {len(print_train)} print | test {len(print_test)} print")

    print("[3/4] Cari ambang dari data train saja (syarat: 0 false-reject)")
    thresholds, (train_recall, margin) = search_rule(hand, print_train)
    print(f"      ambang: {dict(zip(GATE_FEATURES, [round(t, 4) for t in thresholds]))}")
    print(f"      recall train: {train_recall * 100:.2f}%")

    print("[4/4] Evaluasi sekali pada font held-out")
    h_ratio = reject_ratio(hand, thresholds)
    tr_ratio = reject_ratio(print_train, thresholds)
    te_ratio = reject_ratio(print_test, thresholds)
    false_reject = int((h_ratio < 1).sum())
    train_detect = int((tr_ratio < 1).sum())
    test_detect = int((te_ratio < 1).sum())
    test_recall = test_detect / len(print_test)
    missed_test = [g for g, ratio in zip(test_groups, te_ratio) if ratio >= 1]

    metrics = {
        "method": "rule: height_cov AND aspect_ratio_char_std below threshold",
        "rule": dict(zip(GATE_FEATURES, [round(t, 4) for t in thresholds])),
        "false_reject": false_reject,
        "false_reject_total": int(len(hand)),
        "handwriting_images": n_images,
        "train_print_detect": train_detect,
        "train_print_total": int(len(print_train)),
        "heldout_print_detect": test_detect,
        "heldout_print_total": int(len(print_test)),
        "heldout_print_recall": round(test_recall, 4),
        "heldout_print_missed": missed_test,
        "separation_margin_train": round(float(margin), 4),
        "closest_handwriting_ratio": round(float(h_ratio.min()), 4),
        "farthest_train_print_ratio": round(float(tr_ratio.max()), 4),
        "train_fonts": TRAIN_FONTS,
        "test_fonts": TEST_FONTS,
        "samples_per_font_train": SAMPLES_PER_FONT_TRAIN,
        "samples_per_font_test": SAMPLES_PER_FONT_TEST,
        "random_state": SEED,
        "note": "Gate diuji pada print sintetis (font sistem) yang diaugmentasi. "
                "Foto print nyata dengan noise ekstrem belum diukur.",
    }
    with open(BASE / "handwriting_gate_metadata.json", "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)

    print("\n=== HASIL GATE ===")
    for name, t in zip(GATE_FEATURES, thresholds):
        print(f"Ambang {name:24s}: < {t:.4f}")
    print(f"False-reject tulisan tangan        : {false_reject}/{len(hand)}")
    print(f"Deteksi print train                : {train_detect}/{len(print_train)}")
    print(f"Deteksi print font held-out        : {test_detect}/{len(print_test)} "
          f"({test_recall * 100:.2f}%)")
    print(f"Margin train (tangan vs print)     : {margin:.4f}")
    if missed_test:
        print(f"Print held-out yang lolos          : {missed_test}")
    print("\nTersimpan: handwriting_gate_metadata.json")

    if false_reject or train_recall < 0.99:
        raise SystemExit("Target tidak terpenuhi: gate menolak tulisan tangan.")
    if test_recall < 0.99:
        raise SystemExit("Target tidak terpenuhi: recall font held-out < 99%.")


if __name__ == "__main__":
    main()
