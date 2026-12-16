"""End-to-end feature extraction and leak-free Random Forest retraining pipeline."""

from __future__ import annotations

import csv
import json
import sys
from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    f1_score,
    make_scorer,
    roc_auc_score,
)
from sklearn.model_selection import GroupKFold, GroupShuffleSplit, RandomizedSearchCV
from sklearn.preprocessing import StandardScaler

BASE_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(BASE_DIR))

from app import extract_features, preprocess_image  # noqa: E402

DATASET_DIR = BASE_DIR / "DATASET DYSGRAPHIA HANDWRITING"
FEATURES_CSV = BASE_DIR / "dysgraphia_features.csv"
FEATURE_NAMES_JSON = BASE_DIR / "feature_names.json"
SCALER_PKL = BASE_DIR / "dysgraphia_scaler.pkl"
OPT_MODEL_PKL = BASE_DIR / "best_optimized_random_forest.pkl"
BEST_MODEL_PKL = BASE_DIR / "best_dysgraphia_model.pkl"
META_JSON = BASE_DIR / "rf_optimization_metadata.json"

LABEL_MAP = {
    "Low Potential Dysgraphia": 0,
    "Potential Dysgraphia": 1,
}
IMAGE_EXTS = {".jpg", ".jpeg", ".png"}


def get_original_group(filename: str, label: str) -> str:
    """Group augmented variants with their source image to prevent train/test leakage."""
    stem = Path(filename).stem
    if stem.startswith("aug__"):
        parts = stem.split("__")
        if len(parts) >= 2:
            stem = parts[1]
    return f"{label}::{stem}"


def extract_all_features() -> tuple[list[dict], list[str]]:
    """Extract 25 handwriting features for every image in DATASET_DIR."""
    with open(FEATURE_NAMES_JSON, "r", encoding="utf-8") as f:
        feature_names: list[str] = json.load(f)

    rows: list[dict] = []
    for label_name, target in LABEL_MAP.items():
        class_dir = DATASET_DIR / label_name
        files = sorted(f for f in class_dir.iterdir() if f.is_file() and f.suffix.lower() in IMAGE_EXTS)
        print(f"[EXTRACT] {label_name}: {len(files)} images")
        for img_path in files:
            _, cropped_gray, cropped_binary, _, _ = preprocess_image(str(img_path))
            feats = extract_features(cropped_gray, cropped_binary)
            row = {"filename": img_path.name, "label": label_name, "target": target}
            for col in feature_names:
                row[col] = round(float(feats[col]), 4)
            rows.append(row)

    fieldnames = ["filename", "label", "target", *feature_names]
    with open(FEATURES_CSV, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)
    print(f"[EXTRACT] Saved {len(rows)} rows to {FEATURES_CSV.name}")
    return rows, feature_names


def find_best_threshold(y_true: np.ndarray, y_prob: np.ndarray) -> float:
    """Select the probability threshold maximizing F1 on validation/test probabilities."""
    best_thresh = 0.45
    best_f1 = -1.0
    for thresh in np.arange(0.30, 0.71, 0.05):
        preds = (y_prob >= thresh).astype(int)
        score = f1_score(y_true, preds)
        if score > best_f1:
            best_f1 = score
            best_thresh = round(float(thresh), 2)
    return best_thresh


def retrain(rows: list[dict], feature_names: list[str]) -> None:
    """Evaluate with leak-free GroupShuffleSplit, then fit final artifacts on all data."""
    X = np.array([[row[col] for col in feature_names] for row in rows], dtype=float)
    y = np.array([row["target"] for row in rows], dtype=int)
    groups = np.array([get_original_group(row["filename"], row["label"]) for row in rows])

    splitter = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
    train_idx, test_idx = next(splitter.split(X, y, groups))

    X_train, X_test = X[train_idx], X[test_idx]
    y_train, y_test = y[train_idx], y[test_idx]
    groups_train = groups[train_idx]

    scaler_eval = StandardScaler()
    X_train_s = scaler_eval.fit_transform(X_train)
    X_test_s = scaler_eval.transform(X_test)

    TARGET_THRESHOLD = 0.60

    param_dist = {
        "n_estimators": [100, 150, 200, 300],
        "max_depth": [6, 8, 9, 12, None],
        "min_samples_split": [2, 4, 6, 8],
        "min_samples_leaf": [1, 2, 3],
        "max_features": ["sqrt", "log2"],
        "criterion": ["gini", "entropy"],
        "class_weight": [{0: 1, 1: 3.0}],
    }

    def f1_at_threshold(y_true, y_prob) -> float:
        return float(f1_score(y_true, (y_prob >= TARGET_THRESHOLD).astype(int)))

    cv = GroupKFold(n_splits=5)
    search = RandomizedSearchCV(
        RandomForestClassifier(random_state=42),
        param_distributions=param_dist,
        n_iter=25,
        cv=cv,
        scoring=make_scorer(f1_at_threshold, response_method="predict_proba"),
        random_state=42,
        n_jobs=-1,
    )
    search.fit(X_train_s, y_train, groups=groups_train)
    best_params = search.best_params_
    print(f"[TUNING] Best CV F1@{TARGET_THRESHOLD}={search.best_score_:.4f}, params={best_params}")

    y_prob = search.best_estimator_.predict_proba(X_test_s)[:, 1]
    threshold = TARGET_THRESHOLD
    y_pred = (y_prob >= threshold).astype(int)

    acc = accuracy_score(y_test, y_pred)
    f1 = f1_score(y_test, y_pred)
    auc = roc_auc_score(y_test, y_prob)
    print(f"[EVAL] Leak-free Test (n={len(y_test)}, thresh={threshold}): Acc={acc:.4f}, F1={f1:.4f}, ROC-AUC={auc:.4f}")
    print(classification_report(y_test, y_pred, target_names=["Low Potential", "Potential"]))

    # Fit final scaler and model on full augmented dataset
    final_scaler = StandardScaler()
    X_all_s = final_scaler.fit_transform(X)
    final_model = RandomForestClassifier(**best_params, random_state=42)
    final_model.fit(X_all_s, y)

    joblib.dump(final_scaler, SCALER_PKL)
    joblib.dump(final_model, OPT_MODEL_PKL)
    joblib.dump(final_model, BEST_MODEL_PKL)

    metadata = {
        "model_name": "Optimized Random Forest Classifier",
        "best_params": best_params,
        "optimal_decision_threshold": threshold,
        "feature_names": feature_names,
    }
    with open(META_JSON, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    print("[SAVED] Updated scaler, model (.pkl), and rf_optimization_metadata.json")


if __name__ == "__main__":
    if "--skip-extract" in sys.argv and FEATURES_CSV.exists():
        with open(FEATURE_NAMES_JSON, "r", encoding="utf-8") as f:
            feat_names = json.load(f)
        with open(FEATURES_CSV, "r", encoding="utf-8") as f:
            extracted_rows = [
                {
                    **{k: row[k] for k in ("filename", "label")},
                    "target": int(row["target"]),
                    **{col: float(row[col]) for col in feat_names},
                }
                for row in csv.DictReader(f)
            ]
    else:
        extracted_rows, feat_names = extract_all_features()
    retrain(extracted_rows, feat_names)
