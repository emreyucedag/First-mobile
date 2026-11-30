import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActivityIndicator,
  AppState,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { dateKey, toggleCompletion, type Habit } from './habits';

const storageKey = 'first-mobile.habits.v1';
const dateFormat = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  weekday: 'long',
});

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <HabitScreen />
    </SafeAreaProvider>
  );
}

function HabitScreen() {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [name, setName] = useState('');
  const [today, setToday] = useState(() => new Date());
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const writeInProgress = useRef(false);
  const todayKey = dateKey(today);
  const completed = habits.filter((habit) => habit.completedDates.includes(todayKey)).length;
  const progress = habits.length ? completed / habits.length : 0;
  const canAdd = loaded && !saving && name.trim().length > 0;

  const loadHabits = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const stored = await AsyncStorage.getItem(storageKey);
      setHabits(stored ? JSON.parse(stored) : []);
      setLoaded(true);
    } catch {
      setError('Alışkanlıklar yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHabits();
    const refreshDate = () => {
      const now = new Date();
      setToday((previous) => dateKey(previous) === dateKey(now) ? previous : now);
    };
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshDate();
    });
    const timer = setInterval(refreshDate, 1000);
    return () => {
      subscription.remove();
      clearInterval(timer);
    };
  }, [loadHabits]);

  async function saveHabits(nextHabits: Habit[]) {
    if (!loaded || writeInProgress.current) return false;

    writeInProgress.current = true;
    setSaving(true);
    setError('');
    try {
      await AsyncStorage.setItem(storageKey, JSON.stringify(nextHabits));
      setHabits(nextHabits);
      return true;
    } catch {
      setError('Değişiklik kaydedilemedi. Tekrar dene.');
      return false;
    } finally {
      writeInProgress.current = false;
      setSaving(false);
    }
  }

  async function addHabit() {
    if (!canAdd) return;
    const id = (habits.at(-1)?.id ?? 0) + 1;
    if (await saveHabits([...habits, { id, name: name.trim(), completedDates: [] }])) {
      setName('');
    }
  }

  function toggleHabit(id: number) {
    const now = new Date();
    const day = dateKey(now);
    setToday(now);
    void saveHabits(habits.map((habit) => habit.id === id ? toggleCompletion(habit, day) : habit));
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.content}
      >
        <Text style={styles.date}>{dateFormat.format(today)}</Text>
        <Text accessibilityRole="header" style={styles.title}>Alışkanlıklarım</Text>

        <View style={styles.summary}>
          <Text style={styles.summaryLabel}>Bugünkü ilerleme</Text>
          <Text style={styles.summaryCount}>{completed} / {habits.length}</Text>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Bugünkü ilerleme"
            accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
            style={styles.track}
          >
            <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
          </View>
        </View>

        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {loading && <ActivityIndicator accessibilityLabel="Yükleniyor" color="#285644" />}
        {!loading && !loaded && (
          <Pressable accessibilityRole="button" onPress={loadHabits} style={styles.button}>
            <Text style={styles.buttonText}>Tekrar dene</Text>
          </Pressable>
        )}
        {loaded && (
          <>
            <Text accessibilityRole="header" style={styles.sectionTitle}>Yeni alışkanlık</Text>
            <View style={styles.form}>
              <TextInput
                accessibilityLabel="Alışkanlık adı"
                placeholder="Örn. 10 dakika yürü"
                placeholderTextColor="#54635B"
                value={name}
                onChangeText={setName}
                onSubmitEditing={addHabit}
                editable={!saving}
                maxLength={80}
                returnKeyType="done"
                style={styles.input}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !canAdd }}
                disabled={!canAdd}
                onPress={addHabit}
                style={[styles.button, !canAdd && styles.disabled]}
              >
                <Text style={styles.buttonText}>Ekle</Text>
              </Pressable>
            </View>

            <Text accessibilityRole="header" style={styles.sectionTitle}>Bugün</Text>
            {habits.length === 0 && (
              <Text style={styles.empty}>İlk alışkanlığını yukarıdan ekle.</Text>
            )}
            {habits.map((habit) => {
              const checked = habit.completedDates.includes(todayKey);
              return (
                <Pressable
                  key={habit.id}
                  accessibilityRole="checkbox"
                  accessibilityLabel={habit.name}
                  accessibilityState={{ checked, disabled: saving }}
                  disabled={saving}
                  onPress={() => toggleHabit(habit.id)}
                  style={[styles.habit, checked && styles.habitChecked]}
                >
                  <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                    {checked && <Text style={styles.checkmark}>✓</Text>}
                  </View>
                  <Text style={styles.habitName}>{habit.name}</Text>
                </Pressable>
              );
            })}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F4ED' },
  content: { width: '100%', maxWidth: 540, alignSelf: 'center', padding: 24, paddingTop: 32 },
  date: { color: '#526158', fontSize: 15, fontWeight: '600' },
  title: { color: '#18382C', fontSize: 36, fontWeight: '800', marginTop: 6, marginBottom: 24 },
  summary: { backgroundColor: '#214C3A', padding: 22, borderRadius: 24, marginBottom: 24 },
  summaryLabel: { color: '#DDEBDD', fontSize: 15, fontWeight: '600' },
  summaryCount: { color: '#FFFFFF', fontSize: 36, fontWeight: '800', marginVertical: 8 },
  track: { height: 8, borderRadius: 4, backgroundColor: '#507563', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: '#C4E499', borderRadius: 4 },
  sectionTitle: { color: '#18382C', fontSize: 19, fontWeight: '700', marginBottom: 10 },
  form: { flexDirection: 'row', gap: 10, marginBottom: 24 },
  input: {
    flex: 1,
    minHeight: 50,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#CAD4CA',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    color: '#18382C',
    fontSize: 16,
  },
  button: { minHeight: 50, justifyContent: 'center', paddingHorizontal: 18, borderRadius: 12, backgroundColor: '#285644' },
  buttonText: { color: '#FFFFFF', textAlign: 'center', fontSize: 16, fontWeight: '700' },
  disabled: { backgroundColor: '#54665D' },
  empty: { color: '#526158', fontSize: 16, paddingVertical: 12 },
  error: { color: '#922F2F', marginBottom: 12, fontSize: 15 },
  habit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 58,
    marginBottom: 10,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#CAD4CA',
    backgroundColor: '#FFFFFF',
  },
  habitChecked: { backgroundColor: '#E7F0E3' },
  checkbox: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', borderRadius: 7, borderWidth: 2, borderColor: '#285644' },
  checkboxChecked: { backgroundColor: '#285644' },
  checkmark: { color: '#FFFFFF', fontWeight: '800' },
  habitName: { flex: 1, color: '#18382C', fontSize: 16, fontWeight: '600' },
});
