import { useState } from 'react';
import { getDaysInMonth, getMonthNameId, getWibNowParts } from '../api.js';

export function CalendarScreen({
  year,
  month,
  selectedDay,
  monthTasks,
  onShiftMonth,
  onSelectDay,
  onChangeTaskStatus,
  onUpdateTask,
  onCreateTask,
  onDeleteTask,
}) {
  const [filterMode, setFilterMode] = useState('day'); // 'day' | 'month'
  const [newTitle, setNewTitle] = useState('');
  const [newDeadlineDate, setNewDeadlineDate] = useState('');
  const [newDeadlineTime, setNewDeadlineTime] = useState('23:59');
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickError, setQuickError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [editingTaskId, setEditingTaskId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDeadlineDate, setEditDeadlineDate] = useState('');
  const [editDeadlineTime, setEditDeadlineTime] = useState('');
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const daysInMonth = getDaysInMonth(year, month);
  const firstWeekday = (new Date(year, month - 1, 1).getDay() + 6) % 7;

  const emptySlots = Array.from({ length: firstWeekday }, (_, i) => i);
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  const prevM = month === 1 ? 12 : month - 1;
  const prevY = month === 1 ? year - 1 : year;
  const nextM = month === 12 ? 1 : month + 1;
  const nextY = month === 12 ? year + 1 : year;

  const wibNow = getWibNowParts();
  const selectedIso = `${year}-${String(month).padStart(2, '0')}-${String(selectedDay).padStart(2, '0')}`;
  const isToday = selectedIso === wibNow.wibDate;
  const isCurrentMonth = year === wibNow.year && month === wibNow.month;
  const dayTitle = isToday ? 'Hari Ini' : `Tugas tgl ${selectedDay} ${getMonthNameId(month)}`;
  const monthTitle = isCurrentMonth ? 'Bulan Ini' : `Semua Tugas ${getMonthNameId(month)}`;
  const visibleTasks = filterMode === 'day'
    ? monthTasks.filter((t) => t.deadlineDate === selectedIso)
    : monthTasks;

  function openQuickAdd() {
    setNewTitle('');
    setNewDeadlineDate(selectedIso);
    setNewDeadlineTime('23:59');
    setQuickError('');
    setShowQuickAdd(true);
  }

  function startEditingTask(task) {
    setEditingTaskId(task.id);
    setEditTitle(task.title);
    setEditDeadlineDate(task.deadlineDate);
    setEditDeadlineTime(task.deadlineTime || '');
    setEditError('');
  }

  function cancelEditingTask() {
    setEditingTaskId(null);
    setEditTitle('');
    setEditDeadlineDate('');
    setEditDeadlineTime('');
    setEditError('');
  }

  async function handleEditTaskSubmit(e, taskId) {
    e.preventDefault();
    const title = editTitle.trim();
    if (!title) {
      setEditError('Judul tugas wajib diisi.');
      return;
    }
    if (!editDeadlineDate) {
      setEditError('Pilih tanggal deadline tugas.');
      return;
    }
    setSavingEdit(true);
    setEditError('');
    try {
      await onUpdateTask(taskId, {
        title,
        deadlineDate: editDeadlineDate,
        deadlineTime: editDeadlineTime,
      });
      cancelEditingTask();
    } catch (err) {
      setEditError(err.message);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleQuickAddSubmit(e) {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) {
      setQuickError('Masukkan judul tugas terlebih dahulu.');
      return;
    }
    if (!newDeadlineDate) {
      setQuickError('Pilih tanggal deadline tugas.');
      return;
    }
    setSubmitting(true);
    setQuickError('');
    try {
      await onCreateTask({
        title,
        deadlineDate: newDeadlineDate,
        deadlineTime: newDeadlineTime,
      });
      setNewTitle('');
      setNewDeadlineDate('');
      setNewDeadlineTime('23:59');
      setShowQuickAdd(false);
    } catch (err) {
      setQuickError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="screen screen-light is-active" aria-labelledby="calendar-title">
      <header className="light-header cal-header">
        <h1 className="screen-title screen-title-dark" id="calendar-title">Calendar {year}</h1>

        <div className="month-carousel" role="group" aria-label="Pilih bulan kalender">
          <button
            type="button"
            className="month-ghost-btn"
            aria-label={`Bulan sebelumnya, ${getMonthNameId(prevM)} ${prevY}`}
            onClick={() => onShiftMonth(-1)}
          >
            {getMonthNameId(prevM)}
          </button>
          <span className="month-current">{getMonthNameId(month)}</span>
          <button
            type="button"
            className="month-ghost-btn"
            aria-label={`Bulan berikutnya, ${getMonthNameId(nextM)} ${nextY}`}
            onClick={() => onShiftMonth(1)}
          >
            {getMonthNameId(nextM)}
          </button>
        </div>
      </header>

      <div className="calendar-body">
        <div className="weekday-row" aria-hidden="true">
          <span>SEN</span><span>SEL</span><span>RAB</span><span>KAM</span><span>JUM</span><span>SAB</span><span>MIN</span>
        </div>

        <div className="calendar-grid" role="grid" aria-label="Kalender bulanan">
          {emptySlots.map((slot) => (
            <span key={`empty-${slot}`} className="cal-empty-slot" aria-hidden="true" />
          ))}

          {days.map((day) => {
            const iso = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const dayTasks = monthTasks.filter((t) => t.deadlineDate === iso);
            const hasActiveDeadline = dayTasks.some((t) => t.status !== 'Selesai');
            const allCompleted = dayTasks.length > 0 && !hasActiveDeadline;
            const isSelected = day === selectedDay;

            let markerClass = '';
            if (hasActiveDeadline) markerClass = 'has-deadline-red';
            else if (allCompleted) markerClass = 'has-deadline-done';

            return (
              <button
                key={day}
                type="button"
                className={`cal-day-btn ${isSelected ? 'is-selected' : ''} ${markerClass}`}
                aria-label={`${day} ${getMonthNameId(month)} ${year}${hasActiveDeadline ? ', ada deadline tugas' : ''}`}
                aria-pressed={isSelected}
                onClick={() => onSelectDay(day)}
              >
                <span>{day}</span>
                {hasActiveDeadline && <span className="cal-deadline-dot" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        <div className="cal-tasks-section">
          <div className="cal-tasks-head">
            <h2 className="cal-tasks-title">
              {filterMode === 'day' ? dayTitle : monthTitle}
            </h2>
            <div className="cal-filter-group">
              <button
                type="button"
                className={`cal-filter-btn ${filterMode === 'day' ? 'is-active' : ''}`}
                onClick={() => setFilterMode('day')}
              >
                Tanggal
              </button>
              <button
                type="button"
                className={`cal-filter-btn ${filterMode === 'month' ? 'is-active' : ''}`}
                onClick={() => setFilterMode('month')}
              >
                Bulan
              </button>
            </div>
          </div>

          {visibleTasks.length === 0 ? (
            <div className="state-box state-box-compact">
              <p className="state-title">
                {filterMode === 'day' ? 'Tidak ada tugas pada tanggal ini' : 'Tidak ada tugas pada bulan ini'}
              </p>
              <p className="state-desc">Tambahkan tugas baru di bawah atau melalui Form Harian.</p>
            </div>
          ) : (
            <ul className="cal-status-list">
              {visibleTasks.map((task) => {
                const isEditing = editingTaskId === task.id;
                return (
                  <li key={task.id} className={`cal-status-item status-${task.status.toLowerCase()} ${isEditing ? 'is-editing' : ''}`}>
                    {isEditing ? (
                      <form
                        className="cal-task-edit-form"
                        onSubmit={(e) => handleEditTaskSubmit(e, task.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') cancelEditingTask();
                        }}
                        noValidate
                      >
                        <div className="form-field">
                          <label htmlFor={`edit-task-title-${task.id}`}>Judul tugas</label>
                          <input
                            id={`edit-task-title-${task.id}`}
                            type="text"
                            maxLength={80}
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            autoFocus
                          />
                        </div>
                        <div className="form-field">
                          <label htmlFor={`edit-task-deadline-${task.id}`}>Deadline tugas (Tanggal &amp; Jam)</label>
                          <div className="form-deadline-row">
                            <input
                              id={`edit-task-deadline-${task.id}`}
                              type="date"
                              value={editDeadlineDate}
                              onChange={(e) => setEditDeadlineDate(e.target.value)}
                              required
                            />
                            <input
                              id={`edit-task-time-${task.id}`}
                              type="time"
                              aria-label="Jam deadline tugas"
                              value={editDeadlineTime}
                              onChange={(e) => setEditDeadlineTime(e.target.value)}
                            />
                          </div>
                        </div>
                        {editError && <p className="form-error" role="alert">{editError}</p>}
                        <div className="modal-actions">
                          <button type="button" className="secondary-text-btn" onClick={cancelEditingTask}>
                            Batal
                          </button>
                          <button type="submit" className="primary-btn" disabled={savingEdit}>
                            {savingEdit ? 'Menyimpan...' : 'Simpan'}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className="cal-task-info">
                          <span className="cal-task-title">{task.title}</span>
                          <span className="cal-task-date">
                            Deadline: {task.deadlineDate}
                            {task.deadlineTime ? ` · ${task.deadlineTime} WIB` : ''}
                          </span>
                        </div>
                        <div className="cal-task-controls">
                          <label htmlFor={`status-select-${task.id}`} className="sr-only">
                            Status untuk {task.title}
                          </label>
                          <select
                            id={`status-select-${task.id}`}
                            className={`status-select status-${task.status.toLowerCase()}`}
                            value={task.status}
                            onChange={(e) => onChangeTaskStatus(task.id, e.target.value)}
                          >
                            <option value="Belum">Belum</option>
                            <option value="Proses">Proses</option>
                            <option value="Selesai">Selesai</option>
                          </select>
                          <button
                            type="button"
                            className="task-edit-btn"
                            aria-label={`Edit ${task.title}`}
                            title="Edit tugas"
                            onClick={() => startEditingTask(task)}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M12 20h9" />
                              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            className="task-delete-btn"
                            aria-label={`Hapus ${task.title}`}
                            title="Hapus tugas"
                            onClick={() => onDeleteTask(task.id)}
                          >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            </svg>
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {showQuickAdd ? (
            <form className="quick-add-form" onSubmit={handleQuickAddSubmit} noValidate>
              <div className="form-field">
                <label htmlFor="quick-task-title">Tambah Tugas Hari Ini</label>
                <input
                  id="quick-task-title"
                  type="text"
                  placeholder="Contoh: Kumpulkan Laprak"
                  maxLength={80}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="quick-task-deadline">Deadline tugas (Tanggal &amp; Jam)</label>
                <div className="form-deadline-row">
                  <input
                    id="quick-task-deadline"
                    type="date"
                    value={newDeadlineDate}
                    onChange={(e) => setNewDeadlineDate(e.target.value)}
                    required
                  />
                  <input
                    id="quick-task-time"
                    type="time"
                    aria-label="Jam deadline tugas"
                    value={newDeadlineTime}
                    onChange={(e) => setNewDeadlineTime(e.target.value)}
                  />
                </div>
              </div>
              {quickError && <p className="form-error" role="alert">{quickError}</p>}
              <div className="modal-actions">
                <button type="button" className="secondary-text-btn" onClick={() => setShowQuickAdd(false)}>
                  Batal
                </button>
                <button type="submit" className="primary-btn" disabled={submitting}>
                  {submitting ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          ) : (
            <div className="cal-add-wrap">
              <button type="button" className="primary-btn" onClick={openQuickAdd}>
                Tambah Tugas
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
