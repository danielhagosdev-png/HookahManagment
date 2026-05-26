// Login screen — staff picks their name from a list, enters PIN.

import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

const GOLD   = '#c9a227';
const BG     = '#0d0d0d';
const CARD   = '#1a1a1a';
const BORDER = '#2a2a2a';
const MUTED  = '#6b7280';

// ─── PIN pad digit button ─────────────────────────────────────────────────

function PinButton({ label, onPress, danger }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={[styles.pinBtn, danger && styles.pinBtnDanger]}
    >
      <Text style={[styles.pinBtnText, danger && styles.pinBtnTextDanger]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────

export default function LoginScreen() {
  const { login } = useAuth();

  const [staff,     setStaff]     = useState([]);      // all active staff
  const [selected,  setSelected]  = useState(null);    // { id, name }
  const [pin,       setPin]       = useState('');
  const [searching, setSearching] = useState(false);
  const [query,     setQuery]     = useState('');
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState(null);
  const [loadingStaff, setLoadingStaff] = useState(true);

  // Fetch staff list on mount.
  useEffect(() => {
    api.get('/api/staff/active')
      .then((rows) => setStaff(rows))
      .catch((e) => setError(e.message))
      .finally(() => setLoadingStaff(false));
  }, []);

  const filtered = staff.filter((s) =>
    s.name.toLowerCase().includes(query.toLowerCase()),
  );

  const appendPin = (digit) => {
    if (pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    if (next.length === 4 && selected) {
      // small delay so the last dot fills visually before submitting
      setTimeout(() => doLogin(next), 120);
    }
  };
  const backspace = () => setPin((p) => p.slice(0, -1));
  const clearPin  = () => setPin('');

  const doLogin = (pinValue) => {
    const p = pinValue || pin;
    if (!selected || p.length < 4) return;
    setLoading(true);
    setError(null);
    login(selected.id, p)
      .catch((e) => { setError(e.message); setPin(''); })
      .finally(() => setLoading(false));
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerSub}>Staff Portal</Text>
          <Text style={styles.headerTitle}>Shisha Lounge</Text>
        </View>

        {/* Error */}
        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}

        {/* Staff picker */}
        <View style={styles.card}>
          <Text style={styles.label}>Who are you?</Text>

          {loadingStaff ? (
            <ActivityIndicator color={GOLD} />
          ) : selected ? (
            <TouchableOpacity
              style={styles.selectedRow}
              onPress={() => { setSelected(null); setPin(''); setSearching(true); }}
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{selected.name[0].toUpperCase()}</Text>
              </View>
              <View style={styles.flex}>
                <Text style={styles.selectedName}>{selected.name}</Text>
                <Text style={styles.selectedHint}>Tap to change</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>
          ) : (
            <>
              <TextInput
                style={styles.searchInput}
                placeholder="Search your name…"
                placeholderTextColor={MUTED}
                value={query}
                onChangeText={setQuery}
                autoFocus
              />
              {filtered.length === 0 ? (
                <Text style={styles.emptyText}>No staff found</Text>
              ) : (
                <FlatList
                  data={filtered}
                  keyExtractor={(s) => String(s.id)}
                  style={styles.staffList}
                  keyboardShouldPersistTaps="always"
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={styles.staffRow}
                      onPress={() => { setSelected(item); setQuery(''); }}
                    >
                      <View style={styles.avatar}>
                        <Text style={styles.avatarText}>{item.name[0].toUpperCase()}</Text>
                      </View>
                      <View>
                        <Text style={styles.staffName}>{item.name}</Text>
                        <Text style={styles.staffRole}>{item.role}</Text>
                      </View>
                    </TouchableOpacity>
                  )}
                />
              )}
            </>
          )}
        </View>

        {/* PIN pad — only shown after staff is selected */}
        {selected ? (
          <View style={styles.card}>
            <Text style={styles.label}>Enter your PIN</Text>

            {/* Dot display */}
            <View style={styles.dotRow}>
              {[0,1,2,3].map((i) => (
                <View
                  key={i}
                  style={[styles.dot, i < pin.length && styles.dotFilled]}
                />
              ))}
            </View>

            {/* Number grid */}
            <View style={styles.pinGrid}>
              {['1','2','3','4','5','6','7','8','9'].map((d) => (
                <PinButton key={d} label={d} onPress={() => appendPin(d)} />
              ))}
              <PinButton label="C" onPress={clearPin} danger />
              <PinButton label="0" onPress={() => appendPin('0')} />
              <PinButton label="⌫" onPress={backspace} />
            </View>

            <TouchableOpacity
              style={[
                styles.loginBtn,
                (pin.length < 4 || loading) && styles.loginBtnDisabled,
              ]}
              onPress={() => doLogin()}
              disabled={pin.length < 4 || loading}
            >
              {loading ? (
                <ActivityIndicator color="#0d0d0d" />
              ) : (
                <Text style={styles.loginBtnText}>Sign In</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: BG },
  flex:   { flex: 1 },
  header: { alignItems: 'center', paddingVertical: 32 },
  headerSub: {
    color: GOLD, fontSize: 11, letterSpacing: 4, textTransform: 'uppercase', marginBottom: 6,
  },
  headerTitle: { color: '#fff', fontSize: 28, fontWeight: '700' },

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
  label: {
    color: MUTED, fontSize: 11, letterSpacing: 2,
    textTransform: 'uppercase', marginBottom: 12,
  },

  searchInput: {
    backgroundColor: '#111', borderColor: BORDER, borderWidth: 1,
    borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10,
    color: '#fff', fontSize: 15, marginBottom: 8,
  },
  staffList: { maxHeight: 220 },
  staffRow:  {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingVertical: 10, borderBottomColor: BORDER, borderBottomWidth: 1,
  },
  staffName: { color: '#e5e7eb', fontSize: 15 },
  staffRole: { color: MUTED, fontSize: 12, textTransform: 'capitalize' },
  emptyText: { color: MUTED, fontSize: 14, textAlign: 'center', paddingVertical: 20 },

  avatar: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#2a1f0a', borderColor: GOLD, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: GOLD, fontWeight: '700', fontSize: 14 },

  selectedRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  selectedName:  { color: '#fff', fontSize: 16, fontWeight: '600' },
  selectedHint:  { color: MUTED, fontSize: 12 },
  chevron:       { color: MUTED, fontSize: 20 },

  dotRow: {
    flexDirection: 'row', justifyContent: 'center', gap: 10, marginBottom: 20,
  },
  dot: {
    width: 14, height: 14, borderRadius: 7,
    borderWidth: 2, borderColor: BORDER, backgroundColor: 'transparent',
  },
  dotFilled:  { backgroundColor: GOLD, borderColor: GOLD },
  dotSmall:   { width: 10, height: 10, borderRadius: 5 },

  pinGrid: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 10,
    justifyContent: 'center', marginBottom: 16,
  },
  pinBtn: {
    width: 72, height: 56, borderRadius: 12,
    backgroundColor: '#222', borderColor: BORDER, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  pinBtnDanger:      { backgroundColor: '#2a0d0d', borderColor: '#7c1d1d' },
  pinBtnText:        { color: '#e5e7eb', fontSize: 20, fontWeight: '600' },
  pinBtnTextDanger:  { color: '#f87171' },

  loginBtn: {
    backgroundColor: GOLD, borderRadius: 100,
    paddingVertical: 14, alignItems: 'center',
  },
  loginBtnDisabled: { opacity: 0.4 },
  loginBtnText: { color: '#0d0d0d', fontWeight: '700', fontSize: 16 },
});
