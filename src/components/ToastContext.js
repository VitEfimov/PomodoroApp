import React, { createContext, useContext, useState, useRef, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const ToastContext = createContext({ showToast: () => {} });

export function ToastProvider({ children }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  const hideToast = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast(null);
  }, []);

  const showToast = useCallback((message, options = {}) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast({
      message,
      actionLabel: options.actionLabel || null,
      onAction: options.onAction || null,
    });
    const duration = options.duration || (options.actionLabel ? 5500 : 3000);
    timerRef.current = setTimeout(() => {
      setToast(null);
    }, duration);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, hideToast }}>
      {children}
      {toast && (
        <View style={[styles.container, { bottom: 76 + Math.max(insets.bottom, 10) }]} pointerEvents="box-none">
          <View style={styles.pill} accessibilityLiveRegion="polite">
            <Text style={styles.message} numberOfLines={2}>{toast.message}</Text>
            {toast.actionLabel && toast.onAction && (
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => {
                  const fn = toast.onAction;
                  hideToast();
                  fn();
                }}
                style={styles.actionBtn}
              >
                <Text style={styles.actionText}>{toast.actionLabel}</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 84,
    zIndex: 99999,
    elevation: 999,
    alignItems: 'center',
  },
  pill: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    maxWidth: 460,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
  },
  message: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
    marginRight: 12,
  },
  actionBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  actionText: {
    color: '#93C5FD',
    fontSize: 13,
    fontWeight: '700',
  },
});
