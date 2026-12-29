"""Uji manual satu rekaman.

    python coba_rekaman.py rekaman.wav "ibu beli buku baru adik suka buku itu"

Mencetak teks Whisper, semua angka, dan lama prosesnya. Tidak menyimpan apa pun.
"""
import json
import sys
import time

import asr
import config
import scoring


def main(argv) -> int:
    if len(argv) != 3:
        print(__doc__)
        return 2
    wav, target = argv[1], argv[2]

    t0 = time.perf_counter()
    asr.engine.load()
    t_load = time.perf_counter() - t0
    if not asr.engine.ready:
        print(f"Model gagal dimuat ({asr.engine.load_error})")
        return 1

    t1 = time.perf_counter()
    try:
        hasil = asr.analyze_file(wav, target)
    except (asr.AsrError, scoring.ScoringError) as e:
        print(f"ERROR {e.code}: {e.message}")
        return 1
    t_proc = time.perf_counter() - t1

    print(f"engineVersion : {config.ENGINE_VERSION}")
    print(f"teks Whisper  : {hasil['teksAsr']}")
    for k, v in hasil.items():
        if k != "teksAsr":
            print(f"{k:16}: {json.dumps(v)}")
    print(f"muat model    : {t_load:.1f} detik")
    print(f"lama proses   : {t_proc:.1f} detik")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
