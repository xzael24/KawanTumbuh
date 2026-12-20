// Service audio lokal untuk memutar suara huruf alfabet.
// File MP3 ada di assets/audio/alfabet/{huruf}.mp3 (a.mp3 … z.mp3).
// Drop-in replacement untuk EdgeTtsService — API-nya sama.

import 'dart:async';
import 'package:just_audio/just_audio.dart';

class LocalAudioService {
  LocalAudioService._();
  static final LocalAudioService instance = LocalAudioService._();

  final AudioPlayer _player = AudioPlayer();

  bool get isPlaying => _player.playing;

  Stream<bool> get playingStream => _player.playingStream;

  /// Ucapkan satu huruf [text] (a–z, case-insensitive).
  /// Kalau huruf tidak ada file-nya, diam saja.
  Future<void> speak(String text) async {
    final huruf = text.trim().toLowerCase();
    // Hanya a–z yang punya file lokal
    if (huruf.length != 1 || !RegExp(r'^[a-z]$').hasMatch(huruf)) return;

    try {
      await _player.stop();
      await _player.setAsset('assets/audio/alfabet/$huruf.mp3');
      await _player.play();
    } catch (_) {
      // File tidak ada atau error lain — diam saja
    }
  }

  /// Putar suara feedback: [benar] = true → bener.mp3, false → salah.mp3
  Future<void> playFeedback({required bool benar}) async {
    try {
      await _player.stop();
      await _player.setAsset(
        benar ? 'assets/audio/bener.mp3' : 'assets/audio/salah.mp3',
      );
      await _player.play();
    } catch (_) {}
  }

  Future<void> stop() async {
    await _player.stop();
  }

  Future<void> dispose() async {
    await _player.dispose();
  }
}
