import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, FlatList, BackHandler,
  ActivityIndicator, Alert, StyleSheet, KeyboardAvoidingView, Platform, RefreshControl,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { API_URL } from './config';

const C = { green: '#0F5C4D', mint: '#EAF3EF', ink: '#1B2B27', mute: '#6B7C77', line: '#D5E2DD', amber: '#E8A317', red: '#B3392F', white: '#fff' };
const POLI = ['Umum', 'Gigi', 'KIA', 'Anak', 'Lansia'];
const STATUS = ['Menunggu', 'Dipanggil', 'Selesai', 'Batal'];
const STATUS_COLOR = { Menunggu: C.amber, Dipanggil: C.green, Selesai: C.mute, Batal: C.red };

async function api(path, opts = {}, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(API_URL + path, {
    ...opts, headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = new Error(data.error || 'Terjadi kesalahan pada server');
    e.status = res.status;
    throw e;
  }
  return data;
}

const empty = { nama: '', nik: '', tglLahir: '', jk: '', alamat: '', noHp: '', poli: 'Umum', penjamin: 'Umum', keluhan: '' };
const emptyExam = { tensi: '', suhu: '', berat: '', diagnosa: '', tindakan: '', resep: '' };

/* ---------- komponen kecil ---------- */
function Chips({ options, value, onChange, labels }) {
  return (
    <View style={s.chips}>
      {options.map((o) => (
        <TouchableOpacity key={o} onPress={() => onChange(o)} style={[s.chip, value === o && s.chipOn]}>
          <Text style={[s.chipTxt, value === o && { color: C.white }]}>{labels?.[o] || o}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

function Field({ label, ...p }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput style={s.input} placeholderTextColor="#9AA9A4" {...p} />
    </View>
  );
}

function Info({ k, v }) {
  return (
    <View style={s.infoRow}>
      <Text style={s.infoK}>{k}</Text>
      <Text style={s.infoV}>{v || '-'}</Text>
    </View>
  );
}

function Button({ label, onPress, busy, kind }) {
  return (
    <TouchableOpacity
      style={[s.btn, kind === 'ghost' && s.btnGhost, busy && { opacity: 0.6 }]}
      onPress={onPress} disabled={busy}
    >
      {busy ? <ActivityIndicator color={kind === 'ghost' ? C.green : C.white} />
        : <Text style={[s.btnTxt, kind === 'ghost' && { color: C.green }]}>{label}</Text>}
    </TouchableOpacity>
  );
}

/* ---------- Login ---------- */
function Login({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      const r = await api('/api/login', { method: 'POST', body: { username, password } });
      onLogin(r);
    } catch (e) { Alert.alert('Login gagal', e.message); }
    setBusy(false);
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
      <Text style={s.h2}>Masuk sebagai petugas</Text>
      <Text style={[s.mute, { marginBottom: 18 }]}>Login diperlukan untuk melihat antrian, statistik, dan data pasien.</Text>
      <Field label="Username" value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" />
      <Button label="Masuk" onPress={submit} busy={busy} />
    </ScrollView>
  );
}

/* ---------- Pendaftaran (terbuka untuk semua) ---------- */
function Register({ call, onDone }) {
  const [f, setF] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [ticket, setTicket] = useState(null);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  const submit = async () => {
    setBusy(true);
    try {
      const p = await call('/api/patients', { method: 'POST', body: f });
      setTicket(p); setF(empty); onDone?.();
    } catch (e) { Alert.alert('Pendaftaran belum berhasil', e.message); }
    setBusy(false);
  };

  if (ticket) {
    return (
      <View style={s.ticketWrap}>
        <Text style={s.ticketHead}>Pendaftaran berhasil</Text>
        <View style={s.ticket}>
          <Text style={s.ticketPoli}>Poli {ticket.poli}</Text>
          <Text style={s.ticketNo}>{ticket.noAntrian}</Text>
          <Text style={s.ticketName}>{ticket.nama}</Text>
          <Text style={s.mute}>{ticket.penjamin} · {ticket.tanggalDaftar}</Text>
        </View>
        <Text style={[s.mute, { textAlign: 'center', marginVertical: 14 }]}>Tunjukkan nomor ini ke petugas pendaftaran.</Text>
        <Button label="Daftarkan pasien lain" onPress={() => setTicket(null)} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <Field label="Nama lengkap" value={f.nama} onChangeText={set('nama')} placeholder="Sesuai KTP" />
        <Field label="NIK (16 digit)" value={f.nik} onChangeText={set('nik')} keyboardType="number-pad" maxLength={16} />
        <Field label="Tanggal lahir" value={f.tglLahir} onChangeText={set('tglLahir')} placeholder="YYYY-MM-DD, contoh 1990-05-21" maxLength={10} />
        <Text style={s.label}>Jenis kelamin</Text>
        <Chips options={['L', 'P']} labels={{ L: 'Laki-laki', P: 'Perempuan' }} value={f.jk} onChange={set('jk')} />
        <Field label="No. HP" value={f.noHp} onChangeText={set('noHp')} keyboardType="phone-pad" placeholder="08123456789" />
        <Field label="Alamat" value={f.alamat} onChangeText={set('alamat')} multiline />
        <Text style={s.label}>Poli tujuan</Text>
        <Chips options={POLI} value={f.poli} onChange={set('poli')} />
        <Text style={s.label}>Penjamin</Text>
        <Chips options={['Umum', 'BPJS']} value={f.penjamin} onChange={set('penjamin')} />
        <Field label="Keluhan" value={f.keluhan} onChangeText={set('keluhan')} multiline placeholder="Ceritakan singkat keluhan Anda" />
        <Button label="Daftar sekarang" onPress={submit} busy={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/* ---------- Dashboard ---------- */
function Dashboard({ call, refreshKey }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try { setErr(''); setD(await call('/api/stats')); }
    catch (e) { setErr(e.message); }
    setRefreshing(false);
  }, [call]);

  useEffect(() => { load(); }, [load, refreshKey]);

  if (err) return <Text style={s.err}>{err}</Text>;
  if (!d) return <ActivityIndicator style={{ marginTop: 40 }} color={C.green} />;

  const maxPoli = Math.max(1, ...Object.values(d.perPoli));
  const max7 = Math.max(1, ...d.tujuhHari.map((x) => x.jumlah));

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
    >
      <View style={s.statRow}>
        {[['Hari ini', d.hariIni], ['Total kunjungan', d.totalKunjungan], ['Pasien unik', d.pasienUnik]].map(([k, v]) => (
          <View key={k} style={s.stat}>
            <Text style={s.statNo}>{v}</Text>
            <Text style={s.mute}>{k}</Text>
          </View>
        ))}
      </View>

      <View style={s.card}>
        <Text style={s.h3}>Pasien hari ini per poli</Text>
        {POLI.map((p) => (
          <View key={p} style={s.barRow}>
            <Text style={s.barLabel}>{p}</Text>
            <View style={s.barTrack}>
              <View style={[s.barFill, { width: `${(d.perPoli[p] / maxPoli) * 100}%` }]} />
            </View>
            <Text style={s.barVal}>{d.perPoli[p]}</Text>
          </View>
        ))}
      </View>

      <View style={s.card}>
        <Text style={s.h3}>Status antrian hari ini</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
          {STATUS.map((x) => (
            <Text key={x} style={[s.badge, { backgroundColor: STATUS_COLOR[x] }]}>{x}: {d.perStatus[x]}</Text>
          ))}
        </View>
      </View>

      <View style={s.card}>
        <Text style={s.h3}>Kunjungan 7 hari terakhir</Text>
        <View style={s.chart}>
          {d.tujuhHari.map((x) => (
            <View key={x.tanggal} style={s.col}>
              <Text style={s.barVal}>{x.jumlah}</Text>
              <View style={[s.colBar, { height: 6 + (x.jumlah / max7) * 80 }]} />
              <Text style={s.mute}>{x.tanggal.slice(8)}</Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

/* ---------- Antrian hari ini ---------- */
function Queue({ call, user, refreshKey, onOpen }) {
  const [list, setList] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    try {
      setErr('');
      setList(await call(`/api/patients?tanggal=today&q=${encodeURIComponent(q)}`));
    } catch (e) { setErr(e.status ? e.message : 'Tidak bisa terhubung ke server. Periksa alamat API di config.js.'); }
    setLoading(false);
  }, [q, call]);

  useEffect(() => { load(); }, [load, refreshKey]);

  const setStatus = async (id, status) => {
    try { await call(`/api/patients/${id}/status`, { method: 'PATCH', body: { status } }); load(); }
    catch (e) { Alert.alert('Gagal', e.message); }
  };
  const remove = (p) => Alert.alert('Hapus data?', `${p.nama} (${p.noAntrian}) akan dihapus.`, [
    { text: 'Batal', style: 'cancel' },
    {
      text: 'Hapus', style: 'destructive',
      onPress: async () => {
        try { await call(`/api/patients/${p.id}`, { method: 'DELETE' }); load(); }
        catch (e) { Alert.alert('Gagal', e.message); }
      },
    },
  ]);

  return (
    <View style={{ flex: 1 }}>
      <TextInput style={[s.input, { margin: 16, marginBottom: 6 }]} placeholder="Cari nama, NIK, atau nomor antrian" value={q} onChangeText={setQ} />
      {err ? <Text style={s.err}>{err}</Text> : null}
      {loading ? <ActivityIndicator style={{ marginTop: 40 }} color={C.green} /> : (
        <FlatList
          data={list} keyExtractor={(p) => String(p.id)}
          refreshControl={<RefreshControl refreshing={false} onRefresh={load} />}
          contentContainerStyle={{ padding: 16, paddingTop: 6 }}
          ListEmptyComponent={<Text style={[s.mute, { textAlign: 'center', marginTop: 40 }]}>Belum ada pasien terdaftar hari ini.{'\n'}Buka tab Daftar untuk menambahkan.</Text>}
          renderItem={({ item: p }) => (
            <View style={s.card}>
              <TouchableOpacity style={s.row} onPress={() => onOpen(p.id)}>
                <Text style={s.no}>{p.noAntrian}</Text>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={s.name}>{p.nama}</Text>
                  <Text style={s.mute}>Poli {p.poli} · {p.penjamin}</Text>
                </View>
                <Text style={[s.badge, { backgroundColor: STATUS_COLOR[p.status] }]}>{p.status}</Text>
              </TouchableOpacity>
              {p.keluhan ? <Text style={[s.mute, { marginTop: 8 }]}>Keluhan: {p.keluhan}</Text> : null}
              <View style={[s.row, { marginTop: 10, flexWrap: 'wrap' }]}>
                <TouchableOpacity style={[s.mini, { backgroundColor: C.green }]} onPress={() => onOpen(p.id)}>
                  <Text style={[s.miniTxt, { color: C.white }]}>Detail</Text>
                </TouchableOpacity>
                {STATUS.filter((x) => x !== p.status).map((x) => (
                  <TouchableOpacity key={x} style={s.mini} onPress={() => setStatus(p.id, x)}><Text style={s.miniTxt}>{x}</Text></TouchableOpacity>
                ))}
                {user.role === 'admin' && (
                  <TouchableOpacity style={[s.mini, { borderColor: C.red }]} onPress={() => remove(p)}>
                    <Text style={[s.miniTxt, { color: C.red }]}>Hapus</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

/* ---------- Detail pasien: info, edit, pemeriksaan, riwayat ---------- */
function Detail({ id, call, onBack, onChanged, onOpen }) {
  const [p, setP] = useState(null);
  const [err, setErr] = useState('');
  const [mode, setMode] = useState('info'); // info | edit | exam
  const [f, setF] = useState(empty);
  const [x, setX] = useState(emptyExam);
  const [selesai, setSelesai] = useState('Simpan saja');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setErr('');
      const r = await call(`/api/patients/${id}`);
      setP(r);
      setF({ nama: r.nama, nik: r.nik, tglLahir: r.tglLahir, jk: r.jk, alamat: r.alamat, noHp: r.noHp, penjamin: r.penjamin, keluhan: r.keluhan });
      setX({ ...emptyExam, ...(r.pemeriksaan || {}) });
    } catch (e) { setErr(e.message); }
  }, [id, call]);

  useEffect(() => { setMode('info'); setP(null); load(); }, [load]);

  const setFld = (k) => (v) => setF((o) => ({ ...o, [k]: v }));
  const setExam = (k) => (v) => setX((o) => ({ ...o, [k]: v }));

  const saveEdit = async () => {
    setBusy(true);
    try {
      await call(`/api/patients/${id}`, { method: 'PUT', body: f });
      await load(); onChanged?.(); setMode('info');
    } catch (e) { Alert.alert('Data belum tersimpan', e.message); }
    setBusy(false);
  };

  const saveExam = async () => {
    setBusy(true);
    try {
      await call(`/api/patients/${id}/exam`, { method: 'PATCH', body: { ...x, selesai: selesai === 'Simpan & selesai' } });
      await load(); onChanged?.(); setMode('info');
    } catch (e) { Alert.alert('Catatan belum tersimpan', e.message); }
    setBusy(false);
  };

  const back = (
    <TouchableOpacity onPress={onBack} style={{ paddingVertical: 6 }}>
      <Text style={{ color: C.green, fontWeight: '700', fontSize: 15 }}>‹ Kembali</Text>
    </TouchableOpacity>
  );

  if (err) return <View style={{ padding: 16 }}>{back}<Text style={s.err}>{err}</Text></View>;
  if (!p) return <View style={{ padding: 16 }}>{back}<ActivityIndicator style={{ marginTop: 40 }} color={C.green} /></View>;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        {back}
        <View style={[s.card, { marginTop: 8 }]}>
          <View style={s.row}>
            <Text style={s.no}>{p.noAntrian}</Text>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={s.name}>{p.nama}</Text>
              <Text style={s.mute}>Poli {p.poli} · {p.tanggalDaftar}</Text>
            </View>
            <Text style={[s.badge, { backgroundColor: STATUS_COLOR[p.status] }]}>{p.status}</Text>
          </View>
        </View>

        {mode === 'info' && (
          <>
            <View style={s.card}>
              <Text style={s.h3}>Data pasien</Text>
              <Info k="NIK" v={p.nik} />
              <Info k="Tanggal lahir" v={p.tglLahir} />
              <Info k="Jenis kelamin" v={p.jk === 'L' ? 'Laki-laki' : 'Perempuan'} />
              <Info k="No. HP" v={p.noHp} />
              <Info k="Alamat" v={p.alamat} />
              <Info k="Penjamin" v={p.penjamin} />
              <Info k="Keluhan" v={p.keluhan} />
            </View>

            <View style={s.card}>
              <Text style={s.h3}>Catatan pemeriksaan</Text>
              {p.pemeriksaan ? (
                <>
                  <Info k="Tensi" v={p.pemeriksaan.tensi} />
                  <Info k="Suhu" v={p.pemeriksaan.suhu} />
                  <Info k="Berat badan" v={p.pemeriksaan.berat} />
                  <Info k="Diagnosa" v={p.pemeriksaan.diagnosa} />
                  <Info k="Tindakan" v={p.pemeriksaan.tindakan} />
                  <Info k="Resep" v={p.pemeriksaan.resep} />
                  <Text style={[s.mute, { marginTop: 8 }]}>Oleh {p.pemeriksaan.petugas} · {new Date(p.pemeriksaan.waktu).toLocaleString('id-ID')}</Text>
                </>
              ) : <Text style={s.mute}>Belum ada catatan pemeriksaan untuk kunjungan ini.</Text>}
            </View>

            <Button label={p.pemeriksaan ? 'Ubah catatan pemeriksaan' : 'Isi catatan pemeriksaan'} onPress={() => setMode('exam')} />
            <View style={{ height: 8 }} />
            <Button label="Edit data pasien" kind="ghost" onPress={() => setMode('edit')} />

            <View style={[s.card, { marginTop: 18 }]}>
              <Text style={s.h3}>Riwayat kunjungan ({p.riwayat.length})</Text>
              {p.riwayat.map((r) => (
                <TouchableOpacity key={r.id} style={s.hist} disabled={r.id === p.id} onPress={() => onOpen(r.id)}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.name}>{r.tanggalDaftar} · {r.poli}{r.id === p.id ? ' (kunjungan ini)' : ''}</Text>
                    <Text style={s.mute}>Diagnosa: {r.pemeriksaan?.diagnosa || 'belum diperiksa'}</Text>
                  </View>
                  <Text style={[s.badge, { backgroundColor: STATUS_COLOR[r.status] }]}>{r.status}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {mode === 'edit' && (
          <View style={{ marginTop: 14 }}>
            <Text style={s.h3}>Edit data pasien</Text>
            <Text style={[s.mute, { marginBottom: 12 }]}>Perubahan identitas berlaku untuk semua riwayat kunjungan pasien ini.</Text>
            <Field label="Nama lengkap" value={f.nama} onChangeText={setFld('nama')} />
            <Field label="NIK (16 digit)" value={f.nik} onChangeText={setFld('nik')} keyboardType="number-pad" maxLength={16} />
            <Field label="Tanggal lahir" value={f.tglLahir} onChangeText={setFld('tglLahir')} placeholder="YYYY-MM-DD" maxLength={10} />
            <Text style={s.label}>Jenis kelamin</Text>
            <Chips options={['L', 'P']} labels={{ L: 'Laki-laki', P: 'Perempuan' }} value={f.jk} onChange={setFld('jk')} />
            <Field label="No. HP" value={f.noHp} onChangeText={setFld('noHp')} keyboardType="phone-pad" />
            <Field label="Alamat" value={f.alamat} onChangeText={setFld('alamat')} multiline />
            <Text style={s.label}>Penjamin</Text>
            <Chips options={['Umum', 'BPJS']} value={f.penjamin} onChange={setFld('penjamin')} />
            <Field label="Keluhan (kunjungan ini)" value={f.keluhan} onChangeText={setFld('keluhan')} multiline />
            <Button label="Simpan perubahan" onPress={saveEdit} busy={busy} />
            <View style={{ height: 8 }} />
            <Button label="Batal" kind="ghost" onPress={() => { setMode('info'); load(); }} />
          </View>
        )}

        {mode === 'exam' && (
          <View style={{ marginTop: 14 }}>
            <Text style={s.h3}>Catatan pemeriksaan</Text>
            <View style={{ height: 10 }} />
            <Field label="Tensi" value={x.tensi} onChangeText={setExam('tensi')} placeholder="contoh 120/80" />
            <Field label="Suhu (°C)" value={x.suhu} onChangeText={setExam('suhu')} keyboardType="decimal-pad" placeholder="contoh 36.8" />
            <Field label="Berat badan (kg)" value={x.berat} onChangeText={setExam('berat')} keyboardType="decimal-pad" />
            <Field label="Diagnosa (wajib)" value={x.diagnosa} onChangeText={setExam('diagnosa')} multiline />
            <Field label="Tindakan" value={x.tindakan} onChangeText={setExam('tindakan')} multiline />
            <Field label="Resep" value={x.resep} onChangeText={setExam('resep')} multiline />
            <Text style={s.label}>Setelah disimpan</Text>
            <Chips options={['Simpan saja', 'Simpan & selesai']} value={selesai} onChange={setSelesai} />
            <Button label="Simpan catatan" onPress={saveExam} busy={busy} />
            <View style={{ height: 8 }} />
            <Button label="Batal" kind="ghost" onPress={() => setMode('info')} />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/* ---------- App ---------- */
export default function App() {
  const [auth, setAuth] = useState(null); // { token, username, role, nama }
  const [tab, setTab] = useState('daftar');
  const [key, setKey] = useState(0);
  const [detailId, setDetailId] = useState(null);
  const bump = () => setKey((k) => k + 1);

  const call = useCallback(async (path, opts) => {
    try { return await api(path, opts, auth?.token); }
    catch (e) {
      if (e.status === 401 && auth) { setAuth(null); setDetailId(null); setTab('login'); }
      throw e;
    }
  }, [auth]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (detailId) { setDetailId(null); return true; }
      return false;
    });
    return () => sub.remove();
  }, [detailId]);

  const login = (r) => { setAuth(r); setTab('dashboard'); };
  const logout = () => { setAuth(null); setDetailId(null); setTab('daftar'); };

  const tabs = auth
    ? [['dashboard', 'Dashboard'], ['antrian', 'Antrian'], ['daftar', 'Daftar']]
    : [['daftar', 'Daftar'], ['login', 'Login petugas']];

  let body;
  if (auth && detailId) {
    body = <Detail id={detailId} call={call} onBack={() => setDetailId(null)} onChanged={bump} onOpen={setDetailId} />;
  } else if (tab === 'login' && !auth) {
    body = <Login onLogin={login} />;
  } else if (tab === 'dashboard' && auth) {
    body = <Dashboard call={call} refreshKey={key} />;
  } else if (tab === 'antrian' && auth) {
    body = <Queue call={call} user={auth} refreshKey={key} onOpen={setDetailId} />;
  } else {
    body = <Register call={call} onDone={bump} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.mint }}>
      <StatusBar style="light" />
      <View style={s.header}>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Pendaftaran Pasien</Text>
          <Text style={s.sub}>{auth ? `${auth.nama} · ${auth.role}` : 'Puskesmas'}</Text>
        </View>
        {auth && (
          <TouchableOpacity onPress={() => Alert.alert('Keluar?', 'Anda harus login lagi untuk membuka data pasien.', [
            { text: 'Batal', style: 'cancel' }, { text: 'Keluar', onPress: logout },
          ])}>
            <Text style={s.logout}>Keluar</Text>
          </TouchableOpacity>
        )}
      </View>
      <View style={{ flex: 1 }}>{body}</View>
      {!detailId && (
        <View style={s.tabs}>
          {tabs.map(([k, l]) => (
            <TouchableOpacity key={k} style={[s.tab, tab === k && s.tabOn]} onPress={() => setTab(k)}>
              <Text style={[s.tabTxt, tab === k && { color: C.green, fontWeight: '700' }]}>{l}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: C.green, paddingTop: 54, paddingBottom: 18, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'flex-end' },
  title: { color: C.white, fontSize: 24, fontWeight: '700' },
  sub: { color: '#BFE0D6', fontSize: 14, marginTop: 2 },
  logout: { color: C.white, fontWeight: '700', fontSize: 14, borderWidth: 1, borderColor: '#BFE0D6', borderRadius: 8, paddingVertical: 6, paddingHorizontal: 12 },
  h2: { fontSize: 20, fontWeight: '700', color: C.ink, marginBottom: 4 },
  h3: { fontSize: 16, fontWeight: '700', color: C.ink, marginBottom: 6 },
  label: { color: C.ink, fontWeight: '600', marginBottom: 6, fontSize: 14 },
  input: { backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12, fontSize: 15, color: C.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  chip: { paddingVertical: 9, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1, borderColor: C.line, backgroundColor: C.white },
  chipOn: { backgroundColor: C.green, borderColor: C.green },
  chipTxt: { color: C.ink, fontSize: 14 },
  btn: { backgroundColor: C.green, padding: 15, borderRadius: 12, alignItems: 'center', marginTop: 6, borderWidth: 1, borderColor: C.green },
  btnGhost: { backgroundColor: C.white },
  btnTxt: { color: C.white, fontWeight: '700', fontSize: 16 },
  tabs: { flexDirection: 'row', backgroundColor: C.white, borderTopWidth: 1, borderColor: C.line, paddingBottom: 12 },
  tab: { flex: 1, padding: 14, alignItems: 'center', borderTopWidth: 3, borderTopColor: 'transparent' },
  tabOn: { borderTopColor: C.green },
  tabTxt: { color: C.mute, fontSize: 15 },
  card: { backgroundColor: C.white, borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: C.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  no: { fontSize: 22, fontWeight: '800', color: C.green, minWidth: 64 },
  name: { fontSize: 16, fontWeight: '700', color: C.ink },
  mute: { color: C.mute, fontSize: 13 },
  badge: { color: C.white, fontSize: 12, fontWeight: '700', paddingVertical: 4, paddingHorizontal: 10, borderRadius: 12, overflow: 'hidden' },
  mini: { borderWidth: 1, borderColor: C.green, borderRadius: 8, paddingVertical: 6, paddingHorizontal: 10, marginRight: 6, marginTop: 4 },
  miniTxt: { color: C.green, fontSize: 13, fontWeight: '600' },
  err: { color: C.red, marginHorizontal: 16, marginTop: 6 },
  infoRow: { flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.mint },
  infoK: { width: 110, color: C.mute, fontSize: 14 },
  infoV: { flex: 1, color: C.ink, fontSize: 14 },
  hist: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.mint },
  statRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  stat: { flex: 1, backgroundColor: C.white, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: C.line },
  statNo: { fontSize: 30, fontWeight: '800', color: C.green },
  barRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  barLabel: { width: 56, color: C.ink, fontSize: 14 },
  barTrack: { flex: 1, height: 14, backgroundColor: C.mint, borderRadius: 7, overflow: 'hidden' },
  barFill: { height: 14, backgroundColor: C.green, borderRadius: 7 },
  barVal: { width: 28, textAlign: 'right', color: C.ink, fontWeight: '700', fontSize: 13 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 12, height: 130 },
  col: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  colBar: { width: 22, backgroundColor: C.green, borderRadius: 5, marginVertical: 4 },
  ticketWrap: { flex: 1, padding: 24, justifyContent: 'center' },
  ticketHead: { fontSize: 20, fontWeight: '700', color: C.ink, textAlign: 'center', marginBottom: 16 },
  ticket: { backgroundColor: C.white, borderRadius: 16, padding: 24, alignItems: 'center', borderWidth: 2, borderColor: C.green, borderStyle: 'dashed' },
  ticketPoli: { color: C.mute, fontSize: 15 },
  ticketNo: { fontSize: 56, fontWeight: '800', color: C.green, marginVertical: 4 },
  ticketName: { fontSize: 18, fontWeight: '700', color: C.ink },
});
