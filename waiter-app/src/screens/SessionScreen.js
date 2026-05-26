// Session screen — view or open a tab on a table, add items, close the bill.
// Reached by tapping a table card in HomeScreen.

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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

// ─── Add Item Modal ────────────────────────────────────────────────────────

function AddItemModal({ visible, onClose, onAdd, menu }) {
  const [search,  setSearch]  = useState('');
  const [adding,  setAdding]  = useState(null);   // item id being added
  const [note,    setNote]    = useState('');

  const filtered = menu
    .flatMap((cat) => cat.items.map((it) => ({ ...it, catName: cat.name })))
    .filter((it) => it.name.toLowerCase().includes(search.toLowerCase()));

  const handleAdd = async (item) => {
    setAdding(item.id);
    try {
      await onAdd(item, note.trim() || null);
      setNote('');
    } finally {
      setAdding(null);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <SafeAreaView style={styles.modalSafe}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Add Item</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeBtnText}>Done</Text>
          </TouchableOpacity>
        </View>

        <TextInput
          style={styles.searchInput}
          placeholder="Search menu…"
          placeholderTextColor={MUTED}
          value={search}
          onChangeText={setSearch}
        />

        <TextInput
          style={[styles.searchInput, { marginTop: 0, fontSize: 13 }]}
          placeholder="Note for kitchen (optional)"
          placeholderTextColor={MUTED}
          value={note}
          onChangeText={setNote}
        />

        <FlatList
          data={filtered}
          keyExtractor={(it) => String(it.id)}
          keyboardShouldPersistTaps="always"
          contentContainerStyle={{ paddingBottom: 30 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.menuRow}
              onPress={() => handleAdd(item)}
              disabled={adding === item.id}
            >
              <View style={styles.flex}>
                <Text style={styles.menuName}>{item.name}</Text>
                <Text style={styles.menuCat}>{item.catName}</Text>
              </View>
              <View style={styles.menuRight}>
                <Text style={styles.menuPrice}>{money(item.price_cents)}</Text>
                {adding === item.id ? (
                  <ActivityIndicator size="small" color={GOLD} />
                ) : (
                  <Text style={styles.addBtn}>＋</Text>
                )}
              </View>
            </TouchableOpacity>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}

// ─── Main ────────────────────────────────────────────────────────────────

export default function SessionScreen({ route, navigation }) {
  const { table } = route.params;

  const [order,       setOrder]       = useState(null);    // current open order
  const [menu,        setMenu]        = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [showAdd,     setShowAdd]     = useState(false);
  const [closing,     setClosing]     = useState(false);
  const [error,       setError]       = useState(null);

  // ── Load current order + menu ────────────────────────────────────────────

  function loadOrder() {
    setError(null);
    api.get('/api/menu')
      .then((menuData) => {
        setMenu(menuData);
        return api.get('/api/tables/' + table.id + '/active-session');
      })
      .then((session) => api.get('/api/orders/' + session.id))
      .then((o) => setOrder(o))
      .catch((e) => {
        if (e.status === 404) { setOrder(null); }
        else { setError(e.message); }
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => { loadOrder(); }, [table.id]);

  // ── Real-time updates ────────────────────────────────────────────────────

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleOrderUpdate = ({ order: updated }) => {
      if (updated && order && updated.id === order.id) {
        setOrder(updated);
      }
    };

    socket.on('orders:updated', handleOrderUpdate);
    return () => socket.off('orders:updated', handleOrderUpdate);
  }, [order]);

  // ── Open a new tab ────────────────────────────────────────────────────────

  const openTab = async () => {
    try {
      setError(null);
      const o = await api.post('/api/orders', { table_id: table.id });
      setOrder(o);
    } catch (e) {
      setError(e.message);
    }
  };

  // ── Add item to order ─────────────────────────────────────────────────────

  const addItem = async (item, notes) => {
    if (!order) return;
    try {
      const updated = await api.post(`/api/orders/${order.id}/items`, {
        menu_item_id: item.id,
        quantity: 1,
        notes: notes || undefined,
      });
      setOrder(updated);
    } catch (e) {
      setError(e.message);
    }
  };

  // ── Void / update item ────────────────────────────────────────────────────

  const voidItem = (itemId) => {
    Alert.alert('Remove item?', 'This will void the item from the order.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Void', style: 'destructive',
        onPress: async () => {
          try {
            const updated = await api.patch(`/api/orders/items/${itemId}`, {
              status: 'voided',
            });
            setOrder(updated);
          } catch (e) {
            setError(e.message);
          }
        },
      },
    ]);
  };

  // ── Close tab ─────────────────────────────────────────────────────────────

  const closeTab = () => {
    if (!order) return;
    const total = money(order.total_cents ?? order.subtotal_cents ?? 0);
    Alert.alert(
      'Close Tab?',
      `This will mark the tab as paid.\nTotal: ${total}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Close & Collect', style: 'default',
          onPress: async () => {
            setClosing(true);
            try {
              await api.post(`/api/orders/${order.id}/close`, { payment_method: 'cash' });
              navigation.goBack();
            } catch (e) {
              setError(e.message);
            } finally {
              setClosing(false);
            }
          },
        },
      ],
    );
  };

  // ── Render ────────────────────────────────────────────────────────────────

  const subtotal = order?.items
    ?.filter((i) => i.status !== 'voided')
    ?.reduce((s, i) => s + Number(i.unit_price_cents) * Number(i.quantity), 0) ?? 0;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={GOLD} size="large" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>‹ Back</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>{table.label}</Text>
          <Text style={styles.headerSub}>{table.zone_name || 'Table'}</Text>
        </View>
        <View style={{ width: 60 }} />
      </View>

      {/* Error */}
      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {!order ? (
        /* ── No open tab — offer to open one ─── */
        <View style={styles.center}>
          <Text style={styles.noTabIcon}>🪔</Text>
          <Text style={styles.noTabText}>No open tab on {table.label}</Text>
          <Text style={styles.noTabSub}>Tap below to open a tab for this table</Text>
          <TouchableOpacity style={styles.openTabBtn} onPress={openTab}>
            <Text style={styles.openTabBtnText}>Open Tab</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {/* Order items list */}
          <ScrollView contentContainerStyle={styles.itemsList}>
            <View style={styles.orderMeta}>
              <Text style={styles.orderMetaText}>
                Tab #{order.id} · {order.items?.length || 0} items
              </Text>
            </View>

            {(!order.items || order.items.length === 0) ? (
              <View style={styles.emptyItems}>
                <Text style={styles.emptyItemsText}>No items yet — tap Add Item ↓</Text>
              </View>
            ) : (
              order.items.map((item) => (
                <View
                  key={item.id}
                  style={[styles.itemRow, item.status === 'voided' && styles.itemRowVoided]}
                >
                  <View style={styles.flex}>
                    <Text style={[styles.itemName, item.status === 'voided' && styles.strikethrough]}>
                      {item.name_snapshot}
                    </Text>
                    {item.notes ? <Text style={styles.itemNote}>{item.notes}</Text> : null}
                    <Text style={styles.itemStatus}>{item.status}</Text>
                  </View>
                  <View style={styles.itemRight}>
                    <Text style={styles.itemQty}>×{item.quantity}</Text>
                    <Text style={styles.itemPrice}>{money(item.unit_price_cents * item.quantity)}</Text>
                    {item.status !== 'voided' ? (
                      <TouchableOpacity
                        onPress={() => voidItem(item.id)}
                        style={styles.voidBtn}
                      >
                        <Text style={styles.voidBtnText}>✕</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              ))
            )}
          </ScrollView>

          {/* Footer bar */}
          <View style={styles.footer}>
            <View style={styles.footerTotal}>
              <Text style={styles.footerTotalLabel}>Subtotal</Text>
              <Text style={styles.footerTotalAmount}>{money(subtotal)}</Text>
            </View>
            <View style={styles.footerBtns}>
              <TouchableOpacity
                style={styles.addItemBtn}
                onPress={() => setShowAdd(true)}
              >
                <Text style={styles.addItemBtnText}>＋ Add Item</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.closeTabBtn, closing && styles.btnDisabled]}
                onPress={closeTab}
                disabled={closing}
              >
                {closing
                  ? <ActivityIndicator color="#0d0d0d" size="small" />
                  : <Text style={styles.closeTabBtnText}>Close Tab</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </>
      )}

      {/* Add item modal */}
      <AddItemModal
        visible={showAdd}
        onClose={() => setShowAdd(false)}
        onAdd={addItem}
        menu={menu}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: BG },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: BG },
  flex:   { flex: 1 },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomColor: BORDER, borderBottomWidth: 1,
  },
  backBtn:       { padding: 4 },
  backBtnText:   { color: GOLD, fontSize: 17 },
  headerCenter:  { alignItems: 'center' },
  headerTitle:   { color: '#fff', fontSize: 18, fontWeight: '700' },
  headerSub:     { color: MUTED, fontSize: 12 },

  errorBox: {
    margin: 12, backgroundColor: '#3b0d0d', borderColor: '#7c1d1d',
    borderWidth: 1, borderRadius: 10, padding: 10,
  },
  errorText: { color: '#fca5a5', fontSize: 13 },

  noTabIcon: { fontSize: 48, marginBottom: 16 },
  noTabText: { color: '#fff', fontSize: 18, fontWeight: '700', marginBottom: 6 },
  noTabSub:  { color: MUTED, fontSize: 14, textAlign: 'center', marginBottom: 24, paddingHorizontal: 40 },
  openTabBtn: {
    backgroundColor: GOLD, borderRadius: 100,
    paddingHorizontal: 32, paddingVertical: 14,
  },
  openTabBtnText: { color: '#0d0d0d', fontWeight: '700', fontSize: 15 },

  orderMeta: { paddingHorizontal: 16, paddingVertical: 10 },
  orderMetaText: { color: MUTED, fontSize: 12, letterSpacing: 1 },

  itemsList: { paddingBottom: 20 },
  emptyItems: { padding: 32, alignItems: 'center' },
  emptyItemsText: { color: MUTED, fontSize: 14 },

  itemRow: {
    flexDirection: 'row', alignItems: 'flex-start',
    marginHorizontal: 12, marginBottom: 6,
    backgroundColor: CARD, borderColor: BORDER, borderWidth: 1,
    borderRadius: 12, padding: 12, gap: 10,
  },
  itemRowVoided: { opacity: 0.4 },
  itemName:      { color: '#e5e7eb', fontSize: 14, fontWeight: '600', flex: 1 },
  strikethrough: { textDecorationLine: 'line-through' },
  itemNote:      { color: MUTED, fontSize: 12, marginTop: 2 },
  itemStatus: {
    color: MUTED, fontSize: 11, textTransform: 'capitalize', marginTop: 4,
  },
  itemRight:  { alignItems: 'flex-end', gap: 4 },
  itemQty:    { color: MUTED, fontSize: 12 },
  itemPrice:  { color: GOLD, fontWeight: '700', fontSize: 14 },
  voidBtn:    {
    backgroundColor: '#2a0d0d', borderRadius: 6,
    paddingHorizontal: 8, paddingVertical: 3,
  },
  voidBtnText: { color: '#f87171', fontSize: 13, fontWeight: '700' },

  footer: {
    borderTopColor: BORDER, borderTopWidth: 1,
    backgroundColor: CARD, padding: 14, gap: 10,
  },
  footerTotal: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  footerTotalLabel:  { color: MUTED, fontSize: 13 },
  footerTotalAmount: { color: '#fff', fontSize: 20, fontWeight: '700' },
  footerBtns: { flexDirection: 'row', gap: 10 },
  addItemBtn: {
    flex: 1, borderRadius: 100, borderWidth: 1, borderColor: GOLD,
    paddingVertical: 13, alignItems: 'center',
  },
  addItemBtnText: { color: GOLD, fontWeight: '700', fontSize: 14 },
  closeTabBtn: {
    flex: 1, borderRadius: 100,
    backgroundColor: GOLD, paddingVertical: 13, alignItems: 'center',
  },
  closeTabBtnText: { color: '#0d0d0d', fontWeight: '700', fontSize: 14 },
  btnDisabled: { opacity: 0.5 },

  // ── Modal ────────────────────────────────────────────────────────────────
  modalSafe:    { flex: 1, backgroundColor: BG },
  modalHeader:  {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomColor: BORDER, borderBottomWidth: 1,
  },
  modalTitle:   { color: '#fff', fontSize: 18, fontWeight: '700' },
  closeBtn:     { paddingHorizontal: 4 },
  closeBtnText: { color: GOLD, fontSize: 15, fontWeight: '600' },

  searchInput: {
    margin: 12, backgroundColor: '#111', borderColor: BORDER,
    borderWidth: 1, borderRadius: 10, paddingHorizontal: 14,
    paddingVertical: 10, color: '#fff', fontSize: 15,
  },

  menuRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomColor: BORDER, borderBottomWidth: 1,
  },
  menuName:  { color: '#e5e7eb', fontSize: 14, fontWeight: '600' },
  menuCat:   { color: MUTED, fontSize: 12, marginTop: 2 },
  menuRight: { alignItems: 'flex-end', gap: 4 },
  menuPrice: { color: GOLD, fontWeight: '700', fontSize: 14 },
  addBtn:    { color: GOLD, fontSize: 22, lineHeight: 26 },
});
