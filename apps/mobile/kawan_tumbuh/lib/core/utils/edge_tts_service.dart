// Service terpusat untuk Microsoft Edge Neural TTS.
// Pakai suara id-ID-GadisNeural — natural, hangat, cocok untuk anak.
// Flow: synthesize text → dapat MP3 bytes → putar via just_audio.

import 'dart:async';
import 'dart:io';
import 'package:flutter_edge_tts/flutter_edge_tts.dart';
import 'package:just_audio/just_audio.dart';
import 'package:path_provider/path_provider.dart';

class EdgeTtsService {
  EdgeTtsService._();
  static final EdgeTtsService instance = EdgeTtsService._();

  // Suara Indonesia perempuan — paling natural untuk konteks anak
  static const String _voice = 'id-ID-GadisNeural';

  late final FlutterEdgeTts _tts = FlutterEdgeTts(
    voice: _voice,
    outputFormat: EdgeTtsOutputFormat.audio24Khz96KbitrateMonoMp3,
  );

  final AudioPlayer _player = AudioPlayer();

  bool get isPlaying => _player.playing;

  // Stream status playing agar UI bisa listen
  Stream<bool> get playingStream =>
      _player.playingStream;

  /// Ucapkan [text]. Jika sedang main, hentikan dulu baru mulai.
  Future<void> speak(String text) async {
    try {
      await _player.stop();

      final result = await _tts.synthesize(
        text,
        prosody: const EdgeTtsProsody(
          rate: '-10%',
          pitch: '+5Hz',
          volume: '100',
        ),
      );

      // Tulis ke file temp lalu feed ke just_audio — hindari experimental API
      final dir = await getTemporaryDirectory();
      final file = File('${dir.path}/edge_tts_tmp.mp3');
      await file.writeAsBytes(result.audioBytes);

      await _player.setFilePath(file.path);
      await _player.play();
    } catch (_) {
      // Network / API error — diam saja, tidak crash app
    }
  }

  Future<void> stop() async {
    await _player.stop();
  }

  Future<void> dispose() async {
    await _player.dispose();
    await _tts.close();
  }
}
