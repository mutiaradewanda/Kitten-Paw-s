import { useCallback, useEffect, useRef, useState } from 'react';
import { getDaysInMonth, getWibNowParts, miawApi } from './api.js';
import { BackdropCatSvg } from './components/CatScenes.jsx';
import { BottomNav } from './components/BottomNav.jsx';
import { HomeScreen } from './components/HomeScreen.jsx';
import { DailyFormScreen } from './components/DailyFormScreen.jsx';
import { CalendarScreen } from './components/CalendarScreen.jsx';
import { NotesScreen } from './components/NotesScreen.jsx';
import { TasksScreen } from './components/TasksScreen.jsx';
import {
  checkAndSendReminders,
  registerServiceWorker,
  syncPushSubscription,
} from './notifications/reminderScheduler.js';

const CAT_EAT_DURATION_MS = 15 * 60 * 1000;      // 15 menit makan
const CAT_STRETCH_DURATION_MS = 5 * 1000;        // 5 detik stretching
const CAT_NAP_DURATION_MS = 3 * 60 * 60 * 1000;  // 3 jam tidur
const CAT_SCHEDULE_KEY = 'miaw_cat_schedule_v1';
const LEGACY_EATING_KEY = 'miaw_cat_eating_until';

function saveCatSchedule(schedule) {
  try {
    if (!schedule) {
      window.localStorage.removeItem(CAT_SCHEDULE_KEY);
    } else {
      window.localStorage.setItem(CAT_SCHEDULE_KEY, JSON.stringify(schedule));
    }
    window.localStorage.removeItem(LEGACY_EATING_KEY);
  } catch {
    // Ignore storage access errors
  }
}

function resolveCatPhase(schedule, now = Date.now()) {
  if (!schedule) return null;
  if (schedule.eatingUntil && now < schedule.eatingUntil) return 'eat';
  if (schedule.stretchingUntil && now < schedule.stretchingUntil) return 'stretch';
  if (schedule.sleepingUntil && now < schedule.sleepingUntil) return 'sleep';
  return null;
}

function getNextScheduleBoundary(schedule, now = Date.now()) {
  if (!schedule) return null;
  const boundaries = [
    schedule.eatingUntil,
    schedule.stretchingUntil,
    schedule.sleepingUntil,
  ].filter((ts) => Number.isFinite(ts) && ts > now);
  return boundaries.length > 0 ? Math.min(...boundaries) : null;
}

function loadInitialCatSchedule() {
  const now = Date.now();
  try {
    const raw = window.localStorage.getItem(CAT_SCHEDULE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && getNextScheduleBoundary(parsed, now)) {
        return parsed;
      }
      window.localStorage.removeItem(CAT_SCHEDULE_KEY);
    }
    const legacyRaw = window.localStorage.getItem(LEGACY_EATING_KEY);
    const legacyTs = Number(legacyRaw);
    if (Number.isFinite(legacyTs) && legacyTs > now) {
      const migrated = {
        eatingUntil: legacyTs,
        stretchingUntil: legacyTs + CAT_STRETCH_DURATION_MS,
        sleepingUntil: legacyTs + CAT_STRETCH_DURATION_MS + CAT_NAP_DURATION_MS,
      };
      saveCatSchedule(migrated);
      return migrated;
    }
    window.localStorage.removeItem(LEGACY_EATING_KEY);
  } catch {
    // Ignore storage access errors
  }
  return null;
}

export default function App() {
  const initialWib = getWibNowParts();
  const [activeTab, setActiveTab] = useState('home');

  const [catState, setCatState] = useState({ foodStock: 1, isMuted: false, lastFedAt: null });
  const [catSchedule, setCatSchedule] = useState(loadInitialCatSchedule);
  const [, setScheduleTick] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [formState, setFormState] = useState(null);

  const [calYear, setCalYear] = useState(initialWib.year);
  const [calMonth, setCalMonth] = useState(initialWib.month);
  const [selectedDay, setSelectedDay] = useState(initialWib.day);
  const [monthTasks, setMonthTasks] = useState([]);
  const [allTasks, setAllTasks] = useState([]);
  const [notes, setNotes] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [toastMessage, setToastMessage] = useState('');

  const toastTimerRef = useRef(null);

  const showToast = useCallback((msg) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => setToastMessage(''), 2800);
  }, []);

  const refreshHomeAndForm = useCallback(async () => {
    const [homeRes, dailyRes] = await Promise.all([
      miawApi.getHome(),
      miawApi.getDailyForm(),
    ]);
    setCatState(homeRes.catState);
    setNotifications(homeRes.notifications || []);
    setFormState(dailyRes);
  }, []);

  const refreshCalendarTasks = useCallback(async (y, m) => {
    const res = await miawApi.getTasks({ year: y, month: m });
    setMonthTasks(res.tasks || []);
  }, []);

  const refreshAllTasks = useCallback(async () => {
    const res = await miawApi.getTasks();
    setAllTasks(res.tasks || []);
  }, []);

  const refreshNotes = useCallback(async () => {
    const res = await miawApi.getNotes();
    setNotes(res.notes || []);
  }, []);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      await Promise.all([
        refreshHomeAndForm(),
        refreshCalendarTasks(calYear, calMonth),
        refreshAllTasks(),
        refreshNotes(),
      ]);
    } catch (err) {
      setErrorMessage(`Gagal memuat data dari server: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  }, [refreshHomeAndForm, refreshCalendarTasks, refreshAllTasks, refreshNotes, calYear, calMonth]);

  useEffect(() => {
    registerServiceWorker().then(() => syncPushSubscription());
    loadAll();
  }, [loadAll]);

  // Check OS notifications (H-1 task deadline & 21:00 WIB daily form reminder) + WIB 00:00 reset
  useEffect(() => {
    checkAndSendReminders({ notifications, formState });
  }, [notifications, formState]);

  useEffect(() => {
    const id = setInterval(() => {
      const nowWib = getWibNowParts();
      if (formState && formState.wibDate !== nowWib.wibDate) {
        refreshHomeAndForm().catch(() => {});
      }
      checkAndSendReminders({ notifications, formState });
    }, 30000);
    return () => clearInterval(id);
  }, [formState, notifications, refreshHomeAndForm]);

  async function handleToggleMute() {
    const nextMuted = !catState.isMuted;
    setCatState((prev) => ({ ...prev, isMuted: nextMuted }));
    try {
      const res = await miawApi.setMuted(nextMuted);
      setCatState(res.catState);
    } catch (err) {
      setCatState((prev) => ({ ...prev, isMuted: !nextMuted }));
      setErrorMessage(err.message);
    }
  }

  async function handleFeedCat() {
    const res = await miawApi.feedCat();
    setCatState(res.catState);
  }

  const updateCatSchedule = useCallback((nextSchedule) => {
    setCatSchedule(nextSchedule);
    saveCatSchedule(nextSchedule);
  }, []);

  // Setelah makan 15 menit -> stretching 5 detik -> tidur 3 jam
  const startEatingSession = useCallback(() => {
    const now = Date.now();
    const eatingUntil = now + CAT_EAT_DURATION_MS;
    const stretchingUntil = eatingUntil + CAT_STRETCH_DURATION_MS;
    const sleepingUntil = stretchingUntil + CAT_NAP_DURATION_MS;
    updateCatSchedule({ eatingUntil, stretchingUntil, sleepingUntil });
  }, [updateCatSchedule]);

  // Tidur santai 3 jam dalam rutinitas harian kucing
  const startNapSession = useCallback(() => {
    const now = Date.now();
    updateCatSchedule({
      eatingUntil: null,
      stretchingUntil: null,
      sleepingUntil: now + CAT_NAP_DURATION_MS,
    });
  }, [updateCatSchedule]);

  // Saat kucing dibangunkan/dibelai ketika tidur: stretching 5 detik lalu bangun
  const wakeUpCat = useCallback(() => {
    const now = Date.now();
    updateCatSchedule({
      eatingUntil: null,
      stretchingUntil: now + CAT_STRETCH_DURATION_MS,
      sleepingUntil: null,
    });
  }, [updateCatSchedule]);

  // Saat bola dilempar saat kucing tidur/stretching: langsung bangun untuk mengejar bola
  const interruptForPlay = useCallback(() => {
    updateCatSchedule(null);
  }, [updateCatSchedule]);

  useEffect(() => {
    if (!catSchedule) return undefined;
    const now = Date.now();
    const nextBoundary = getNextScheduleBoundary(catSchedule, now);
    if (!nextBoundary) {
      updateCatSchedule(null);
      return undefined;
    }
    const delay = Math.max(20, nextBoundary - now + 20);
    const timerId = setTimeout(() => {
      const current = Date.now();
      if (!getNextScheduleBoundary(catSchedule, current)) {
        updateCatSchedule(null);
      } else {
        setScheduleTick((n) => n + 1);
      }
    }, delay);
    return () => clearTimeout(timerId);
  }, [catSchedule, updateCatSchedule]);

  const catPhase = resolveCatPhase(catSchedule);

  async function handleSubmitDailyForm(payload) {
    const res = await miawApi.submitDailyForm(payload);
    setCatState(res.catState);
    setFormState((prev) => ({
      ...prev,
      submittedToday: true,
      submission: res.submission,
    }));
    await refreshHomeAndForm();
    await Promise.all([
      refreshCalendarTasks(calYear, calMonth),
      refreshAllTasks(),
    ]);
    showToast('Form tersimpan! +1 Makanan Kucing ditambahkan');
  }

  async function handleGoToCalendar(isoDate) {
    if (typeof isoDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
      const [y, m, d] = isoDate.split('-').map(Number);
      setCalYear(y);
      setCalMonth(m);
      setSelectedDay(d);
      setActiveTab('calendar');
      try {
        await refreshCalendarTasks(y, m);
      } catch (err) {
        setErrorMessage(err.message);
      }
      return;
    }
    setActiveTab('calendar');
  }

  async function handleShiftMonth(delta) {
    let nextMonth = calMonth + delta;
    let nextYear = calYear;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    const maxDay = getDaysInMonth(nextYear, nextMonth);
    setCalYear(nextYear);
    setCalMonth(nextMonth);
    setSelectedDay((d) => Math.min(d, maxDay));
    try {
      await refreshCalendarTasks(nextYear, nextMonth);
    } catch (err) {
      setErrorMessage(err.message);
    }
  }

  async function handleChangeTaskStatus(taskId, nextStatus) {
    setMonthTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)));
    setAllTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)));
    try {
      await miawApi.updateTask(taskId, { status: nextStatus });
      const homeRes = await miawApi.getHome();
      setNotifications(homeRes.notifications || []);
      showToast(`Status tugas diubah menjadi "${nextStatus}"`);
    } catch (err) {
      await Promise.all([refreshCalendarTasks(calYear, calMonth), refreshAllTasks()]);
      setErrorMessage(err.message);
    }
  }

  async function handleUpdateTask(taskId, { title, description, deadlineDate, deadlineTime }) {
    await miawApi.updateTask(taskId, { title, description, deadlineDate, deadlineTime });
    await Promise.all([refreshCalendarTasks(calYear, calMonth), refreshAllTasks()]);
    const homeRes = await miawApi.getHome();
    setNotifications(homeRes.notifications || []);
    showToast('Tugas diperbarui');
  }

  async function handleCreateTask({ title, description, deadlineDate, deadlineTime }) {
    await miawApi.createTask({ title, description, deadlineDate, deadlineTime, status: 'Belum' });
    await Promise.all([refreshCalendarTasks(calYear, calMonth), refreshAllTasks()]);
    const homeRes = await miawApi.getHome();
    setNotifications(homeRes.notifications || []);
    showToast('Tugas ditambahkan');
  }

  async function handleDeleteTask(taskId) {
    try {
      await miawApi.deleteTask(taskId);
      setMonthTasks((prev) => prev.filter((t) => t.id !== taskId));
      setAllTasks((prev) => prev.filter((t) => t.id !== taskId));
      const homeRes = await miawApi.getHome();
      setNotifications(homeRes.notifications || []);
      showToast('Tugas dihapus');
    } catch (err) {
      setErrorMessage(err.message);
    }
  }

  async function handleCreateNote(payload) {
    const res = await miawApi.createNote(payload);
    setNotes((prev) => [res.note, ...prev]);
    showToast('Catatan disimpan');
  }

  async function handleUpdateNote(id, payload) {
    const res = await miawApi.updateNote(id, payload);
    setNotes((prev) => prev.map((n) => (n.id === id ? res.note : n)));
    showToast('Catatan diperbarui');
  }

  async function handleDeleteNote(id) {
    try {
      await miawApi.deleteNote(id);
      setNotes((prev) => prev.filter((n) => n.id !== id));
      showToast('Catatan dihapus');
    } catch (err) {
      setErrorMessage(err.message);
    }
  }

  return (
    <>
      <div className="showcase-backdrop" aria-hidden="true">
        <span className="deco-circle deco-circle-tl" />
        <span className="deco-circle deco-circle-br" />
        <span className="deco-circle deco-circle-mid" />
        <span className="deco-ring deco-ring-tr" />
        <span className="deco-ring deco-ring-bl" />
        <span className="deco-dot deco-dot-1" />
        <span className="deco-dot deco-dot-2" />
        <svg className="deco-squiggle deco-squiggle-1" viewBox="0 0 36 16" fill="none">
          <path d="M2 10C6 3 10 3 14 10C18 17 22 17 26 10C30 3 32 5 34 8" stroke="#FFF4EE" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <svg className="deco-squiggle deco-squiggle-2" viewBox="0 0 36 16" fill="none">
          <path d="M2 10C6 3 10 3 14 10C18 17 22 17 26 10C30 3 32 5 34 8" stroke="#FFF4EE" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <div className="backdrop-cat">
          <BackdropCatSvg />
        </div>
      </div>

      <div className="stage">
        <div className={`phone-shell ${activeTab === 'home' ? 'is-home-active' : ''}`}>
          <div className="phone-notch" aria-hidden="true">
            <span className="phone-status-time">{initialWib.wibTime.slice(0, 5)}</span>
            <span className="phone-speaker" />
            <span className="phone-status-icons">
              <svg width="16" height="10" viewBox="0 0 16 10" fill="currentColor" aria-hidden="true">
                <rect x="0" y="6" width="2.5" height="4" rx="0.8" />
                <rect x="3.5" y="4" width="2.5" height="6" rx="0.8" />
                <rect x="7" y="2" width="2.5" height="8" rx="0.8" />
                <rect x="10.5" y="0" width="2.5" height="10" rx="0.8" />
              </svg>
              <svg width="20" height="10" viewBox="0 0 20 10" fill="none" aria-hidden="true">
                <rect x="0.75" y="0.75" width="16.5" height="8.5" rx="2.2" stroke="currentColor" strokeWidth="1.3" />
                <rect x="2.5" y="2.5" width="13" height="5" rx="1" fill="currentColor" />
                <path d="M18.5 3.5V6.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </span>
          </div>

          <main className="app-main">
            {isLoading && (
              <div className="sync-banner sync-loading" role="status" aria-live="polite">
                <span className="sync-spinner" aria-hidden="true" />
                <span>Memuat data dari server...</span>
              </div>
            )}

            {errorMessage && (
              <div className="sync-banner sync-error" role="alert">
                <span>{errorMessage}</span>
                <button type="button" className="sync-retry-btn" onClick={loadAll}>
                  Coba Lagi
                </button>
              </div>
            )}

            <div key={activeTab} className="screen-transition-wrap">
              {activeTab === 'form' && (
                <DailyFormScreen
                  formState={formState}
                  onSubmitForm={handleSubmitDailyForm}
                  onGoToHome={() => setActiveTab('home')}
                />
              )}

              {activeTab === 'calendar' && (
                <CalendarScreen
                  year={calYear}
                  month={calMonth}
                  selectedDay={selectedDay}
                  monthTasks={monthTasks}
                  onShiftMonth={handleShiftMonth}
                  onSelectDay={setSelectedDay}
                  onChangeTaskStatus={handleChangeTaskStatus}
                  onUpdateTask={handleUpdateTask}
                  onCreateTask={handleCreateTask}
                  onDeleteTask={handleDeleteTask}
                />
              )}

              {activeTab === 'home' && (
                <HomeScreen
                  catState={catState}
                  catPhase={catPhase}
                  notifications={notifications}
                  formState={formState}
                  onToggleMute={handleToggleMute}
                  onFeedCat={handleFeedCat}
                  onStartEating={startEatingSession}
                  onStartNap={startNapSession}
                  onWakeUpCat={wakeUpCat}
                  onInterruptForPlay={interruptForPlay}
                  onGoToCalendar={handleGoToCalendar}
                  onError={(msg) => setErrorMessage(msg)}
                />
              )}

              {activeTab === 'notes' && (
                <NotesScreen
                  notes={notes}
                  onCreateNote={handleCreateNote}
                  onUpdateNote={handleUpdateNote}
                  onDeleteNote={handleDeleteNote}
                />
              )}

              {activeTab === 'tasks' && (
                <TasksScreen
                  tasks={allTasks}
                  onChangeTaskStatus={handleChangeTaskStatus}
                  onCreateTask={handleCreateTask}
                  onUpdateTask={handleUpdateTask}
                  onDeleteTask={handleDeleteTask}
                />
              )}
            </div>
          </main>

          <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />
          <div className="phone-home-bar" aria-hidden="true" />

          {toastMessage && (
            <div className="app-toast" role="status" aria-live="polite">
              {toastMessage}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
