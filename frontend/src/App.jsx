import { useCallback, useEffect, useRef, useState } from 'react';
import { getDaysInMonth, getWibNowParts, miawApi } from './api.js';
import { BackdropCatSvg } from './components/CatScenes.jsx';
import { BottomNav } from './components/BottomNav.jsx';
import { HomeScreen } from './components/HomeScreen.jsx';
import { DailyFormScreen } from './components/DailyFormScreen.jsx';
import { CalendarScreen } from './components/CalendarScreen.jsx';
import { NotesScreen } from './components/NotesScreen.jsx';

export default function App() {
  const initialWib = getWibNowParts();
  const [activeTab, setActiveTab] = useState('home');

  const [catState, setCatState] = useState({ foodStock: 1, isMuted: false, lastFedAt: null });
  const [notifications, setNotifications] = useState([]);
  const [formState, setFormState] = useState(null);

  const [calYear, setCalYear] = useState(initialWib.year);
  const [calMonth, setCalMonth] = useState(initialWib.month);
  const [selectedDay, setSelectedDay] = useState(initialWib.day);
  const [monthTasks, setMonthTasks] = useState([]);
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
        refreshNotes(),
      ]);
    } catch (err) {
      setErrorMessage(`Gagal memuat data dari server: ${err.message}`);
    } finally {
      setIsLoading(false);
    }
  }, [refreshHomeAndForm, refreshCalendarTasks, refreshNotes, calYear, calMonth]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Auto-check WIB 00:00 daily reset every 30 seconds while open
  useEffect(() => {
    const id = setInterval(() => {
      const nowWib = getWibNowParts();
      if (formState && formState.wibDate !== nowWib.wibDate) {
        refreshHomeAndForm().catch(() => {});
      }
    }, 30000);
    return () => clearInterval(id);
  }, [formState, refreshHomeAndForm]);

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

  async function handleSubmitDailyForm(payload) {
    const res = await miawApi.submitDailyForm(payload);
    setCatState(res.catState);
    setFormState((prev) => ({
      ...prev,
      submittedToday: true,
      submission: res.submission,
    }));
    await refreshHomeAndForm();
    await refreshCalendarTasks(calYear, calMonth);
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
    try {
      await miawApi.updateTask(taskId, { status: nextStatus });
      const homeRes = await miawApi.getHome();
      setNotifications(homeRes.notifications || []);
      showToast(`Status tugas diubah menjadi "${nextStatus}"`);
    } catch (err) {
      await refreshCalendarTasks(calYear, calMonth);
      setErrorMessage(err.message);
    }
  }

  async function handleCreateTask({ title, deadlineDate }) {
    await miawApi.createTask({ title, deadlineDate, status: 'Belum' });
    await refreshCalendarTasks(calYear, calMonth);
    const homeRes = await miawApi.getHome();
    setNotifications(homeRes.notifications || []);
    showToast('Tugas ditambahkan ke kalender');
  }

  async function handleDeleteTask(taskId) {
    try {
      await miawApi.deleteTask(taskId);
      setMonthTasks((prev) => prev.filter((t) => t.id !== taskId));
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
                  onCreateTask={handleCreateTask}
                  onDeleteTask={handleDeleteTask}
                />
              )}

              {activeTab === 'home' && (
                <HomeScreen
                  catState={catState}
                  notifications={notifications}
                  onToggleMute={handleToggleMute}
                  onFeedCat={handleFeedCat}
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
