import 'package:flutter/material.dart';
import 'package:kawan_tumbuh/models/auth_session.dart';
import 'package:kawan_tumbuh/services/auth_service.dart';
import 'token_storage.dart';

class AuthStore extends ChangeNotifier {
  final AuthService _service;
  final TokenStorage _storage;
  AuthStore({AuthService? service, TokenStorage? storage})
      : _service = service ?? AuthService(),
        _storage = storage ?? TokenStorage();

  AuthSession? _session;
  bool _isLoading = false;

  // ── Profil anak aktif ──────────────────────────────────────────────
  String? _activeChildId;
  String? get activeChildId => _activeChildId;

  /// Ganti profil anak aktif dan simpan ke storage.
  Future<void> setActiveChild(String childId) async {
    _activeChildId = childId;
    await _storage.writeActiveChild(childId);
    notifyListeners();
  }

  /// Muat activeChildId dari storage (dipanggil saat bootstrap).
  Future<void> _loadActiveChild() async {
    _activeChildId = await _storage.readActiveChild();
  }

  AuthSession? get session => _session;
  bool get isLoading => _isLoading;
  bool get isLoggedIn => _session != null;

  Future<bool> bootstrap() async {
    _isLoading = true;
    notifyListeners();
    try {
      if (!await _service.hasToken()) {
        _session = null;
        return false;
      }
      final user = await _service.me();
      final access = await _service.readAccess();
      final refresh = await _service.readRefresh();
      _session = AuthSession(
        user: user,
        accessToken: access ?? '',
        refreshToken: refresh ?? '',
        expiresIn: 1,
      );
      await _loadActiveChild();
      // Kalau belum ada activeChildId, ambil anak pertama dari API
      if (_activeChildId == null) {
        final children = await _service.getChildren();
        if (children.isNotEmpty) {
          final firstId = children.first['id'] as String?;
          if (firstId != null) {
            _activeChildId = firstId;
            await _storage.writeActiveChild(firstId);
          }
        }
      }
      return true;
    } catch (_) {
      _session = null;
      return false;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> login({required String email, required String password}) async {
    _isLoading = true;
    notifyListeners();
    try {
      final session = await _service.login(email: email, password: password);
      _session = session;
      notifyListeners();
    } catch (e) {
      rethrow;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> register({
    required String username,
    required String email,
    required String password,
    required bool termsAccepted,
  }) async {
    _isLoading = true;
    notifyListeners();
    try {
      final session = await _service.register(username: username, email: email, password: password, termsAccepted: termsAccepted);
      _session = session;
      notifyListeners();
    } catch (e) {
      rethrow;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> socialLogin({required String provider, required String idToken}) async {
    _isLoading = true;
    notifyListeners();
    try {
      final session = await _service.socialLogin(provider: provider, idToken: idToken);
      _session = session;
      notifyListeners();
    } catch (e) {
      rethrow;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> facebookLogin({required String code}) async {
    _isLoading = true;
    notifyListeners();
    try {
      final session = await _service.facebookCodeLogin(code: code);
      _session = session;
      notifyListeners();
    } catch (e) {
      rethrow;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> updateChild({
    required String childId,
    String? name,
    String? gender,
    DateTime? dateOfBirth,
    String? photoPath,
    String? parentPin,
  }) async {
    // Konversi path foto ke avatarKey
    String? avatarKey;
    if (photoPath != null) {
      if (photoPath.contains('avatar_boy')) {
        avatarKey = 'avatar_boy';
      } else if (photoPath.contains('avatar_girl')) {
        avatarKey = 'avatar_girl';
      } else {
        avatarKey = (gender ?? 'female') == 'male' ? 'avatar_boy' : 'avatar_girl';
      }
    }
    await _service.updateChild(
      childId: childId,
      name: name,
      gender: gender,
      dateOfBirth: dateOfBirth,
      avatarKey: avatarKey,
    );
  }

  Future<bool> verifyPin({
    required String childId,
    required String pin,
  }) async {
    return await _service.verifyPin(childId: childId, pin: pin);
  }

  Future<void> setPin({
    required String childId,
    required String newPin,
    String? currentPin,
  }) async {
    await _service.setPin(
        childId: childId, newPin: newPin, currentPin: currentPin);
  }

  Future<void> deleteChild({required String childId}) async {
    await _service.deleteChild(childId: childId);
  }

  Future<List<Map<String, dynamic>>> getChildren() async {
    return await _service.getChildren();
  }

  Future<void> createChild({
    required String name,
    required String gender,
    required DateTime dateOfBirth,
    String? photoPath,
    String? parentPin,
  }) async {
    // Konversi path foto ke avatarKey sesuai kontrak API
    String? avatarKey;
    if (photoPath != null) {
      if (photoPath.contains('avatar_boy')) {
        avatarKey = 'avatar_boy';
      } else if (photoPath.contains('avatar_girl')) {
        avatarKey = 'avatar_girl';
      } else {
        avatarKey = gender == 'male' ? 'avatar_boy' : 'avatar_girl';
      }
    }
    await _service.createChild(
      name: name,
      gender: gender,
      dateOfBirth: dateOfBirth,
      avatarKey: avatarKey,
      parentPin: parentPin,
    );
    // Setelah buat anak baru, jadikan anak terakhir sebagai aktif
    final children = await _service.getChildren();
    if (children.isNotEmpty) {
      final lastId = children.last['id'] as String?;
      if (lastId != null) {
        _activeChildId = lastId;
        await _storage.writeActiveChild(lastId);
        notifyListeners();
      }
    }
  }

  Future<String> routeAfterLogin() async {
    final hasChildren = await _service.hasChildren();
    return hasChildren ? '/home' : '/add-profile';
  }

  Future<Map<String, dynamic>> sendOtp({required String email}) async {
    return await _service.sendOtp(email: email);
  }

  Future<void> forgotPassword({required String email}) async {
    await _service.forgotPassword(email: email);
  }

  Future<String> verifyForgotOtp({required String email, required String code}) async {
    await _service.verifyForgotOtp(email: email, code: code);
    // Encode email+code sebagai token sederhana untuk dikirim ke resetPassword
    return '$email::$code';
  }

  Future<void> resetPassword({required String resetToken, required String newPassword}) async {
    await _service.resetPassword(resetToken: resetToken, newPassword: newPassword);
  }

  Future<void> verifyOtp({required String email, required String code}) async {
    _isLoading = true;
    notifyListeners();
    try {
      final session = await _service.verifyOtp(email: email, code: code);
      _session = session;
      notifyListeners();
    } catch (e) {
      rethrow;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    _isLoading = true;
    notifyListeners();
    try {
      await _service.logout();
    } catch (_) {
      // best-effort
    }
    _session = null;
    _activeChildId = null;
    await _storage.clearActiveChild();
    notifyListeners();
  }
}

// Global auth store singleton
final AuthStore authStore = AuthStore();