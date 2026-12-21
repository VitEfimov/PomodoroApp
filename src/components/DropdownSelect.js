import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme, hexToRgba } from '../styles/ThemeContext';

export default function DropdownSelect({
  label,
  value,
  options = [],
  onSelect,
  onPreviewOption,
  isOpen: controlledOpen,
  onToggle,
}) {
  const { colors } = useTheme();
  const [internalOpen, setInternalOpen] = useState(false);

  const isControlled = typeof controlledOpen === 'boolean';
  const open = isControlled ? controlledOpen : internalOpen;

  const setOpen = (next) => {
    if (isControlled && onToggle) {
      onToggle(next);
    } else {
      setInternalOpen(next);
    }
  };

  const selected = options.find((opt) => opt.value === value) || options[0];

  return (
    <View style={styles.wrapper}>
      {!!label && (
        <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      )}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        activeOpacity={0.8}
        onPress={() => setOpen(!open)}
        style={[
          styles.trigger,
          {
            backgroundColor: colors.surfaceContainer,
            borderColor: open ? colors.primary : colors.borderColor,
          },
        ]}
      >
        <Text style={[styles.triggerText, { color: colors.textPrimary }]} numberOfLines={1}>
          {selected ? selected.label : ''}
        </Text>
        <Text style={[styles.chevron, { color: open ? colors.primary : colors.textSecondary }]}>
          {open ? '▴' : '▾'}
        </Text>
      </TouchableOpacity>

      {open && (
        <View
          style={[
            styles.menu,
            {
              backgroundColor: colors.bgCard,
              borderColor: colors.borderColor,
            },
          ]}
        >
          {options.map((opt, idx) => {
            const active = opt.value === value;
            const isLast = idx === options.length - 1;
            const canPreview = typeof onPreviewOption === 'function' && opt.value !== 'none' && opt.value !== 'default';
            return (
              <View
                key={String(opt.value)}
                style={[
                  styles.optionRow,
                  !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderColor },
                  active && { backgroundColor: hexToRgba(colors.primary, 0.14) },
                ]}
              >
                <TouchableOpacity
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    onSelect(opt.value);
                    setOpen(false);
                  }}
                  style={styles.optionMain}
                >
                  <Text
                    style={[
                      styles.optionText,
                      {
                        color: active ? colors.primary : colors.textPrimary,
                        fontWeight: active ? '800' : '600',
                      },
                    ]}
                  >
                    {opt.label}
                  </Text>
                  {active && (
                    <Text style={[styles.check, { color: colors.primary }]}>✓</Text>
                  )}
                </TouchableOpacity>

                {canPreview && (
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Preview ${opt.label}`}
                    onPress={() => onPreviewOption(opt.value)}
                    style={[styles.previewBtn, { backgroundColor: colors.surfaceContainer }]}
                  >
                    <Text style={{ fontSize: 13 }}>🔊</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
    marginBottom: 6,
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  triggerText: {
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
    marginRight: 8,
  },
  chevron: {
    fontSize: 16,
    fontWeight: '800',
  },
  menu: {
    marginTop: 6,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 8,
  },
  optionMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  optionText: {
    fontSize: 14,
  },
  check: {
    fontSize: 14,
    fontWeight: '900',
    marginLeft: 8,
  },
  previewBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
});
