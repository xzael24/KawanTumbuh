import 'package:flutter_test/flutter_test.dart';
import 'package:kawan_tumbuh/models/auth_session.dart';

void main() {
  test('AuthSession.fromJson membaca user dan token', () {
    final s = AuthSession.fromJson({
      'user': {'id': 'u1', 'username': 'budi', 'email': 'budi@example.com'},
      'accessToken': 'acc',
      'refreshToken': 'ref',
      'expiresIn': 604800,
    });
    expect(s.user.id, 'u1');
    expect(s.user.username, 'budi');
    expect(s.user.email, 'budi@example.com');
    expect(s.accessToken, 'acc');
    expect(s.refreshToken, 'ref');
    expect(s.expiresIn, 604800);
  });
}