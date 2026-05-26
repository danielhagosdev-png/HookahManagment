// Table status card shown in the Home screen grid.

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

const GOLD = '#c9a227';

const STATUS_META = {
  available: { color: '#22c55e', label: 'Free',     bg: '#052e16' },
  occupied:  { color: '#f59e0b', label: 'Occupied', bg: '#2a1a00' },
  reserved:  { color: '#3b82f6', label: 'Reserved', bg: '#0c1a3a' },
  cleaning:  { color: '#a855f7', label: 'Cleaning', bg: '#200a38' },
  closed:    { color: '#6b7280', label: 'Closed',   bg: '#1a1a1a' },
};

export default function TableCard({ table, onPress }) {
  const meta = STATUS_META[table.status] || STATUS_META.closed;

  return (
    <TouchableOpacity style={[styles.card, { borderColor: meta.color + '55' }]} onPress={onPress} activeOpacity={0.8}>
      {/* Status pill */}
      <View style={[styles.pill, { backgroundColor: meta.bg }]}>
        <View style={[styles.dot, { backgroundColor: meta.color }]} />
        <Text style={[styles.pillText, { color: meta.color }]}>{meta.label}</Text>
      </View>

      {/* Table label */}
      <Text style={styles.label}>{table.label}</Text>

      {/* Seats */}
      <Text style={styles.seats}>
        {table.seats ? `${table.seats} seats` : ''}
        {table.zone_name ? `  ·  ${table.zone_name}` : ''}
      </Text>

      {/* Open order info */}
      {table.open_order_id ? (
        <View style={styles.orderBadge}>
          <Text style={styles.orderText}>Tab #{table.open_order_id}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1, minWidth: '44%',
    backgroundColor: '#1a1a1a',
    borderRadius: 14, borderWidth: 1,
    padding: 14, margin: 5,
    gap: 4,
  },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 100, marginBottom: 6,
  },
  dot:      { width: 6, height: 6, borderRadius: 3 },
  pillText: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },

  label:  { color: '#fff', fontSize: 20, fontWeight: '700' },
  seats:  { color: '#6b7280', fontSize: 12 },

  orderBadge: {
    marginTop: 6, alignSelf: 'flex-start',
    backgroundColor: '#2a1f0a', borderColor: GOLD + '55', borderWidth: 1,
    borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2,
  },
  orderText: { color: GOLD, fontSize: 11, fontWeight: '600' },
});
