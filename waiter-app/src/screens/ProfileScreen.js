// Profile / Me screen — shift summary, clock in/out, sign out.

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { disconnectSocket } from '../socket';

const GOLD   = '#c9a227';
const BG     = '#0d0d0d';
const CARD   = '#1a1a1a';
const BORDER = '#2a2a2a';
const MUTED  = '#6b7280';

function money(cents) { return `$${(Number(cents) / 100).toFixed(2)}`; }

function formatDuration(seconds) {
  if (!seconds) return '0m';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function StatCard({ label, value, sub }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
      {sub ? <Text style={styles.statSub}>{sub}</Text> : null}
    </View>
  );
}

export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const [shift,    setShift]    = useState(null);   // current shift row or null
  const [summary,  setSummary]  = useState(null);   // shift summary
  const [loading,  setLoading]  = useState(true);
  const [clocking, setClocking] = useState(false);
  const [error,    setError]    = useState(null);

  function loadData() {
    setError(null);
    Promise.all([
      api.get('/api/attendance/me/current').catch(() => null),
      api.get('/api/sessions/shift-summary').catch(() => null),
    ])
      .then(([shiftData, summaryData]) => {
        setShift(shiftData);
        setSummary(summaryData);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => { loadData(); }, []);

  function clockIn() {
    setClocking(true);
    api.post('/api/attendance/clock-in', {})
      .then((data) => setShift(data))
      .catch((e) => Alert.alert('Clock-in failed', e.message))
      .finally(() => setClocking(false));
  }

  const clockOut = () => {
    Alert.alert('Clock Out?', 'Are you sure you want to end your shift?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clock Out', style: 'destructive',
        onPress: () => {
          setClocking(true);
          api.post('/api/attendance/clock-out', {})
            .then(() => { setShift(null); loadData(); })
            .catch((e) => Alert.alert('Clock-out failed', e.message))
            .finally(() => setClocking(false));
        },
      },
    ]);
  };

  const handleLogout = () => {
    Alert.alert('Sign Out?', 'You will be taken back to the login screen.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out', style: 'destructive',
        onPress: async () => {
          disconnectSocket();
          await logout();
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={GOLD} size="large" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerSub}>Waiter App</Text>
          <Text style={styles.headerTitle}>My Shift</Text>
        </View>

        {/* Profile card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarLarge}>
            <Text style={styles.avatarText}>{user?.name?.[0]?.toUpperCase() ?? '?'}</Text>
          </View>
          <View style={styles.flex}>
            <Text style={styles.profileName}>{user?.name}</Text>
            <Text style={styles.profileRole}>{user?.role}</Text>
          </View>
        </View>

        {/* Error */}
        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {/* Clock in/out */}
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Attendance</Text>

          {shift ? (
            <>
              <View style={styles.shiftRow}>
                <View style={[styles.shiftDot, { backgroundColor: '#22c55e' }]} />
                <Text style={styles.shiftText}>
                  Clocked in at {new Date(shift.clocked_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.clockBtn, styles.clockOutBtn, clocking && styles.btnDisabled]}
                onPress={clockOut}
                disabled={clocking}
              >
                {clocking ? <ActivityIndicator color="#fff" size="small" /> : (
                  <Text style={styles.clockBtnText}>Clock Out</Text>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.noShiftText}>Not clocked in</Text>
              <TouchableOpacity
                style={[styles.clockBtn, styles.clockInBtn, clocking && styles.btnDisabled]}
                onPress={clockIn}
                disabled={clocking}
              >
                {clocking ? <ActivityIndicator color="#0d0d0d" size="small" /> : (
                  <Text style={[styles.clockBtnText, { color: '#0d0d0d' }]}>Clock In</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Shift summary */}
        {summary ? (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Today's Summary</Text>
            <View style={styles.statsGrid}>
              <StatCard
                label="Tables served"
                value={summary.total_orders ?? 0}
              />
              <StatCard
                label="Revenue collected"
                value={money(summary.total_revenue ?? 0)}
              />
              <StatCard
                label="Items sold"
                value={summary.total_items ?? 0}
              />
              <StatCard
                label="Avg. rating"
                value={summary.avg_rating ? Number(summary.avg_rating).toFixed(1) : '—'}
                sub={summary.rating_count ? `${summary.rating_count} reviews` : null}
              />
            </View>
            {summary.clocked_in_at ? (
              <Text style={styles.shiftDuration}>
                Shift duration: {formatDuration(
                  Math.floor((Date.now() - new Date(summary.clocked_in_at).getTime()) / 1000),
                )}
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* Sign out */}
        <TouchableOpacity style={styles.signOutBtn} onPress={handleLogout}>
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>

        <Text style={styles.version}>Waiter App · Shisha Lounge v1.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: BG },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: BG },
  flex:   { flex: 1 },
  scroll: { paddingBottom: 40 },

  header: { paddingHorizontal: 16, paddingVertical: 14 },
  headerSub:   { color: GOLD, fontSize: 11, letterSpacing: 3, textTransform: 'uppercase' },
  headerTitle: { color: '#fff', fontSize: 22, fontWeight: '700' },

  profileCard: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    marginHorizontal: 16, marginBottom: 16,
    backgroundColor: CARD, borderColor: BORDER, borderWidth: 1,
    borderRadius: 16, padding: 16,
  },
  avatarLarge: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: '#2a1f0a', borderColor: GOLD, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText:   { color: GOLD, fontSize: 22, fontWeight: '700' },
  profileName:  { color: '#fff', fontSize: 18, fontWeight: '700' },
  profileRole:  { color: MUTED, fontSize: 13, textTransform: 'capitalize', marginTop: 2 },

  errorBox: {
    marginHorizontal: 16, marginBottom: 12,
    backgroundColor: '#3b0d0d', borderColor: '#7c1d1d', borderWidth: 1,
    borderRadius: 10, padding: 12,
  },
  errorText: { color: '#fca5a5', fontSize: 13 },

  card: {
    marginHorizontal: 16, marginBottom: 14,
    backgroundColor: CARD, borderColor: BORDER, borderWidth: 1,
    borderRadius: 16, padding: 16,
  },
  sectionLabel: {
    color: MUTED, fontSize: 11, letterSpacing: 2,
    textTransform: 'uppercase', marginBottom: 14,
  },

  shiftRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12,
  },
  shiftDot:  { width: 8, height: 8, borderRadius: 4 },
  shiftText: { color: '#e5e7eb', fontSize: 14 },

  noShiftText: { color: MUTED, fontSize: 14, marginBottom: 12 },

  clockBtn: {
    borderRadius: 100, paddingVertical: 12, alignItems: 'center',
  },
  clockInBtn:  { backgroundColor: GOLD },
  clockOutBtn: { backgroundColor: '#3b0d0d', borderColor: '#7c1d1d', borderWidth: 1 },
  clockBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  btnDisabled:  { opacity: 0.5 },

  statsGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10,
  },
  statCard: {
    flex: 1, minWidth: '44%',
    backgroundColor: '#111', borderRadius: 12, padding: 14,
    gap: 3,
  },
  statValue: { color: GOLD, fontSize: 22, fontWeight: '700' },
  statLabel: { color: MUTED, fontSize: 12 },
  statSub:   { color: MUTED, fontSize: 11 },

  shiftDuration: { color: MUTED, fontSize: 12, marginTop: 4 },

  signOutBtn: {
    marginHorizontal: 16, marginTop: 8, marginBottom: 16,
    borderRadius: 100, borderWidth: 1, borderColor: '#7c1d1d',
    paddingVertical: 14, alignItems: 'center',
  },
  signOutText: { color: '#f87171', fontWeight: '700', fontSize: 14 },

  version: { color: '#333', fontSize: 12, textAlign: 'center' },
});
