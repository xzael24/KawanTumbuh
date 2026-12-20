import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../core/constants/app_colors.dart';
import '../../core/theme/app_text_styles.dart';
import '../../core/utils/responsive.dart';
import '../../widgets/primary_button.dart';
import '../../widgets/step_header.dart';

/// Step terakhir: orang tua membuat PIN 4 digit untuk mengunci
/// akses pengaturan dan laporan perkembangan anak.
class StepPin extends StatefulWidget {
  const StepPin({
    super.key,
    required this.step,
    required this.totalSteps,
    required this.onBack,
    required this.onFinish,
  });

  final int step;
  final int totalSteps;
  final VoidCallback onBack;
  final void Function(String pin) onFinish;

  @override
  State<StepPin> createState() => _StepPinState();
}

class _StepPinState extends State<StepPin> {
  final List<TextEditingController> _controllers =
      List.generate(4, (_) => TextEditingController());
  final List<FocusNode> _focusNodes = List.generate(4, (_) => FocusNode());

  String get _pin => _controllers.map((c) => c.text).join();
  bool get _complete => _pin.length == 4;

  @override
  void dispose() {
    for (final c in _controllers) c.dispose();
    for (final f in _focusNodes) f.dispose();
    super.dispose();
  }

  void _onDigitChanged(int index, String value) {
    if (value.length == 1 && index < 3) {
      _focusNodes[index + 1].requestFocus();
    }
    setState(() {});
  }

  void _onKeyDown(int index, RawKeyEvent event) {
    if (event is RawKeyDownEvent &&
        event.logicalKey == LogicalKeyboardKey.backspace &&
        _controllers[index].text.isEmpty &&
        index > 0) {
      _focusNodes[index - 1].requestFocus();
      _controllers[index - 1].clear();
      setState(() {});
    }
  }

  @override
  Widget build(BuildContext context) {
    final r = Responsive.of(context);
    return Column(
      children: [
        Expanded(
          child: SingleChildScrollView(
            padding: EdgeInsets.symmetric(
                horizontal: r.w(24), vertical: r.h(20)),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                StepHeader(
                  step: widget.step,
                  totalSteps: widget.totalSteps,
                  onBack: widget.onBack,
                ),
                SizedBox(height: r.h(48)),
                Center(
                  child: Column(
                    children: [
                      Text(
                        'Buat PIN Orang Tua',
                        style: AppTextStyles.inter(
                            r.sp(22), FontWeight.w700, AppColors.textDark),
                        textAlign: TextAlign.center,
                      ),
                      SizedBox(height: r.h(12)),
                      Text(
                        'PIN ini digunakan untuk mengunci akses\npengaturan dan laporan perkembangan anak',
                        style: AppTextStyles.inter(
                            r.sp(13), FontWeight.w400, AppColors.textMuted),
                        textAlign: TextAlign.center,
                      ),
                      SizedBox(height: r.h(40)),
                      // — 4 kotak PIN —
                      Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: List.generate(4, (i) {
                          return Padding(
                            padding:
                                EdgeInsets.symmetric(horizontal: r.w(8)),
                            child: RawKeyboardListener(
                              focusNode: FocusNode(),
                              onKey: (event) => _onKeyDown(i, event),
                              child: SizedBox(
                                width: r.r(56),
                                height: r.r(56),
                                child: TextField(
                                  controller: _controllers[i],
                                  focusNode: _focusNodes[i],
                                  keyboardType: TextInputType.number,
                                  textAlign: TextAlign.center,
                                  maxLength: 1,
                                  obscureText: true,
                                  inputFormatters: [
                                    FilteringTextInputFormatter.digitsOnly,
                                  ],
                                  style: AppTextStyles.inter(
                                      r.sp(20), FontWeight.w700, AppColors.textDark),
                                  decoration: InputDecoration(
                                    counterText: '',
                                    contentPadding: EdgeInsets.zero,
                                    enabledBorder: OutlineInputBorder(
                                      borderRadius: BorderRadius.circular(r.r(12)),
                                      borderSide: BorderSide(
                                        color: _controllers[i].text.isNotEmpty
                                            ? AppColors.pink
                                            : AppColors.border,
                                        width: 1.5,
                                      ),
                                    ),
                                    focusedBorder: OutlineInputBorder(
                                      borderRadius: BorderRadius.circular(r.r(12)),
                                      borderSide: const BorderSide(
                                        color: AppColors.pink,
                                        width: 2,
                                      ),
                                    ),
                                  ),
                                  onChanged: (val) => _onDigitChanged(i, val),
                                ),
                              ),
                            ),
                          );
                        }),
                      ),
                      SizedBox(height: r.h(16)),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.lock_outline,
                              size: r.r(14), color: AppColors.textMuted),
                          SizedBox(width: r.w(4)),
                          Text(
                            'Jangan beritahukan PIN ini pada anak',
                            style: AppTextStyles.inter(
                                r.sp(12), FontWeight.w400, AppColors.textMuted),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        Padding(
          padding: EdgeInsets.fromLTRB(r.w(24), 0, r.w(24), r.h(32)),
          child: PrimaryButton(
            label: 'Simpan PIN',
            enabled: _complete,
            onPressed: () => widget.onFinish(_pin),
          ),
        ),
      ],
    );
  }
}
