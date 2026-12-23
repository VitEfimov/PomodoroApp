const { describe, test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');

function createToolkitMock() {
  return {
    createSlice: ({ name, initialState, reducers }) => {
      const actions = {};
      for (const key of Object.keys(reducers)) {
        actions[key] = (payload) => ({ type: `${name}/${key}`, payload });
      }
      const reducer = (state = initialState, action) => {
        if (!action || !action.type) return state;
        const prefix = `${name}/`;
        if (!action.type.startsWith(prefix)) return state;
        const key = action.type.slice(prefix.length);
        const fn = reducers[key];
        if (!fn) return state;
        const draft = JSON.parse(JSON.stringify(state));
        const res = fn(draft, action);
        return res !== undefined ? res : draft;
      };
      return { name, reducer, actions };
    },
  };
}

function transpileEsmToCjs(source) {
  let out = source;
  const namedExports = [];
  out = out.replace(
    /import\s+([A-Za-z0-9_$]+)\s*,\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"]\s*;?/g,
    (_, defName, named, mod) => {
      const bindings = named.replace(/\s+as\s+/g, ': ').trim();
      return `const _m_${defName} = require('${mod}'); const ${defName} = _m_${defName}?.default || _m_${defName}; const { ${bindings} } = _m_${defName};`;
    }
  );
  out = out.replace(
    /import\s+\*\s+as\s+([A-Za-z0-9_$]+)\s+from\s*['"]([^'"]+)['"]\s*;?/g,
    (_, alias, mod) => `const ${alias} = require('${mod}');`
  );
  out = out.replace(
    /import\s+\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"]\s*;?/g,
    (_, named, mod) => {
      const bindings = named.replace(/\s+as\s+/g, ': ').trim();
      return `const { ${bindings} } = require('${mod}');`;
    }
  );
  out = out.replace(
    /import\s+([A-Za-z0-9_$]+)\s+from\s*['"]([^'"]+)['"]\s*;?/g,
    (_, defName, mod) => `const _m_${defName} = require('${mod}'); const ${defName} = _m_${defName}?.default || _m_${defName};`
  );
  out = out.replace(/export\s+async\s+function\s+([A-Za-z0-9_$]+)/g, (_, fn) => {
    namedExports.push(fn);
    return `async function ${fn}`;
  });
  out = out.replace(/export\s+function\s+([A-Za-z0-9_$]+)/g, (_, fn) => {
    namedExports.push(fn);
    return `function ${fn}`;
  });
  out = out.replace(/export\s+(?:const|let|var)\s+\{([\s\S]*?)\}\s*=/g, (_, list) => {
    list
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((item) => {
        const parts = item.split(':');
        namedExports.push((parts[1] || parts[0]).trim());
      });
    return `const {${list}} =`;
  });
  out = out.replace(/export\s+(?:const|let|var)\s+([A-Za-z0-9_$]+)/g, (_, v) => {
    namedExports.push(v);
    return `const ${v}`;
  });
  out = out.replace(/export\s+default\s+/g, 'module.exports.default = ');
  if (namedExports.length > 0) {
    out += `\n;(${JSON.stringify(namedExports)}).forEach(k => { try { module.exports[k] = eval(k); } catch(e){} });\n`;
  }
  return out;
}

function loadModule(relPath, mocks = {}) {
  const absPath = path.isAbsolute(relPath) ? relPath : path.join(ROOT, relPath);
  const defaultMocks = {
    '@reduxjs/toolkit': createToolkitMock(),
    '@react-native-async-storage/async-storage': {
      getItem: async () => null,
      setItem: async () => {},
      removeItem: async () => {},
      multiGet: async () => [],
    },
    'react-native': {
      Platform: { OS: 'android' },
    },
    ...mocks,
  };
  const src = fs.readFileSync(absPath, 'utf8');
  const cjs = transpileEsmToCjs(src);
  const mod = { exports: {} };
  const dir = path.dirname(absPath);
  const customRequire = (id) => {
    if (defaultMocks[id]) return defaultMocks[id];
    if (id.startsWith('.')) {
      const candidates = [
        path.resolve(dir, id),
        path.resolve(dir, `${id}.js`),
        path.resolve(dir, `${id}.ts`),
        path.resolve(dir, id, 'index.js'),
        path.resolve(dir, id, 'index.ts'),
      ];
      const found = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
      if (found) return loadModule(found, defaultMocks);
    }
    return require(id);
  };
  const ctx = vm.createContext({
    module: mod,
    exports: mod.exports,
    require: customRequire,
    console,
    Date,
    Math,
    JSON,
    RegExp,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Set,
    Map,
    Promise,
    Error,
    setTimeout,
    clearTimeout,
  });
  vm.runInContext(cjs, ctx, { filename: absPath });
  return mod.exports;
}

describe('PomodoroRoutine Standalone App — Migrated Engine, Daily Routine, Task Timer & Widget', () => {
  test('1. Pomodoro Engine: Focus -> Short Break -> Long Break cycle, +5m, auto-start, background expiry, and 7-day analytics', () => {
    const pomoMod = loadModule('src/features/pomodoroSlice.js');
    const reducer = pomoMod.default;

    let state = reducer(undefined, { type: '@@INIT' });
    assert.strictEqual(state.mode, 'focus');
    assert.strictEqual(state.time, 25 * 60);
    assert.strictEqual(state.longBreakEvery, 4);
    assert.strictEqual(state.useTaskLengthAsTimer, true);

    // Configure longBreakEvery = 2 and autoStartBreaks = true
    state = reducer(state, pomoMod.updatePomodoroSettings({ longBreakEvery: 2, autoStartBreaks: true }));
    state = reducer(state, pomoMod.startTimer());
    assert.strictEqual(state.isActive, true);
    assert.ok(state.targetEndTime > Date.now());

    // +5 minutes adds 300s
    const beforePlus = state.time;
    state = reducer(state, pomoMod.addExtraMinutes(5));
    assert.strictEqual(state.time, beforePlus + 300);

    // Complete session #1 -> enters shortBreak with autoStartBreaks=true
    state = reducer(state, pomoMod.completeCurrentSession());
    assert.strictEqual(state.mode, 'shortBreak');
    assert.strictEqual(state.completedInCycle, 1);
    assert.strictEqual(state.isActive, true);
    assert.strictEqual(state.history.length, 1);

    // Complete short break -> back to focus
    state = reducer(state, pomoMod.completeCurrentSession());
    assert.strictEqual(state.mode, 'focus');

    // Complete session #2 -> hits longBreakEvery=2 -> enters longBreak and resets cycle
    state = reducer(state, pomoMod.completeCurrentSession());
    assert.strictEqual(state.mode, 'longBreak');
    assert.strictEqual(state.completedInCycle, 0);
    assert.strictEqual(state.time, state.longBreakDuration);

    // Background expiry recovery during hydration
    const expired = reducer(
      state,
      pomoMod.hydratePomodoroState({
        mode: 'focus',
        isActive: true,
        targetEndTime: Date.now() - 5000,
        currentDuration: 1500,
        initialTime: 1500,
        shortBreakDuration: 300,
        longBreakDuration: 900,
        longBreakEvery: 4,
        completedInCycle: 0,
        history: [],
      })
    );
    assert.strictEqual(expired.isActive, false);
    assert.strictEqual(expired.mode, 'shortBreak');
    assert.strictEqual(expired.history.length, 1);

    // Analytics stats & streak calculation
    const now = new Date(2026, 11, 20, 14, 0, 0);
    const stats = pomoMod.computeFocusStats(
      [
        { mode: 'focus', dateKey: '2026-12-20', durationMinutes: 45 },
        { mode: 'focus', dateKey: '2026-12-20', durationMinutes: 25 },
        { mode: 'focus', dateKey: '2026-12-19', durationMinutes: 50 },
        { mode: 'focus', dateKey: '2026-12-18', durationMinutes: 30 },
      ],
      now
    );
    assert.strictEqual(stats.todayMinutes, 70);
    assert.strictEqual(stats.todaySessions, 2);
    assert.strictEqual(stats.streakDays, 3);
    assert.strictEqual(stats.last7Days.length, 7);
  });

  test('2. Task Board -> Task Screen: task duration doubles as execution timer & tracks logged focus time', () => {
    const taskMod = loadModule('src/features/taskSlice.js');
    const pomoMod = loadModule('src/features/pomodoroSlice.js');

    let taskState = taskMod.default(undefined, { type: '@@INIT' });
    assert.ok(taskState.boards.length >= 3);
    assert.ok(taskState.tasks.length >= 4);

    // Create custom 45-minute task
    taskState = taskMod.default(
      taskState,
      taskMod.addTask({ id: 't_45', title: 'Write Architecture Spec', durationMinutes: 45, boardId: 'work', priority: 'high' })
    );
    const created = taskState.tasks.find((t) => t.id === 't_45');
    assert.strictEqual(created.durationMinutes, 45);

    // Launch timer using task length directly (45m = 2700s)
    let pomoState = pomoMod.default(undefined, { type: '@@INIT' });
    pomoState = pomoMod.default(
      pomoState,
      pomoMod.startTaskExecutionTimer({
        taskId: created.id,
        taskTitle: created.title,
        durationMinutes: created.durationMinutes,
        autoStart: true,
        useTaskLength: true,
      })
    );
    assert.strictEqual(pomoState.activeTaskId, 't_45');
    assert.strictEqual(pomoState.time, 45 * 60);
    assert.strictEqual(pomoState.currentDuration, 45 * 60);
    assert.strictEqual(pomoState.isActive, true);

    // Launching with useTaskLength=false uses standard 25m pomodoro interval
    const stdPomo = pomoMod.default(
      pomoState,
      pomoMod.startTaskExecutionTimer({
        taskId: created.id,
        taskTitle: created.title,
        durationMinutes: created.durationMinutes,
        autoStart: false,
        useTaskLength: false,
      })
    );
    assert.strictEqual(stdPomo.time, 25 * 60);
    assert.strictEqual(stdPomo.activeTaskDurationSec, null);

    // Log focus minutes and toggle/restore task
    taskState = taskMod.default(taskState, taskMod.recordTaskFocusTime({ taskId: 't_45', minutes: 45, incrementPomodoro: true }));
    assert.strictEqual(taskState.tasks.find((t) => t.id === 't_45').actualFocusMinutes, 45);
    assert.strictEqual(taskState.tasks.find((t) => t.id === 't_45').pomodorosCompleted, 1);

    taskState = taskMod.default(taskState, taskMod.deleteTask('t_45'));
    assert.strictEqual(taskState.tasks.some((t) => t.id === 't_45'), false);
    taskState = taskMod.default(taskState, taskMod.restoreTask(created));
    assert.strictEqual(taskState.tasks.some((t) => t.id === 't_45'), true);
  });

  test('3. Daily Routine Manager: colored blocks (9am-10:30 Morning Brief, 10:30-10:45 Break, 10:45-12 Work with Tasks), overlaps, active progress & templates', () => {
    const helpers = loadModule('src/utils/routineHelpers.js');
    const routineMod = loadModule('src/features/routineSlice.js');

    let rState = routineMod.default(undefined, { type: '@@INIT' });
    assert.strictEqual(rState.blocks[0].startTime, '09:00');
    assert.strictEqual(rState.blocks[0].endTime, '10:30');
    assert.match(rState.blocks[0].title, /Morning Brief/i);
    assert.strictEqual(rState.blocks[1].startTime, '10:30');
    assert.strictEqual(rState.blocks[1].endTime, '10:45');
    assert.strictEqual(rState.blocks[1].type, 'break');
    assert.strictEqual(rState.blocks[2].startTime, '10:45');
    assert.strictEqual(rState.blocks[2].endTime, '12:00');
    assert.match(rState.blocks[2].title, /Work with Tasks/i);

    // Format display 12h & 24h
    assert.strictEqual(helpers.formatTimeDisplay('09:00', '12h'), '9:00 AM');
    assert.strictEqual(helpers.formatTimeDisplay('15:15', '12h'), '3:15 PM');
    assert.strictEqual(helpers.formatTimeDisplay('15:15', '24h'), '15:15');
    assert.strictEqual(helpers.getBlockDurationMinutes(rState.blocks[0]), 90);
    assert.strictEqual(helpers.formatDurationLabel(90), '1h 30m');

    // No overlaps in default Standard Workday template
    assert.strictEqual(helpers.detectRoutineOverlaps(rState.blocks).length, 0);

    // Adding an overlapping block on Monday is caught immediately
    rState = routineMod.default(
      rState,
      routineMod.addRoutineBlock({
        id: 'rt_overlap',
        title: 'Overlap Meeting',
        startTime: '10:00',
        endTime: '11:00',
        color: '#EF4444',
        days: [1],
      })
    );
    const overlaps = helpers.detectRoutineOverlaps(rState.blocks);
    assert.ok(overlaps.length >= 2, 'Overlap between 10:00-11:00 and Morning Brief / Break / Work with Tasks must be detected');

    // Active & next block detection on a Monday at 09:45 (midway through Morning Brief)
    const mondayMorning = new Date(2026, 11, 21, 9, 45, 0); // Dec 21, 2026 is Monday
    const stdBlocks = helpers.ROUTINE_TEMPLATES.standard.blocks;
    const activeInfo = helpers.getActiveAndNextRoutineBlock(stdBlocks, mondayMorning);
    assert.strictEqual(activeInfo.activeBlock.id, 'rt_morning_brief');
    assert.strictEqual(activeInfo.activeRemainingMinutes, 45);
    assert.ok(Math.abs(activeInfo.activeProgress - 0.5) < 0.02);
    assert.strictEqual(activeInfo.nextBlock.id, 'rt_morning_break');

    // Summary math
    const summary = helpers.computeDayRoutineSummary(stdBlocks, 1);
    assert.strictEqual(summary.focusMinutes, 90 + 75 + 120 + 105);
    assert.strictEqual(summary.breakMinutes, 15 + 60 + 15);
  });

  test('4. Home Screen Widget snapshot, pending action consumption & native Android widget assets', () => {
    let savedJson = null;
    let queued = [{ type: 'TOGGLE_TIMER' }, { type: 'RESET_TIMER' }, { type: 'START_NEXT_TASK', taskId: 'task_2' }];
    const widgetMod = loadModule('src/utils/widgetSync.js', {
      '../../modules/expo-pomodoro-widget': {
        syncWidgetData: (json) => { savedJson = json; return true; },
        getPendingWidgetActions: () => queued,
        clearPendingWidgetActions: () => { queued = []; return true; },
        requestPinWidget: async () => true,
      },
    });
    const pomoMod = loadModule('src/features/pomodoroSlice.js');
    const routineMod = loadModule('src/features/routineSlice.js');
    const taskMod = loadModule('src/features/taskSlice.js');
    const themeMod = loadModule('src/features/themeSlice.js');

    const mockRootState = {
      pomodoroReducer: pomoMod.default(undefined, { type: '@@INIT' }),
      routineReducer: routineMod.default(undefined, { type: '@@INIT' }),
      taskReducer: taskMod.default(undefined, { type: '@@INIT' }),
      themeReducer: themeMod.default(undefined, { type: '@@INIT' }),
    };

    const monday11am = new Date(2026, 11, 21, 11, 0, 0);
    const snap = widgetMod.buildPomodoroWidgetSnapshot(mockRootState, monday11am);
    assert.strictEqual(snap.timer.mode, 'focus');
    assert.strictEqual(snap.routine.status, 'active');
    assert.strictEqual(snap.routine.title, 'Work with Tasks');
    assert.strictEqual(snap.routine.color, '#7C3AED');
    assert.ok(snap.nextTask && snap.nextTask.durationMinutes > 0);

    assert.strictEqual(widgetMod.pushWidgetSnapshot(mockRootState, monday11am), true);
    assert.ok(savedJson && JSON.parse(savedJson).routine.title === 'Work with Tasks');

    const fired = [];
    const processed = widgetMod.consumeWidgetPendingActions({
      onToggleTimer: () => fired.push('toggle'),
      onResetTimer: () => fired.push('reset'),
      onStartTask: (id) => fired.push(`task:${id}`),
    });
    assert.strictEqual(processed, 3);
    assert.deepStrictEqual(fired, ['toggle', 'reset', 'task:task_2']);

    // Verify native Android widget files & manifest wiring
    const providerKt = fs.readFileSync(
      path.join(ROOT, 'modules/expo-pomodoro-widget/android/src/main/java/expo/modules/pomodorowidget/PomodoroWidgetProvider.kt'),
      'utf8'
    );
    const layoutXml = fs.readFileSync(
      path.join(ROOT, 'modules/expo-pomodoro-widget/android/src/main/res/layout/widget_pomodoro_layout.xml'),
      'utf8'
    );
    const manifestXml = fs.readFileSync(
      path.join(ROOT, 'modules/expo-pomodoro-widget/android/src/main/AndroidManifest.xml'),
      'utf8'
    );
    const infoXml = fs.readFileSync(
      path.join(ROOT, 'modules/expo-pomodoro-widget/android/src/main/res/xml/widget_pomodoro_info.xml'),
      'utf8'
    );
    const previewLayoutXml = fs.readFileSync(
      path.join(ROOT, 'modules/expo-pomodoro-widget/android/src/main/res/layout/widget_pomodoro_preview.xml'),
      'utf8'
    );
    const previewDrawableXml = fs.readFileSync(
      path.join(ROOT, 'modules/expo-pomodoro-widget/android/src/main/res/drawable/widget_preview_pomodoro.xml'),
      'utf8'
    );
    const audioKt = fs.readFileSync(
      path.join(ROOT, 'modules/expo-pomodoro-widget/android/src/main/java/expo/modules/pomodorowidget/PomodoroAudioManager.kt'),
      'utf8'
    );
    assert.match(providerKt, /setChronometerCountDown/, 'Widget provider must support live countdown Chronometer');
    assert.match(providerKt, /widget_routine_stripe/, 'Widget provider must color-code the active daily routine stripe');
    assert.match(layoutXml, /widget_play_pause_btn/, 'Widget layout must include Play/Pause control');
    assert.doesNotMatch(layoutXml, /<View[\s>]/, 'Widget layout must not use non-@RemoteView <View> tags');
    assert.doesNotMatch(previewLayoutXml, /<Chronometer[\s>]/, 'Static widget preview layout must not contain Chronometer');
    assert.match(previewDrawableXml, /<vector[\s>]/, 'Widget previewImage must be a vector with explicit intrinsic size');
    assert.match(infoXml, /android:previewLayout="@layout\/widget_pomodoro_preview"/, 'Widget info must point previewLayout to static preview XML');
    assert.match(infoXml, /android:previewImage="@drawable\/widget_preview_pomodoro"/, 'Widget info must include previewImage fallback');
    assert.match(audioKt, /USAGE_ASSISTANCE_NAVIGATION_GUIDANCE/, 'Android audio manager must route alerts over Android Auto navigation guidance channel');
    assert.match(manifestXml, /PomodoroWidgetProvider/, 'Module AndroidManifest must register PomodoroWidgetProvider');

    const autoPluginJs = fs.readFileSync(path.join(ROOT, 'withAndroidAuto.js'), 'utf8');
    assert.match(autoPluginJs, /<uses name="template"\/>/, 'Android Auto descriptor must declare template support');
    assert.doesNotMatch(autoPluginJs, /<uses name="notification"\/>/, 'Android Auto descriptor must NOT declare messaging notification tag that causes "Cannot show messages while driving"');
    assert.match(autoPluginJs, /androidx\.car\.app\.minCarApiLevel/, 'Android Auto plugin must declare minCarApiLevel');
    assert.match(autoPluginJs, /androidx\.car\.app:app:1\.7\.0/, 'Android Auto plugin must use androidx.car.app 1.7.0+ for Android 15+ compatibility');
    assert.match(autoPluginJs, /androidx\.car\.app\.category\.IOT/, 'Android Auto plugin must use category.IOT for non-map PaneTemplate');
    assert.match(autoPluginJs, /-keep class androidx\.car\.app\.\*\*/, 'Android Auto plugin must add ProGuard keep rules');
    assert.match(autoPluginJs, /class CadenceCarSession : Session\(\)/, 'Android Auto plugin must define named CadenceCarSession');
    assert.match(autoPluginJs, /override fun onCreateSession\(sessionInfo: SessionInfo\): Session/, 'Android Auto plugin must override onCreateSession(SessionInfo)');
    assert.match(autoPluginJs, /recordCarError/, 'CadenceCarService must guard and log template errors safely');
    assert.match(autoPluginJs, /CadenceCarService/, 'Android Auto plugin must register CadenceCarService');
    assert.match(autoPluginJs, /handleToggleTimer/, 'Android Auto screen must wire Start/Pause action');
    assert.match(autoPluginJs, /handleResetTimer/, 'Android Auto screen must wire Reset action');

    const notifJs = fs.readFileSync(path.join(ROOT, 'src/utils/notifications.js'), 'utf8');
    assert.match(notifJs, /allowDisplayInCarPlay:\s*true/, 'notifications.js must request iOS CarPlay display/audio permission');
    assert.match(notifJs, /interruptionLevel:\s*'timeSensitive'/, 'notifications.js must set timeSensitive interruptionLevel for Pomodoro alerts on CarPlay');
  });

  test('5. Project Integrity: migrated audio assets, 10-language locale parity, and zero broken relative imports', () => {
    const expectedLocales = ['en', 'ru', 'es', 'zh', 'ja', 'hi', 'fr', 'de', 'it', 'ko'];
    const en = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/locales/en.json'), 'utf8'));
    const enKeys = Object.keys(en).sort();
    for (const code of expectedLocales) {
      const data = JSON.parse(fs.readFileSync(path.join(ROOT, `src/locales/${code}.json`), 'utf8'));
      assert.deepStrictEqual(Object.keys(data).sort(), enKeys, `Locale ${code}.json keys must match en.json 100%`);
      for (const k of enKeys) {
        assert.ok(typeof data[k] === 'string' && data[k].trim().length > 0, `Locale ${code}.json key "${k}" must be non-empty`);
      }
    }

    const themeMod = loadModule('src/features/themeSlice.js');
    let tState = themeMod.default(undefined, { type: '@@INIT' });
    for (const code of expectedLocales) {
      tState = themeMod.default(tState, themeMod.setLanguage(code));
      assert.strictEqual(tState.language, code, `themeSlice.setLanguage must accept "${code}"`);
    }
    tState = themeMod.default(tState, themeMod.setLanguage('zh-CN'));
    assert.strictEqual(tState.language, 'zh');
    tState = themeMod.default(tState, themeMod.setLanguage('xx'));
    assert.strictEqual(tState.language, 'en');

    const audioDir = path.join(ROOT, 'assets/audio');
    const audioFiles = fs.readdirSync(audioDir);
    assert.ok(audioFiles.length >= 13, 'All 13 curated Pomodoro sound assets must be migrated');
    assert.ok(audioFiles.includes('bell.mp3') && audioFiles.includes('chime.wav'));

    // Verify every relative import in App.js and src/**/*.js resolves to an existing file
    const collectJs = (dir) => {
      const out = [];
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...collectJs(full));
        else if (/\.(js|jsx|ts|tsx)$/.test(entry.name)) out.push(full);
      }
      return out;
    };
    const allFiles = [path.join(ROOT, 'App.js'), ...collectJs(path.join(ROOT, 'src'))];
    const broken = [];
    const importRe = /(?:from\s+['"](\.[^'"]+)['"]|require\(\s*['"](\.[^'"]+)['"]\s*\))/g;
    for (const file of allFiles) {
      const src = fs.readFileSync(file, 'utf8');
      let m;
      while ((m = importRe.exec(src)) !== null) {
        const spec = m[1] || m[2];
        const base = path.resolve(path.dirname(file), spec);
        const candidates = [base, `${base}.js`, `${base}.ts`, `${base}.json`, path.join(base, 'index.js'), path.join(base, 'index.ts')];
        if (!candidates.some((c) => fs.existsSync(c) && fs.statSync(c).isFile())) {
          broken.push(`${path.relative(ROOT, file)} -> ${spec}`);
        }
      }
    }
    assert.deepStrictEqual(broken, [], `Broken relative imports:\n${broken.join('\n')}`);
  });
});
