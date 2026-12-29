#!/usr/bin/env bash
# Memasang aplikasi di emulator lalu menjalankan alurnya. Gambar layar dan catatan kesalahan disimpan di e2e/hasil.
set -u
mkdir -p e2e/hasil
adb install -r android/app/build/outputs/apk/release/app-release.apk || exit 1
# Emulatornya berbahasa Inggris, aplikasinya diuji dalam bahasa Indonesia
adb shell cmd locale set-app-locales id.nexstudio.manabi --locales id-ID
# Dialog "Pixel Launcher isn't responding" dari emulatornya pernah menutupi aplikasi. Tanpa dialog, program yang macet
# langsung dihentikan sistem, jadi aplikasi MANABI yang macet tetap membuat alurnya gagal.
adb shell settings put global hide_error_dialogs 1
adb logcat -c
MAESTRO_CLI_NO_ANALYTICS=1 maestro test -e EMAIL="uji$(date +%s)@example.com" --debug-output e2e/hasil/maestro e2e/alur.yaml
code=$?
# Saat gagal, isi layar dan catatan sistemnya langsung tertulis di log pekerjaan
if [ $code -ne 0 ]; then
  adb shell dumpsys window | grep -E 'mCurrentFocus|mFocusedApp'
  adb shell uiautomator dump /sdcard/layar.xml > /dev/null && adb shell cat /sdcard/layar.xml | grep -oE '(text|resource-id)="[^"]+"' | head -60
  adb logcat -d ReactNativeJS:V AndroidRuntime:E ActivityManager:W ActivityTaskManager:W '*:S' | tail -60
fi
adb exec-out screencap -p > e2e/hasil/99-terakhir.png
# Maestro menaruh gambarnya di folder tersembunyi, yang tidak ikut terunggah
find . -name '[0-9][0-9]-*.png' -not -path './node_modules/*' -not -path './e2e/hasil/[0-9]*' -exec mv {} e2e/hasil/ \;
find e2e/hasil/maestro -name '*.png' -exec cp {} e2e/hasil/ \;
adb logcat -d ReactNativeJS:V AndroidRuntime:E '*:S' > e2e/hasil/logcat.txt
exit $code
