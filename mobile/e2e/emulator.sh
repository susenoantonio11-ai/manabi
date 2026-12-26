#!/usr/bin/env bash
# Memasang aplikasi di emulator lalu menjalankan alurnya. Gambar layar dan catatan kesalahan disimpan di e2e/hasil.
set -u
mkdir -p e2e/hasil
adb install -r android/app/build/outputs/apk/release/app-release.apk || exit 1
adb logcat -c
MAESTRO_CLI_NO_ANALYTICS=1 maestro test -e EMAIL="uji$(date +%s)@example.com" --debug-output e2e/hasil/maestro e2e/alur.yaml
code=$?
adb exec-out screencap -p > e2e/hasil/99-terakhir.png
mv ./*.png e2e/hasil/ 2>/dev/null
adb logcat -d ReactNativeJS:V AndroidRuntime:E '*:S' > e2e/hasil/logcat.txt
exit $code
