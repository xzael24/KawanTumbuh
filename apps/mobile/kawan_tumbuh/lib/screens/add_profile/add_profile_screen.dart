import 'package:flutter/material.dart';
import 'step_name.dart';
import 'step_gender.dart';
import 'step_date_of_birth.dart';
import 'step_avatar.dart';
import 'step_pin.dart';
import '../../services/auth_service.dart';
import '../../services/auth_store.dart';

// ─────────────────────────────────────────────────────────────────────────────
// Data sementara yang dikumpulkan selama flow
// ─────────────────────────────────────────────────────────────────────────────
class _ProfileData {
  String name = '';
  String gender = ''; // 'laki-laki' | 'perempuan'
  DateTime? dateOfBirth;
  String? photoPath;
  String? parentPin;
}

// ─────────────────────────────────────────────────────────────────────────────
// Entry point — koordinator 5 langkah:
// nama → gender → tanggal lahir → avatar → PIN orang tua
// ─────────────────────────────────────────────────────────────────────────────
class AddProfileScreen extends StatefulWidget {
  const AddProfileScreen({super.key});

  @override
  State<AddProfileScreen> createState() => _AddProfileScreenState();
}

class _AddProfileScreenState extends State<AddProfileScreen> {
  final _data = _ProfileData();
  int _step = 0; // 0-based (0..4)

  void _nextStep() {
    if (_step < 4) setState(() => _step++);
  }

  void _prevStep() {
    if (_step > 0) {
      setState(() => _step--);
    } else {
      Navigator.of(context).pushReplacementNamed('/login');
    }
  }

  Future<void> _finish() async {
    String? errorMsg;
    try {
      final genderApi = _data.gender == 'laki-laki' ? 'male' : 'female';
      await authStore.createChild(
        name: _data.name,
        gender: genderApi,
        dateOfBirth: _data.dateOfBirth ?? DateTime.now(),
        photoPath: _data.photoPath,
        parentPin: _data.parentPin,
      );
    } catch (e) {
      errorMsg = e.toString();
    }

    if (!mounted) return;

    if (errorMsg != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Gagal simpan data anak: $errorMsg'),
          backgroundColor: Colors.red,
          duration: const Duration(seconds: 5),
        ),
      );
      return;
    }

    Navigator.of(context).pushReplacementNamed('/loading-profile');
  }

  Widget _buildCurrentStep() {
    switch (_step) {
      case 0:
        return StepName(
          initialValue: _data.name,
          step: 0,
          totalSteps: 5,
          onBack: _prevStep,
          onNext: (name) { _data.name = name; _nextStep(); },
        );
      case 1:
        return StepGender(
          initialValue: _data.gender,
          step: 1,
          totalSteps: 5,
          onBack: _prevStep,
          onNext: (gender) { _data.gender = gender; _nextStep(); },
        );
      case 2:
        return StepDateOfBirth(
          initialValue: _data.dateOfBirth,
          step: 2,
          totalSteps: 5,
          onBack: _prevStep,
          onNext: (dob) { _data.dateOfBirth = dob; _nextStep(); },
        );
      case 3:
        return StepAvatar(
          step: 3,
          totalSteps: 5,
          onBack: _prevStep,
          onFinish: (path) { _data.photoPath = path; _nextStep(); },
        );
      case 4:
        return StepPin(
          step: 4,
          totalSteps: 5,
          onBack: _prevStep,
          onFinish: (pin) async { _data.parentPin = pin; await _finish(); },
        );
      default:
        return const SizedBox.shrink();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        child: AnimatedSwitcher(
          duration: const Duration(milliseconds: 150),
          transitionBuilder: (child, animation) =>
              FadeTransition(opacity: animation, child: child),
          child: KeyedSubtree(
            key: ValueKey(_step),
            child: _buildCurrentStep(),
          ),
        ),
      ),
    );
  }
}
