// Custom bottom tab bar — replaces @react-navigation/bottom-tabs
// which isn't installed. Renders 4 icon+label tabs over a dark bar.

import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const GOLD = '#c9a227';

const TABS = [
  { key: 'home',    label: 'Tables',  icon: '⊞' },
  { key: 'orders',  label: 'Orders',  icon: '📋' },
  { key: 'session', label: 'Session', icon: '🍽️' },
  { key: 'profile', label: 'Me',      icon: '👤' },
];

export default function BottomTabBar({ active, onChange }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom || 8 }]}>
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.tab}
            onPress={() => onChange(tab.key)}
            activeOpacity={0.75}
          >
            <Text style={[styles.icon, isActive && styles.iconActive]}>
              {tab.icon}
            </Text>
            <Text style={[styles.label, isActive && styles.labelActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: '#111',
    borderTopColor: '#2a2a2a',
    borderTopWidth: 1,
    paddingTop: 8,
  },
  tab: {
    flex: 1, alignItems: 'center', gap: 2,
  },
  icon:        { fontSize: 22 },
  iconActive:  { /* emoji can't tint; rely on label color */ },
  label:       { fontSize: 10, color: '#6b7280', letterSpacing: 0.3 },
  labelActive: { color: GOLD, fontWeight: '600' },
});
