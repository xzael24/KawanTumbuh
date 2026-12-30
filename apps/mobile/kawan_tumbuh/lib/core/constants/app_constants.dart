/// Konstanta umum aplikasi KawanTumbuh.
class AppConstants {
  AppConstants._();

  static const String appName = 'KawanTumbuh';

  // — Routes —
  static const String routeSplash          = '/';
  static const String routeOnboarding      = '/onboarding';
  static const String routeLogin           = '/login';
  static const String routeRegister        = '/register';
  static const String routeForgotPass      = '/forgot-password';
  static const String routeAddProfile      = '/add-profile';
  static const String routeLoadingProfile  = '/loading-profile';
  static const String routeHome            = '/home';
  static const String routeAssessmentOverview   = '/assessment-overview';
  static const String routeCountdown             = '/countdown';
  static const String routeAssessmentDyscalculia = '/assessment-dyscalculia';
  static const String routeApresiasi             = '/apresiasi';
  static const String routeAssessmentDyslexia    = '/assessment-dyslexia';
  static const String routeApresiasiDyslexia       = '/apresiasi-dyslexia';
  static const String routeAssessmentDysgraphiaIntro = '/assessment-dysgraphia-intro';
  static const String routeDysgraphiaCamera           = '/dysgraphia-camera';
  static const String routeApresiasiDysgraphia        = '/apresiasi-dysgraphia';
  static const String routeHasilAssessment            = '/hasil-assessment';
  static const String routeArtikel                    = '/artikel';
  static const String routeArtikelDetail              = '/artikel-detail';
  static const String routeTreatment                  = '/treatment';
  static const String routeTreatmentDiskalkulia        = '/treatment-diskalkulia';
  static const String routeTreatmentDisgrafia          = '/treatment-disgrafia';
  static const String routeKuesionerIkhtisar           = '/kuesioner-ikhtisar';
  static const String routeKuesioner                   = '/kuesioner';
  static const String routeHasilKuesioner              = '/hasil-kuesioner';
  static const String routeProfil                      = '/profil';
  static const String routeDetailProfilOrtu            = '/detail-profil-ortu';
  static const String routeNotifikasi                  = '/notifikasi';
  static const String routeLaporan                     = '/laporan';
  static const String routeChatbot                     = '/chatbot';
  static const String routePengaturan                  = '/pengaturan';

  // — Profil Anak —
  static const String routeDaftarProfilAnak  = '/daftar-profil-anak';
  static const String routeDetailProfilAnak  = '/detail-profil-anak';

  // — Treatment: Huruf dan Bunyi (Disleksia Sesi 1) —
  static const String routeTreatmentHurufBunyiMateri  = '/treatment-huruf-bunyi-materi';
  static const String routeTreatmentHurufBunyiSoal    = '/treatment-huruf-bunyi-soal';
  static const String routeTreatmentHurufBunyiSelesai = '/treatment-huruf-bunyi-selesai';

  // — Auth —
  static const String routeOtpVerification = '/otp-verification';
}
