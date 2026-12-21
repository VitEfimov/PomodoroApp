import React, { createContext, useContext, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useColorScheme } from 'react-native';
import { themeFromSourceColor, argbFromHex, hexFromArgb } from '@material/material-color-utilities';

const ThemeContext = createContext();

export const hexToRgba = (hex, alpha) => {
  if (!hex || typeof hex !== 'string') return `rgba(128, 128, 128, ${alpha})`;
  let cleanHex = hex.trim();
  if (cleanHex.startsWith('#')) cleanHex = cleanHex.slice(1);
  if (cleanHex.length === 3) {
    cleanHex = cleanHex.split('').map((c) => c + c).join('');
  }
  if (cleanHex.length !== 6) return `rgba(128, 128, 128, ${alpha})`;
  const r = parseInt(cleanHex.slice(0, 2), 16);
  const g = parseInt(cleanHex.slice(2, 4), 16);
  const b = parseInt(cleanHex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

export const isMonochromeColor = (hex) => {
  if (!hex || typeof hex !== 'string') return false;
  const normalized = hex.trim().toLowerCase();
  if (['monochrome', '#52525b', '#71717a', '#18181b', '#27272a', '#000000'].includes(normalized)) {
    return true;
  }
  let clean = normalized.startsWith('#') ? normalized.slice(1) : normalized;
  if (clean.length === 3) clean = clean.split('').map((c) => c + c).join('');
  if (clean.length === 6 && /^[0-9a-f]{6}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return r === g && g === b;
  }
  return false;
};

export const ThemeProvider = ({ children }) => {
  const sourceColor = useSelector((state) => state.themeReducer?.sourceColor);
  const themeMode = useSelector((state) => state.themeReducer?.themeMode);
  const systemColorScheme = useColorScheme();

  const theme = useMemo(() => {
    const colorToUse = sourceColor || '#4F46E5';
    const isMonochrome = isMonochromeColor(colorToUse);
    const isDark = themeMode === 'system'
      ? systemColorScheme === 'dark'
      : (themeMode === 'dark' || themeMode === 'contrast');

    if (isMonochrome) {
      const monoPrimary = themeMode === 'contrast' ? '#FFFFFF' : (isDark ? '#E4E4E7' : '#18181B');
      const monoOnPrimary = isDark ? '#141419' : '#FFFFFF';
      const colors = {
        primary: monoPrimary,
        primaryContainer: isDark ? '#27272A' : '#E4E4E7',
        onPrimary: monoOnPrimary,
        primaryLight: isDark ? 'rgba(228, 228, 231, 0.16)' : 'rgba(24, 24, 27, 0.10)',
        textInverse: monoOnPrimary,
        bgMain: themeMode === 'contrast' ? '#000000' : (isDark ? '#111114' : '#F8FAFC'),
        bgCard: themeMode === 'contrast' ? '#121212' : (isDark ? '#1B1B20' : '#FFFFFF'),
        surfaceContainer: themeMode === 'contrast' ? '#161616' : (isDark ? '#232329' : '#F1F5F9'),
        surfaceContainerHigh: themeMode === 'contrast' ? '#242424' : (isDark ? '#2C2C34' : '#E2E8F0'),
        textPrimary: isDark ? '#FFFFFF' : '#0F172A',
        textSecondary: isDark ? '#A1A1AA' : '#475569',
        borderColor: themeMode === 'contrast' ? '#FFFFFF' : (isDark ? '#32323D' : '#CBD5E1'),
        success: '#10B981',
        warning: '#D4AF37',
        danger: isDark ? '#F87171' : '#DC2626',
      };
      return { colors, isDark, isMonochrome: true, mode: themeMode };
    }

    const matTheme = themeFromSourceColor(argbFromHex(colorToUse));
    const scheme = isDark ? matTheme.schemes.dark : matTheme.schemes.light;
    const primaryHex = hexFromArgb(scheme.primary);

    const colors = {
      primary: primaryHex,
      primaryContainer: hexFromArgb(scheme.primaryContainer),
      onPrimary: hexFromArgb(scheme.onPrimary),
      primaryLight: isDark ? hexToRgba(primaryHex, 0.22) : hexToRgba(primaryHex, 0.12),
      textInverse: hexFromArgb(scheme.onPrimary),
      bgMain: themeMode === 'contrast' ? '#000000' : (isDark ? '#111118' : '#F6F7FB'),
      bgCard: themeMode === 'contrast' ? '#121212' : (isDark ? '#1B1B26' : '#FFFFFF'),
      surfaceContainer: themeMode === 'contrast' ? '#171717' : (isDark ? '#242433' : '#EEF0F7'),
      surfaceContainerHigh: themeMode === 'contrast' ? '#242424' : (isDark ? '#2F2F42' : '#E2E6F2'),
      textPrimary: isDark ? '#F8FAFC' : '#0F172A',
      textSecondary: themeMode === 'contrast' ? '#E2E8F0' : (isDark ? '#9E9EB8' : '#52586B'),
      borderColor: themeMode === 'contrast' ? primaryHex : (isDark ? '#303044' : '#D9DFEE'),
      success: '#10B981',
      warning: '#D4AF37',
      danger: isDark ? '#F87171' : '#DC2626',
    };

    return { colors, isDark, isMonochrome: false, mode: themeMode };
  }, [sourceColor, themeMode, systemColorScheme]);

  return (
    <ThemeContext.Provider value={theme}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
};
