@echo off
echo ============================================
echo   KawanTumbuh - Jalankan Semua Service
echo ============================================

echo.
echo [1] Cek PostgreSQL...
sc query postgresql-x64-17 | find "RUNNING" >nul
if errorlevel 1 (
    echo PostgreSQL belum jalan, menjalankan...
    net start postgresql-x64-17
) else (
    echo PostgreSQL sudah jalan OK
)

echo.
echo [2] Menjalankan API NestJS (port 3000)...
start "API NestJS" cmd /k "cd /d "D:\semester 5\mobile programing\KawanTumbuh\apps\api" && npm run start:dev"

echo.
echo [3] Menjalankan AI Dysgraphia (port 8002)...
start "AI Dysgraphia" cmd /k "cd /d "D:\semester 5\mobile programing\KawanTumbuh\services\ai\dysgraphia" && "D:\semester 5\mobile programing\KawanTumbuh\.venv\Scripts\python.exe" -m uvicorn main:app --host 0.0.0.0 --port 8002"

echo.
echo [4] Menjalankan AI Chatbot (port 8007)...
start "AI Chatbot" cmd /k "cd /d "D:\semester 5\mobile programing\KawanTumbuh\services\ai\chatbot" && "D:\semester 5\mobile programing\KawanTumbuh\.venv\Scripts\python.exe" -m uvicorn app:app --host 0.0.0.0 --port 8007"

echo.
echo [5] Menunggu semua service siap (15 detik)...
timeout /t 15 /nobreak

echo.
echo ============================================
echo   Pastikan HP kamu sudah:
echo   1. Tersambung via kabel USB
echo   2. USB Debugging aktif
echo   3. Izinkan USB Debugging di popup HP
echo ============================================
echo.
echo Cek device yang terdeteksi:
adb devices
echo.
pause

echo.
echo [6] Memasang adb reverse...
adb reverse tcp:3000 tcp:3000
adb reverse tcp:8002 tcp:8002
adb reverse tcp:8007 tcp:8007
echo adb reverse terpasang!

echo.
echo ============================================
echo   Pilih cara jalankan Flutter:
echo   [1] flutter run  (dengan debug, hot reload)
echo   [2] Build APK + install (stabil, tanpa debug)
echo ============================================
set /p PILIHAN="Masukkan pilihan (1 atau 2): "

if "%PILIHAN%"=="2" (
    echo.
    echo [7] Build APK debug dengan IP WiFi...
    cd /d "D:\semester 5\mobile programing\KawanTumbuh\apps\mobile\kawan_tumbuh"
    call flutter build apk --debug --dart-define=API_BASE_URL=http://192.168.100.8:3000/api/v1 --dart-define=GOOGLE_SERVER_CLIENT_ID=5368804566-65ictobqej60ffqj77bje7vp37r5ogt5.apps.googleusercontent.com
    echo.
    echo [8] Install APK ke HP...
    adb install build\app\outputs\flutter-apk\app-debug.apk
    echo.
    echo APK sudah terinstall! Buka aplikasi manual dari HP.
) else (
    echo.
    echo [7] Menjalankan Flutter ke HP...
    start "Flutter" cmd /k "cd /d "D:\semester 5\mobile programing\KawanTumbuh\apps\mobile\kawan_tumbuh" && flutter run --no-devtools --dart-define=API_BASE_URL=http://localhost:3000/api/v1 --dart-define=GOOGLE_SERVER_CLIENT_ID=5368804566-65ictobqej60ffqj77bje7vp37r5ogt5.apps.googleusercontent.com"
)

echo.
echo ============================================
echo   Semua service sudah dijalankan!
echo ============================================
pause
