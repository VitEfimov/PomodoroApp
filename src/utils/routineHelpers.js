export const ROUTINE_COLORS = [
  { name: 'Indigo', hex: '#4F46E5' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Violet', hex: '#7C3AED' },
  { name: 'Golden', hex: '#D4AF37' },
  { name: 'Coral', hex: '#EF4444' },
  { name: 'Teal', hex: '#14B8A6' },
  { name: 'Sky Blue', hex: '#0284C7' },
  { name: 'Orange', hex: '#F97316' },
  { name: 'Brown', hex: '#8B5A2B' },
  { name: 'Magenta', hex: '#DB2777' },
  { name: 'Lime', hex: '#65A30D' },
  { name: 'Slate', hex: '#64748B' },
];

export const ROUTINE_BLOCK_TYPES = [
  { id: 'focus', label: 'Focus', defaultColor: '#4F46E5' },
  { id: 'break', label: 'Break', defaultColor: '#10B981' },
  { id: 'tasks', label: 'Tasks', defaultColor: '#7C3AED' },
  { id: 'meeting', label: 'Meeting', defaultColor: '#0284C7' },
  { id: 'habit', label: 'Habit', defaultColor: '#D4AF37' },
];

export const WEEKDAYS = [
  { day: 1, short: 'Mon' },
  { day: 2, short: 'Tue' },
  { day: 3, short: 'Wed' },
  { day: 4, short: 'Thu' },
  { day: 5, short: 'Fri' },
  { day: 6, short: 'Sat' },
  { day: 0, short: 'Sun' },
];

export const ROUTINE_TEMPLATES = {
  standard: {
    id: 'standard',
    name: 'Standard Workday',
    description: 'Balanced morning brief, short breaks, and focused task blocks',
    blocks: [
      {
        id: 'rt_morning_brief',
        title: 'Morning Brief & Planning',
        startTime: '09:00',
        endTime: '10:30',
        color: '#4F46E5',
        type: 'focus',
        days: [1, 2, 3, 4, 5],
        linkedBoardId: 'work',
        notes: 'Review priorities, daily goals, and top 3 tasks',
        notifyAtStart: true,
      },
      {
        id: 'rt_morning_break',
        title: 'Coffee Break',
        startTime: '10:30',
        endTime: '10:45',
        color: '#10B981',
        type: 'break',
        days: [1, 2, 3, 4, 5],
        linkedBoardId: null,
        notes: 'Step away from screen, stretch, hydrate',
        notifyAtStart: true,
      },
      {
        id: 'rt_work_tasks',
        title: 'Work with Tasks',
        startTime: '10:45',
        endTime: '12:00',
        color: '#7C3AED',
        type: 'tasks',
        days: [1, 2, 3, 4, 5],
        linkedBoardId: 'work',
        notes: 'Execute highest-priority tasks using task-length timers',
        notifyAtStart: true,
      },
      {
        id: 'rt_lunch',
        title: 'Lunch & Recharge',
        startTime: '12:00',
        endTime: '13:00',
        color: '#D4AF37',
        type: 'break',
        days: [1, 2, 3, 4, 5],
        linkedBoardId: null,
        notes: 'Mindful lunch break and short walk',
        notifyAtStart: false,
      },
      {
        id: 'rt_deep_work',
        title: 'Deep Work Sprint',
        startTime: '13:00',
        endTime: '15:00',
        color: '#EF4444',
        type: 'focus',
        days: [1, 2, 3, 4, 5],
        linkedBoardId: 'work',
        notes: 'Zero distractions — core project execution',
        notifyAtStart: true,
      },
      {
        id: 'rt_afternoon_break',
        title: 'Afternoon Reset',
        startTime: '15:00',
        endTime: '15:15',
        color: '#14B8A6',
        type: 'break',
        days: [1, 2, 3, 4, 5],
        linkedBoardId: null,
        notes: 'Quick walk, tea, eye rest',
        notifyAtStart: false,
      },
      {
        id: 'rt_wrap_up',
        title: 'Emails, Reviews & Wrap-Up',
        startTime: '15:15',
        endTime: '17:00',
        color: '#0284C7',
        type: 'tasks',
        days: [1, 2, 3, 4, 5],
        linkedBoardId: 'personal',
        notes: 'Clear inbox, review completed tasks, prep tomorrow',
        notifyAtStart: true,
      },
    ],
  },
  deep_work: {
    id: 'deep_work',
    name: 'Deep Work Maker',
    description: 'Extended 2-hour maker blocks with deliberate recovery',
    blocks: [
      {
        id: 'dw_1',
        title: 'Maker Block I (No Meetings)',
        startTime: '08:30',
        endTime: '10:30',
        color: '#4F46E5',
        type: 'focus',
        days: [1, 2, 3, 4, 5],
        linkedBoardId: 'work',
        notes: 'Hardest creative or engineering work first',
        notifyAtStart: true,
      },
      {
        id: 'dw_2',
        title: 'Active Recovery Break',
        startTime: '10:30',
        endTime: '11:00',
        color: '#10B981',
        type: 'break',
        days: [1, 2, 3, 4, 5],
        linkedBoardId: null,
        notes: 'Walk outside without phone',
        notifyAtStart: true,
      },
      {
        id: 'dw_3',
        title: 'Task Execution & Syncs',
        startTime: '11:00',
        endTime: '12:30',
        color: '#7C3AED',
        type: 'tasks',
        days: [1, 2, 3, 4, 5],
        linkedBoardId: 'work',
        notes: 'Collaborate, unblock PRs, finish short tasks',
        notifyAtStart: true,
      },
      {
        id: 'dw_4',
        title: 'Lunch Break',
        startTime: '12:30',
        endTime: '13:30',
        color: '#D4AF37',
        type: 'break',
        days: [1, 2, 3, 4, 5],
        linkedBoardId: null,
        notes: 'Full disconnect for lunch',
        notifyAtStart: false,
      },
      {
        id: 'dw_5',
        title: 'Maker Block II',
        startTime: '13:30',
        endTime: '15:30',
        color: '#EF4444',
        type: 'focus',
        days: [1, 2, 3, 4, 5],
        linkedBoardId: 'work',
        notes: 'Second uninterrupted focus wave',
        notifyAtStart: true,
      },
      {
        id: 'dw_6',
        title: 'Daily Shutdown Ritual',
        startTime: '15:30',
        endTime: '16:30',
        color: '#8B5A2B',
        type: 'habit',
        days: [1, 2, 3, 4, 5],
        linkedBoardId: 'personal',
        notes: 'Log progress and plan tomorrow',
        notifyAtStart: true,
      },
    ],
  },
  student: {
    id: 'student',
    name: 'Study & Exam Flow',
    description: 'Spaced repetition, problem sets, and restorative breaks',
    blocks: [
      {
        id: 'st_1',
        title: 'Morning Concept Study',
        startTime: '09:00',
        endTime: '10:30',
        color: '#0284C7',
        type: 'focus',
        days: [],
        linkedBoardId: 'study',
        notes: 'New material & structured notes',
        notifyAtStart: true,
      },
      {
        id: 'st_2',
        title: 'Brain Break',
        startTime: '10:30',
        endTime: '10:50',
        color: '#10B981',
        type: 'break',
        days: [],
        linkedBoardId: null,
        notes: 'Snack and light movement',
        notifyAtStart: true,
      },
      {
        id: 'st_3',
        title: 'Practice Problems & Tasks',
        startTime: '10:50',
        endTime: '12:30',
        color: '#7C3AED',
        type: 'tasks',
        days: [],
        linkedBoardId: 'study',
        notes: 'Active recall exercises with timed sprints',
        notifyAtStart: true,
      },
      {
        id: 'st_4',
        title: 'Lunch & Rest',
        startTime: '12:30',
        endTime: '13:30',
        color: '#D4AF37',
        type: 'break',
        days: [],
        linkedBoardId: null,
        notes: 'Recharge before afternoon study',
        notifyAtStart: false,
      },
      {
        id: 'st_5',
        title: 'Review & Flashcards',
        startTime: '13:30',
        endTime: '15:00',
        color: '#F97316',
        type: 'habit',
        days: [],
        linkedBoardId: 'study',
        notes: 'Spaced repetition review',
        notifyAtStart: true,
      },
    ],
  },
};

export function parseTimeToMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return 0;
  const match = hhmm.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return 0;
  const h = Math.max(0, Math.min(23, parseInt(match[1], 10)));
  const m = Math.max(0, Math.min(59, parseInt(match[2], 10)));
  return h * 60 + m;
}

export function minutesToHHMM(totalMinutes) {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes || 0)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatTimeDisplay(hhmm, timeFormat = '12h') {
  const mins = parseTimeToMinutes(hhmm);
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const minStr = String(m).padStart(2, '0');
  if (timeFormat === '24h') {
    return `${String(h24).padStart(2, '0')}:${minStr}`;
  }
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${minStr} ${suffix}`;
}

export function getBlockDurationMinutes(block) {
  if (!block) return 0;
  const start = parseTimeToMinutes(block.startTime);
  const end = parseTimeToMinutes(block.endTime);
  return end > start ? end - start : 0;
}

export function formatDurationLabel(minutes) {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

export function sortRoutineBlocks(blocks = []) {
  return [...blocks].sort((a, b) => {
    const diff = parseTimeToMinutes(a?.startTime) - parseTimeToMinutes(b?.startTime);
    if (diff !== 0) return diff;
    return parseTimeToMinutes(a?.endTime) - parseTimeToMinutes(b?.endTime);
  });
}

export function getBlocksForDay(blocks = [], dayOfWeek) {
  const sorted = sortRoutineBlocks(blocks);
  if (dayOfWeek === null || dayOfWeek === undefined) return sorted;
  return sorted.filter((b) => {
    if (!Array.isArray(b.days) || b.days.length === 0) return true;
    return b.days.includes(dayOfWeek);
  });
}

function shareWeekday(daysA, daysB) {
  const aAll = !Array.isArray(daysA) || daysA.length === 0;
  const bAll = !Array.isArray(daysB) || daysB.length === 0;
  if (aAll || bAll) return true;
  return daysA.some((d) => daysB.includes(d));
}

export function detectRoutineOverlaps(blocks = []) {
  const sorted = sortRoutineBlocks(blocks);
  const overlaps = [];
  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i];
    const aStart = parseTimeToMinutes(a.startTime);
    const aEnd = parseTimeToMinutes(a.endTime);
    if (aEnd <= aStart) continue;
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j];
      const bStart = parseTimeToMinutes(b.startTime);
      const bEnd = parseTimeToMinutes(b.endTime);
      if (bStart >= aEnd) break;
      if (bEnd > bStart && shareWeekday(a.days, b.days)) {
        const overlapMinutes = Math.min(aEnd, bEnd) - Math.max(aStart, bStart);
        if (overlapMinutes > 0) {
          overlaps.push({ aId: a.id, bId: b.id, overlapMinutes });
        }
      }
    }
  }
  return overlaps;
}

export function getActiveAndNextRoutineBlock(blocks = [], nowDate = new Date()) {
  const dayOfWeek = nowDate.getDay();
  const nowMinutes = nowDate.getHours() * 60 + nowDate.getMinutes() + nowDate.getSeconds() / 60;
  const todayBlocks = getBlocksForDay(blocks, dayOfWeek);

  let activeBlock = null;
  let activeProgress = 0;
  let activeRemainingMinutes = 0;
  let nextBlock = null;
  let minutesUntilNext = 0;

  for (const block of todayBlocks) {
    const start = parseTimeToMinutes(block.startTime);
    const end = parseTimeToMinutes(block.endTime);
    if (end <= start) continue;

    if (!activeBlock && nowMinutes >= start && nowMinutes < end) {
      activeBlock = block;
      const total = end - start;
      const elapsed = nowMinutes - start;
      activeProgress = Math.max(0, Math.min(1, elapsed / total));
      activeRemainingMinutes = Math.max(1, Math.ceil(end - nowMinutes));
    } else if (!nextBlock && start > nowMinutes) {
      nextBlock = block;
      minutesUntilNext = Math.max(1, Math.ceil(start - nowMinutes));
    }
  }

  return {
    todayBlocks,
    activeBlock,
    activeProgress,
    activeRemainingMinutes,
    nextBlock,
    minutesUntilNext,
  };
}

export function computeDayRoutineSummary(blocks = [], dayOfWeek = null) {
  const dayBlocks = getBlocksForDay(blocks, dayOfWeek);
  let totalMinutes = 0;
  let focusMinutes = 0;
  let breakMinutes = 0;

  for (const b of dayBlocks) {
    const dur = getBlockDurationMinutes(b);
    totalMinutes += dur;
    if (b.type === 'break') {
      breakMinutes += dur;
    } else {
      focusMinutes += dur;
    }
  }

  return {
    totalMinutes,
    focusMinutes,
    breakMinutes,
    blockCount: dayBlocks.length,
  };
}
