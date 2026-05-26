// Orders screen — shows all of today's open orders for this waiter.
// Real-time updates via socket.io.

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../api/client';
import { getSocket } from '../socket';

const GOLD   = '#c9a227';
const BG     = '#0d0d0d';
const CARD   = '#1a1a1a';
const BORDER = '#2a2a2a';
const MUTED  = '#6b7280';

function money(cents) { return `$${(Number(cents) / 100).toFixed(2)}`; }

const STATUS_COLOR = {
  open:   '#22c55e',
  closed: '#6b7280',
  void:   '#f87171',
};

export default function OrdersScreen({ navigation }) {
  const [orders,    setOrders]    = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error,     setError]     = useState(null);

  function loadOrders() {
    setError(null);
    api.get('/api/orders?status=open')
      .then((data) => setOrders(Array.isArray(data) ? data : (data.rows || [])))
      .catch((e) => setError(e.message))
      .finally(() => { setLoading(false); setRefreshing(false); });
  }

  useEffect(() => { loadOrders(); }, []);

  // Real-time
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const refresh = () => loadOrders();
    socket.on('orders:created', refresh);
    socket.on('orders:updated', refresh);
    socket.on('orders:closed',  refresh);
    return () => {
      socket.off('orders:created', refresh);
      socket.off('orders:updated', refresh);
      socket.off('orders:closed',  refresh);
    };
  }, [loadOrders]);

  const onRefresh = () => { setRefreshing(true); loadOrders(); };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={GOLD} size="large" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerSub}>Today's Shift</Text>
        <Text style={styles.headerTitle}>Orders</Text>
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {orders.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyIcon}>📋</Text>
          <Text style={styles.emptyText}>No open orders right now</Text>
          <Text style={styles.emptySub}>Open a tab from the Tables screen</Text>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => String(o.id)}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={GOLD} />
          }
          renderItem={({ item: order }) => (
            <TouchableOpacity
              style={styles.card}
              onPress={() =>
                navigation.navigate('Session', {
                  table: {
                    id:        order.table_id,
                    label:     order.table_label,
                    zone_name: order.zone_name ?? '',
                    status:    'occupied',
                    open_order_id: order.id,
                  },
                })
              }
              activeOpacity={0.8}
            >
              <View style={styles.cardTop}>
                <Text style={styles.tableLabel}>{order.table_label}</Text>
                <View style={[styles.statusPill, { borderColor: (STATUS_COLOR[order.status] ?? MUTED) + '66' }]}>
                  <View style={[styles.statusDot, { backgroundColor: STATUS_COLOR[order.status] ?? MUTED }]} />
                  <Text style={[styles.statusText, { color: STATUS_COLOR[order.status] ?? MUTED }]}>
                    {order.status}
                  </Text>
                </View>
              </View>
              <View style={styles.cardMid}>
                <Text style={styles.orderNum}>Tab #{order.id}</Text>
                <Text style={styles.itemCount}>{order.item_count ?? '?'} items</Text>
              </View>
              <View style={styles.cardBottom}>
                <Text style={styles.openedAt}>
                  {order.opened_at ? new Date(order.opened_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                </Text>
                <Text style={styles.totalAmt}>{money(order.subtotal_cents ?? 0)}</Text>
              </View>
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: BG },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: BG },

  header: { paddingHorizontal: 16, paddingVertical: 14 },
  headerSub:   { color: GOLD, fontSize: 11, letterSpacing: 3, textTransform: 'uppercase' },
  headerTitle: { color: '#fff', fontSize: 22, fontWeight: '700' },

  errorBox: {
    margin: 12, backgroundColor: '#3b0d0d', borderColor: '#7c1d1d',
    borderWidth: 1, borderRadius: 10, padding: 10,
  },
  errorText: { color: '#fca5a5', fontSize: 13 },

  emptyIcon: { fontSize: 40, marginBottom: 14 },
  emptyText: { color: '#e5e7eb', fontSize: 17, fontWeight: '700', marginBottom: 6 },
  emptySub:  { color: MUTED, fontSize: 13 },

  list: { paddingHorizontal: 14, paddingBottom: 20 },

  card: {
    backgroundColor: CARD, borderColor: BORDER, borderWidth: 1,
    borderRadius: 14, padding: 14, marginBottom: 10, gap: 6,
  },
  cardTop: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  tableLabel: { color: '#fff', fontSize: 16, fontWeight: '700' },
  statusPill: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    borderWidth: 1, borderRadius: 100, paddingHorizontal: 8, paddingVertical: 3,
  },
  statusDot:  { width: 6, height: 6, borderRadius: 3 },
  statusText: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase' },

  cardMid: {
    flexDirection: 'row', justifyContent: 'space-between',
  },
  orderNum:   { color: MUTED, fontSize: 13 },
  itemCount:  { color: MUTED, fontSize: 13 },

  cardBottom: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  openedAt: { color: MUTED, fontSize: 12 },
  totalAmt: { color: GOLD, fontSize: 16, fontWeight: '700' },
});
