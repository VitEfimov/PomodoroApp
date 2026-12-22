import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { useTheme, hexToRgba } from '../styles/ThemeContext';
import {
  addRoutineBlock,
  updateRoutineBlock,
  deleteRoutineBlock,
  applyRoutineTemplate,
} from '../features/routineSlice';
import { startRoutineBlockTimer } from '../features/pomodoroSlice';
import {
  ROUTINE_TEMPLATES,
  WEEKDAYS,
  formatTimeDisplay,
  getBlockDurationMinutes,
  formatDurationLabel,
  getBlocksForDay,
  detectRoutineOverlaps,
  getActiveAndNextRoutineBlock,
  computeDayRoutineSummary,
} from '../utils/routineHelpers';
import RoutineBlockModal from '../components/RoutineBlockModal';
import DropdownSelect from '../components/DropdownSelect';
import { useToast } from '../components/ToastContext';

export default function RoutineScreen({ navigation }) {
  const dispatch = useDispatch();
  const { colors, isDark } = useTheme();
  const { t } = useTranslation();
  const { showToast } = useToast();

  const { blocks, activeTemplateId } = useSelector((s) => s.routineReducer);
  const boards = useSelector((s) => s.taskReducer?.boards || []);
  const timeFormat = useSelector((s) => s.themeReducer?.timeFormat || '12h');

  const todayDow = new Date().getDay();
  const [selectedDay, setSelectedDay] = useState(todayDow); // null = All
  const [modalVisible, setModalVisible] = useState(false);
  const [editingBlock, setEditingBlock] = useState(null);
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);

  const visibleBlocks = useMemo(
    () => getBlocksForDay(blocks, selectedDay),
    [blocks, selectedDay]
  );

  const overlaps = useMemo(() => detectRoutineOverlaps(visibleBlocks), [visibleBlocks]);
  const overlapIds = useMemo(() => {
    const set = new Set();
    overlaps.forEach((o) => { set.add(o.aId); set.add(o.bId); });
    return set;
  }, [overlaps]);

  const nowInfo = useMemo(() => getActiveAndNextRoutineBlock(blocks), [blocks]);
  const summary = useMemo(() => computeDayRoutineSummary(blocks, selectedDay), [blocks, selectedDay]);

  const openAdd = () => {
    setEditingBlock(null);
    setModalVisible(true);
  };

  const openEdit = (block) => {
    setEditingBlock(block);
    setModalVisible(true);
  };

  const handleSaveBlock = (payload) => {
    if (payload.id) {
      dispatch(updateRoutineBlock(payload));
      showToast(t('Updated "{{title}}"', { title: payload.title }));
    } else {
      dispatch(addRoutineBlock(payload));
      showToast(t('Added "{{title}}"', { title: payload.title }));
    }
    setModalVisible(false);
  };

  const handleDeleteBlock = (id) => {
    dispatch(deleteRoutineBlock(id));
    setModalVisible(false);
    showToast(t('Routine block deleted'));
  };

  const handleRunInTimer = (block) => {
    const isNow = nowInfo.activeBlock?.id === block.id;
    const mins = isNow ? nowInfo.activeRemainingMinutes : getBlockDurationMinutes(block);
    dispatch(startRoutineBlockTimer({
      blockId: block.id,
      title: block.title,
      color: block.color,
      durationMinutes: Math.max(1, mins),
      isBreak: block.type === 'break',
      autoStart: true,
    }));
    showToast(t('Started timer: {{title}} ({{duration}})', { title: t(block.title), duration: formatDurationLabel(mins) }));
    navigation.navigate('Focus');
  };

  const renderBlockItem = ({ item }) => {
    const durMins = getBlockDurationMinutes(item);
    const isNow = selectedDay === todayDow && nowInfo.activeBlock?.id === item.id;
    const hasOverlap = overlapIds.has(item.id);
    const linkedBoard = item.linkedBoardId ? boards.find((b) => b.id === item.linkedBoardId) : null;

    return (
      <TouchableOpacity
        accessibilityRole="button"
        onPress={() => openEdit(item)}
        activeOpacity={0.85}
        style={[
          styles.blockCard,
          {
            backgroundColor: hexToRgba(item.color, isDark ? 0.16 : 0.09),
            borderColor: isNow ? item.color : hexToRgba(item.color, 0.35),
            borderLeftColor: item.color,
          },
        ]}
      >
        <View style={styles.blockTopRow}>
          <View style={styles.timeBadgeRow}>
            <Text style={[styles.timeRange, { color: item.color }]}>
              {formatTimeDisplay(item.startTime, timeFormat)} – {formatTimeDisplay(item.endTime, timeFormat)}
            </Text>
            <View style={[styles.durPill, { backgroundColor: hexToRgba(item.color, 0.2) }]}>
              <Text style={[styles.durText, { color: item.color }]}>{formatDurationLabel(durMins)}</Text>
            </View>
            {isNow && (
              <View style={[styles.nowBadge, { backgroundColor: item.color }]}>
                <Text style={styles.nowBadgeText}>{t('Now Active')}</Text>
              </View>
            )}
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Run ${item.title} in Pomodoro timer`}
            onPress={() => handleRunInTimer(item)}
            style={[styles.runBtn, { backgroundColor: item.color }]}
          >
            <Text style={styles.runBtnText}>▶</Text>
          </TouchableOpacity>
        </View>

        <Text style={[styles.blockTitle, { color: colors.textPrimary }]}>{t(item.title)}</Text>

        {!!item.notes && (
          <Text style={[styles.blockNotes, { color: colors.textSecondary }]} numberOfLines={2}>
            {t(item.notes)}
          </Text>
        )}

        <View style={styles.metaChipsRow}>
          <View style={[styles.metaChip, { backgroundColor: colors.bgCard }]}>
            <Text style={[styles.metaChipText, { color: colors.textSecondary }]}>
              {t(String(item.type || 'focus').replace(/^./, (c) => c.toUpperCase()))}
            </Text>
          </View>
          {linkedBoard && (
            <View style={[styles.metaChip, { backgroundColor: hexToRgba(linkedBoard.color, 0.18) }]}>
              <Text style={[styles.metaChipText, { color: linkedBoard.color }]}>
                {t('Board: {{name}}', { name: t(linkedBoard.name) })}
              </Text>
            </View>
          )}
          {hasOverlap && (
            <View style={[styles.metaChip, { backgroundColor: 'rgba(239,68,68,0.18)' }]}>
              <Text style={[styles.metaChipText, { color: colors.danger }]}>⚠ {t('Overlap detected')}</Text>
            </View>
          )}
        </View>

        {isNow && (
          <View style={[styles.liveBarTrack, { backgroundColor: hexToRgba(item.color, 0.25) }]}>
            <View
              style={[
                styles.liveBarFill,
                { width: `${Math.round(nowInfo.activeProgress * 100)}%`, backgroundColor: item.color },
              ]}
            />
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const templateOptions = useMemo(
    () => Object.values(ROUTINE_TEMPLATES).map((tpl) => ({
      value: tpl.id,
      label: `${t('Templates')}: ${t(tpl.name)}`,
    })),
    [t]
  );

  const listHeader = (
    <View style={styles.listHeaderWrap}>
      {/* Compact Colored Segmented Day Timeline Overview */}
      <View style={[styles.overviewCard, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
        <View style={styles.overviewStats}>
          <Text style={[styles.overviewText, { color: colors.textPrimary }]} numberOfLines={1}>
            {t('Focus')}: <Text style={{ color: colors.primary }}>{formatDurationLabel(summary.focusMinutes)}</Text>
          </Text>
          <Text style={[styles.overviewText, { color: colors.textPrimary }]} numberOfLines={1}>
            {t('Breaks')}: <Text style={{ color: '#10B981' }}>{formatDurationLabel(summary.breakMinutes)}</Text>
          </Text>
          <Text style={[styles.overviewText, { color: colors.textSecondary }]} numberOfLines={1}>
            {t('{{count}} blocks', { count: summary.blockCount })}
          </Text>
        </View>
        <View style={[styles.segmentBar, { backgroundColor: colors.surfaceContainer }]}>
          {visibleBlocks.map((b) => {
            const dur = Math.max(5, getBlockDurationMinutes(b));
            return (
              <View
                key={`seg_${b.id}`}
                style={{ flex: dur, backgroundColor: b.color, height: '100%', marginHorizontal: 1, borderRadius: 4 }}
              />
            );
          })}
        </View>
      </View>

      {/* Day Filter Strip — single adaptive full-width row */}
      <View style={styles.dayRow}>
        <TouchableOpacity
          onPress={() => setSelectedDay(null)}
          style={[
            styles.dayFilterPill,
            {
              backgroundColor: selectedDay === null ? colors.primary : colors.bgCard,
              borderColor: selectedDay === null ? colors.primary : colors.borderColor,
            },
          ]}
        >
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            style={{ color: selectedDay === null ? colors.onPrimary : colors.textPrimary, fontSize: 11, fontWeight: '700' }}
          >
            {t('All')}
          </Text>
        </TouchableOpacity>
        {WEEKDAYS.map((wd) => {
          const active = selectedDay === wd.day;
          const isToday = wd.day === todayDow;
          return (
            <TouchableOpacity
              key={wd.day}
              onPress={() => setSelectedDay(wd.day)}
              style={[
                styles.dayFilterPill,
                {
                  backgroundColor: active ? colors.primary : colors.bgCard,
                  borderColor: active ? colors.primary : (isToday ? colors.primary : colors.borderColor),
                },
              ]}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={{ color: active ? colors.onPrimary : colors.textPrimary, fontSize: 11, fontWeight: '700' }}
              >
                {t(wd.short)}
              </Text>
              {isToday && (
                <View
                  style={[
                    styles.todayDot,
                    { backgroundColor: active ? colors.onPrimary : colors.primary },
                  ]}
                />
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Routine Templates Dropdown — full readable template names */}
      <DropdownSelect
        value={activeTemplateId || 'standard'}
        options={templateOptions}
        isOpen={templateMenuOpen}
        onToggle={setTemplateMenuOpen}
        onSelect={(tplId) => {
          const tpl = ROUTINE_TEMPLATES[tplId];
          dispatch(applyRoutineTemplate(tplId));
          if (tpl) showToast(t('Applied "{{name}}" template', { name: t(tpl.name) }));
        }}
      />
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bgMain }]} edges={['top']}>
      {/* Compact single-row pinned top bar */}
      <View style={styles.header}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={[styles.title, { color: colors.textPrimary }]}
        >
          {t('Daily Routine')}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={openAdd}
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
        >
          <Text numberOfLines={1} style={{ color: colors.onPrimary, fontSize: 12, fontWeight: '800' }}>
            + {t('Add Block')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Colored Routine List View (with scrollable overview, day bar & templates header) */}
      <FlatList
        data={visibleBlocks}
        keyExtractor={(item) => item.id}
        renderItem={renderBlockItem}
        ListHeaderComponent={listHeader}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={[styles.emptyBox, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>{t('No routine blocks for this day')}</Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              {t('Tap "+ Add Block" or choose a template above to build your color-coded schedule.')}
            </Text>
          </View>
        }
      />

      <RoutineBlockModal
        visible={modalVisible}
        initialBlock={editingBlock}
        onClose={() => setModalVisible(false)}
        onSave={handleSaveBlock}
        onDelete={handleDeleteBlock}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  title: { fontSize: 22, fontWeight: '800', flex: 1 },
  addBtn: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    flexShrink: 0,
  },
  listHeaderWrap: {
    marginBottom: 4,
  },
  overviewCard: {
    marginBottom: 8,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  overviewStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6,
  },
  overviewText: { fontSize: 11, fontWeight: '700' },
  segmentBar: {
    height: 8,
    borderRadius: 5,
    flexDirection: 'row',
    overflow: 'hidden',
    padding: 1,
  },
  dayRow: {
    flexDirection: 'row',
    gap: 4,
    marginBottom: 8,
  },
  dayFilterPill: {
    flex: 1,
    paddingHorizontal: 2,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 32,
  },
  todayDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 2,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  blockCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderLeftWidth: 6,
    padding: 14,
    marginBottom: 10,
  },
  blockTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  timeBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    flex: 1,
  },
  timeRange: {
    fontSize: 13,
    fontWeight: '800',
  },
  durPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  durText: {
    fontSize: 11,
    fontWeight: '800',
  },
  nowBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  nowBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '800',
  },
  runBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  runBtnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '800',
  },
  blockTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  blockNotes: {
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  metaChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  metaChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  metaChipText: {
    fontSize: 10,
    fontWeight: '800',
  },
  liveBarTrack: {
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 10,
  },
  liveBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  emptyBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    marginTop: 12,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800' },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 6 },
});
