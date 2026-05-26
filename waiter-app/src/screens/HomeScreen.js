// Home screen — zone tabs across the top, table grid below.
// Tables update in real-time via socket.io (tables:updated event).

import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { getSocket } from '../socket';
import TableCard from '../components/TableCard';

const GOLD = '#c9a227';
const BG   = '#0d0d0d';

export default function HomeScreen({ navigation }) {
  const { user } = useAuth();
  const [zones,       setZones]       = useState([]);
  const [tables,      setTables]      = useState([]);
  const [activeZone,  setActiveZone]  = useState(null);   // null = All
  const [loading,     setLoading]     = useState(true);
  const [refreshing,  setRefreshing]  = useState(false);
  const [error,       setError]       = useState(null);

  // ── Load data ────────────────────────────────────────────────────────────

  function loadData() {
    setError(null);
    Promise.all([
      api.get('/api/areas'),
      api.get('/api/tables'),
    ])
      .then(([areasData, tablesData]) => {
        const flatZones = (areasData || []).flatMap((a) =>
          (a.zones || []).map((z) => ({ ...z, area_name: a.name })),
        );
        setZones(flatZones);
        setTables(tablesData);
      })
      .catch((e) => setError(e.message))
      .finally(() => { setLoading(false); setRefreshing(false); });
  }

  useEffect(() => { loadData(); }, []);

  // ── Real-time table updates ──────────────────────────────────────────────

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleTableUpdate = ({ table }) => {
      setTables((prev) =>
        prev.map((t) => (t.id === table.id ? { ...t, ...table } : t)),
      );
    };

    socket.on('tables:updated', handleTableUpdate);
    return () => socket.off('tables:updated', handleTableUpdate);
  }, []);

  // ── Filtered tables for current zone tab ────────────────────────────────

  const visibleTables = activeZone
    ? tables.filter((t) => t.zone_id === activeZone)
    : tables;

  // ── Status summary counts ────────────────────────────────────────────────

  const counts = visibleTables.reduce((acc, t) => {
    acc[t.status] = (acc[t.status] || 0) + 1;
    return acc;
  }, {});

  const onRefresh = () => { setRefreshing(true); loadData(); };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={GOLD} size="large" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerSub}>Waiter App</Text>
          <Text style={styles.headerTitle}>Tables</Text>
        </View>
        <View style={styles.greetBox}>
          <Text style={styles.greetName}>{user?.name?.split(' ')[0]}</Text>
          <Text style={styles.greetRole}>{user?.role}</Text>
        </View>
      </View>

      {/* Zone tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.zoneTabs}
      >
        <TouchableOpacity
          style={[styles.zoneTab, !activeZone && styles.zoneTabActive]}
          onPress={() => setActiveZone(null)}
        >
          <Text style={[styles.zoneTabText, !activeZone && styles.zoneTabTextActive]}>
            All ({tables.length})
          </Text>
        </TouchableOpacity>
        {zones.map((z) => {
          const count = tables.filter((t) => t.zone_id === z.id).length;
          const active = activeZone === z.id;
          return (
            <TouchableOpacity
              key={z.id}
              style={[styles.zoneTab, active && styles.zoneTabActive]}
              onPress={() => setActiveZone(z.id)}
            >
              <Text style={[styles.zoneTabText, active && styles.zoneTabTextActive]}>
                {z.name} ({count})
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Status summary */}
      <View style={styles.summaryRow}>
        {[
          { key: 'available', label: 'Free',    color: '#22c55e' },
          { key: 'occupied',  label: 'Occupied', color: '#f59e0b' },
          { key: 'cleaning',  label: 'Cleaning', color: '#a855f7' },
          { key: 'reserved',  label: 'Reserved', color: '#3b82f6' },
        ].map(({ key, label, color }) => (
          <View key={key} style={styles.summaryItem}>
            <View style={[styles.summaryDot, { backgroundColor: color }]} />
            <Text style={styles.summaryCount}>{counts[key] || 0}</Text>
            <Text style={styles.summaryLabel}>{label}</Text>
          </View>
        ))}
      </View>

      {/* Error */}
      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* Table grid */}
      {visibleTables.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyText}>No tables in this zone</Text>
        </View>
      ) : (
        <FlatList
          data={visibleTables}
          keyExtractor={(t) => String(t.id)}
          numColumns={2}
          contentContainerStyle={styles.grid}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={GOLD} />
          }
          renderItem={({ item }) => (
            <TableCard
              table={item}
              onPress={() => navigation.navigate('Session', { table: item })}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: BG },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: BG },

  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
    paddingHorizontal: 16, paddingVertical: 14,
  },
  headerSub:   { color: GOLD, fontSize: 11, letterSpacing: 3, textTransform: 'uppercase' },
  headerTitle: { color: '#fff', fontSize: 22, fontWeight: '700' },
  greetBox:    { alignItems: 'flex-end' },
  greetName:   { color: '#e5e7eb', fontSize: 14, fontWeight: '600' },
  greetRole:   { color: '#6b7280', fontSize: 11, textTransform: 'capitalize' },

  zoneTabs: { paddingHorizontal: 12, paddingBottom: 10, gap: 8, flexDirection: 'row' },
  zoneTab: {
    paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: 100, borderWidth: 1, borderColor: '#2a2a2a',
    backgroundColor: '#111',
  },
  zoneTabActive:     { backgroundColor: GOLD + '22', borderColor: GOLD },
  zoneTabText:       { color: '#6b7280', fontSize: 13 },
  zoneTabTextActive: { color: GOLD, fontWeight: '600' },

  summaryRow: {
    flexDirection: 'row', gap: 0,
    paddingHorizontal: 16, marginBottom: 8,
  },
  summaryItem: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5,
  },
  summaryDot:   { width: 8, height: 8, borderRadius: 4 },
  summaryCount: { color: '#e5e7eb', fontSize: 13, fontWeight: '700' },
  summaryLabel: { color: '#6b7280', fontSize: 11 },

  grid: { paddingHorizontal: 10, paddingBottom: 20 },

  errorBox: {
    marginHorizontal: 16, marginBottom: 10,
    backgroundColor: '#3b0d0d', borderColor: '#7c1d1d', borderWidth: 1,
    borderRadius: 10, padding: 12,
  },
  errorText: { color: '#fca5a5', fontSize: 13 },
  emptyText: { color: '#6b7280', fontSize: 15 },
});
