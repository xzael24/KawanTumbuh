import 'dysgraphia_service.dart';

/// Menyimpan hasil assessment sementara selama sesi berlangsung.
/// Direset saat user kembali ke home.
class AssessmentStore {
  AssessmentStore._();
  static final AssessmentStore instance = AssessmentStore._();

  DysgraphiaResult? dysgraphiaResult;

  void reset() {
    dysgraphiaResult = null;
  }
}
