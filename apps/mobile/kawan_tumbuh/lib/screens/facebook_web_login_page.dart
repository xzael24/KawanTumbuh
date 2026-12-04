import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

/// App ID Facebook (publik, bukan rahasia). Override: --dart-define=FACEBOOK_APP_ID=...
const _facebookAppId = String.fromEnvironment(
  'FACEBOOK_APP_ID',
  defaultValue: '1514687677244915',
);

const _redirectUri = 'http://localhost:8080/auth/facebook/callback';

/// Login Facebook tanpa SDK native.
///
/// Dialog OAuth dibuka di WebView pakai `response_type=code`, lalu Facebook
/// redirect ke [_redirectUri] dengan `code` di query string. Tidak butuh
/// platform Android terdaftar di Meta (app belum ada di Play Store).
class FacebookWebLoginPage extends StatefulWidget {
  const FacebookWebLoginPage({super.key});

  @override
  State<FacebookWebLoginPage> createState() => _FacebookWebLoginPageState();
}

class _FacebookWebLoginPageState extends State<FacebookWebLoginPage> {
  late final WebViewController _controller;
  bool _loading = true;
  String? _error;
  bool _done = false;

  @override
  void initState() {
    super.initState();
    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setNavigationDelegate(
        NavigationDelegate(
          onPageStarted: (url) => debugPrint('FBNAV start: $url'),
          onPageFinished: (_) async {
            if (!mounted) return;
            setState(() => _loading = false);
            // Cek URL current setelah halaman selesai dimuat
            await _checkCurrentUrl();
          },
          onUrlChange: (change) {
            // Capture URL setiap kali berubah (khususnya setelah redirect)
            _handleUrl(change.url);
          },
        ),
      )
      ..loadRequest(_authUri);
  }

  Uri get _authUri => Uri.https('www.facebook.com', '/v23.0/dialog/oauth', {
        'client_id': _facebookAppId,
        'redirect_uri': _redirectUri,
        'response_type': 'code',
        'scope': 'email',
        'display': 'touch',
      });

  /// Ambil code/error dari query string (atau fragment) lalu pop ke parent
  void _handleUrl(String? url) {
    if (url == null || _done) return;
    debugPrint('FBNAV url: $url');
    final params = _parseQuery(url);
    final code = params['code'];
    if (code != null && code.isNotEmpty) {
      _done = true;
      Navigator.of(context).pop(code);
      return;
    }
    final error = params['error'];
    if (error != null && error.isNotEmpty) {
      _done = true;
      setState(() {
        _loading = false;
        _error = params['error_description'] ?? error;
      });
    } else {
      // URL tidak milih token/error tapi bukan redirect kita — cek apakah masih butuh loading
      setState(() => _loading = false);
    }
  }

  /// Parse query string (atau fragment) dari URL ke `Map<String, String>`
  Map<String, String> _parseQuery(String url) {
    final result = <String, String>{};
    final uri = Uri.tryParse(url);
    if (uri == null) return result;

    // Coba query string dulu (redirect_uri membawa code di query)
    if (uri.query.isNotEmpty) {
      for (final pair in uri.query.split('&')) {
        final i = pair.indexOf('=');
        if (i > 0) {
          result[Uri.decodeComponent(pair.substring(0, i))] =
              Uri.decodeComponent(pair.substring(i + 1));
        }
      }
    }

    // Fallback: coba fragment (kasus edge)
    if (result.isEmpty && uri.fragment.isNotEmpty) {
      for (final pair in uri.fragment.split('&')) {
        final i = pair.indexOf('=');
        if (i > 0) {
          result[Uri.decodeComponent(pair.substring(0, i))] =
              Uri.decodeComponent(pair.substring(i + 1));
        }
      }
    }
    return result;
  }

  /// Cek current URL via JavaScript setelah page selesai load
  Future<void> _checkCurrentUrl() async {
    if (!mounted || _done) return;
    try {
      final raw = await _controller.runJavaScriptReturningResult(
        'window.location.href',
      );
      _handleUrl(raw.toString().replaceAll('"', ''));
    } catch (_) {
      // JS bisa gagal kalau halaman error / tiada console
      setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Login Facebook')),
      body: _error != null
          ? Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(_error!, textAlign: TextAlign.center),
                    const SizedBox(height: 16),
                    FilledButton(
                      onPressed: () => Navigator.of(context).pop(),
                      child: const Text('Tutup'),
                    ),
                  ],
                ),
              ),
            )
          : Stack(
              children: [
                WebViewWidget(controller: _controller),
                if (_loading) const Center(child: CircularProgressIndicator()),
              ],
            ),
    );
  }
}
