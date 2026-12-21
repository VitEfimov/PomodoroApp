# Cadence

Standalone Expo / React Native app (Android package `com.vitvalef.cadence`) combining:

1. **Pomodoro Focus Engine** (`src/screens/PomodoroScreen.js`, `src/features/pomodoroSlice.js`, `src/utils/pomodoroManager.js`)
   - Focus, Short Break, and automatic **Long Break** after every *N* sessions
   - Quick presets (*Classic 25/5*, *Deep 50/10*, *Sprint 15/3*, *Flow 90/20*), `+5 min`, Skip, Reset
   - Auto-start breaks / focus, Keep Screen Awake, migrated custom alert sounds, Daily Focus Goal, Streak & 7-Day Focus Analytics
2. **Customizable Color-Coded Daily Routine Manager (List View)** (`src/screens/RoutineScreen.js`, `src/features/routineSlice.js`, `src/utils/routineHelpers.js`)
   - Colored daily time blocks (e.g., `09:00–10:30 Morning Brief`, `10:30–10:45 Break`, `10:45–12:00 Work with Tasks`, etc.)
   - Live **Now Active** progress bar, remaining time, **overlap detection**, weekday filters, segmented day timeline bar, templates (*Standard Workday*, *Deep Work Maker*, *Study & Exam Flow*), routine start notifications, and 1-tap **Run in Timer**
3. **Task Board -> Task Screen with Task-Length Execution Timer** (`src/screens/TaskBoardScreen.js`, `src/screens/TaskDetailScreen.js`, `src/features/taskSlice.js`)
   - Color-coded boards, quick inline add with duration chips (`15m–120m` or custom minutes), priorities, subtasks, linked routine blocks, Undo toast
   - Every task's length doubles as its execution timer (1-tap `▶` on the board or **Start Execution Timer** inside the Task Screen), logging `actualFocusMinutes` and `pomodorosCompleted`
4. **Native Android Home Screen Widget** (`modules/expo-pomodoro-widget/`, `src/utils/widgetSync.js`, `src/components/WidgetPreviewCard.js`)
   - 4×2 resizable widget displaying live Pomodoro countdown (`Chronometer`), Play/Pause & Reset buttons, colored Current/Next Daily Routine block, Next Task with duration, and Daily Goal progress, plus in-app preview & 1-tap Pin Widget

## Getting Started

```bash
cd "D:\Papa\Before Revature\Desc\PomodoroApp"
npm install
npm test
npm run android   # or: npm start / npm run web
```

## Building Android APKs with GitHub Actions

The workflow at `.github/workflows/build-android-apk.yml` automatically builds installable **Cadence** APK files:

- **Automatic builds**: runs on every push to `main` and uploads `Cadence-v<version>-release.apk` as a workflow artifact.
- **Manual builds**: open **Actions → Build Cadence Android APK → Run workflow** to choose `release` or `debug` and target CPU architectures.
- **GitHub Releases**: push a version tag (e.g., `git tag v1.0.0 && git push origin v1.0.0`) to automatically create a GitHub Release with the APK attached.
- **Optional custom signing**: add repository secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` to sign release APKs with your own keystore (otherwise the default installable signing config is used).
