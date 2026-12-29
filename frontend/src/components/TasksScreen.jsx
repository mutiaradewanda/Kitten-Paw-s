import { useState } from 'react';
import { getWibNowParts } from '../api.js';

export function TasksScreen({
  tasks,
  onChangeTaskStatus,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
}) {
  const wibNow = getWibNowParts();

  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newDeadlineDate, setNewDeadlineDate] = useState(wibNow.wibDate);
  const [newDeadlineTime, setNewDeadlineTime] = useState('23:59');
  const [addError, setAddError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const activeTasks = tasks.filter((t) => t.status !== 'Selesai');
  const completedTasks = tasks.filter((t) => t.status === 'Selesai');

  function openAddForm() {
    setNewTitle('');
    setNewDesc('');
    setNewDeadlineDate(wibNow.wibDate);
    setNewDeadlineTime('23:59');
    setAddError('');
    setShowAddForm(true);
  }

  async function handleCreateSubmit(e) {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) {
      setAddError('Nama tugas wajib diisi.');
      return;
    }
    if (!newDeadlineDate) {
      setAddError('Tanggal deadline wajib diisi.');
      return;
    }

    setSubmitting(true);
    setAddError('');
    try {
      await onCreateTask({
        title,
        description: newDesc.trim(),
        deadlineDate: newDeadlineDate,
        deadlineTime: newDeadlineTime || '',
      });
      setShowAddForm(false);
      setNewTitle('');
      setNewDesc('');
    } catch (err) {
      setAddError(err.message || 'Gagal menambah tugas.');
    } finally {
      setSubmitting(false);
    }
  }

  function startEditing(task) {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditDesc(task.description || '');
    setEditDate(task.deadlineDate);
    setEditTime(task.deadlineTime || '');
    setEditError('');
  }

  function cancelEditing() {
    setEditingId(null);
    setEditTitle('');
    setEditDesc('');
    setEditDate('');
    setEditTime('');
    setEditError('');
  }

  async function handleEditSubmit(e, taskId) {
    e.preventDefault();
    const title = editTitle.trim();
    if (!title) {
      setEditError('Nama tugas wajib diisi.');
      return;
    }
    if (!editDate) {
      setEditError('Tanggal deadline wajib diisi.');
      return;
    }

    setSavingEdit(true);
    setEditError('');
    try {
      await onUpdateTask(taskId, {
        title,
        description: editDesc.trim(),
        deadlineDate: editDate,
        deadlineTime: editTime || '',
      });
      cancelEditing();
    } catch (err) {
      setEditError(err.message || 'Gagal memperbarui tugas.');
    } finally {
      setSavingEdit(false);
    }
  }

  function renderTaskItem(task, isHistory = false) {
    const isEditing = editingId === task.id;
    const statusClass = `status-${task.status.toLowerCase()}`;

    if (isEditing) {
      return (
        <li key={task.id} className={`cal-status-item tasks-card-item ${statusClass} is-editing`}>
          <form className="cal-task-edit-form" onSubmit={(e) => handleEditSubmit(e, task.id)}>
            <label className="field-label" htmlFor={`task-edit-title-${task.id}`}>Nama tugas</label>
            <input
              id={`task-edit-title-${task.id}`}
              type="text"
              className="text-input"
              maxLength={80}
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
            />

            <label className="field-label tasks-field-gap" htmlFor={`task-edit-desc-${task.id}`}>
              Deskripsi tugas
            </label>
            <textarea
              id={`task-edit-desc-${task.id}`}
              className="textarea-input tasks-desc-input"
              rows={2}
              maxLength={500}
              placeholder="Tambahkan catatan atau detail pengerjaan..."
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
            />

            <div className="cal-deadline-row">
              <div>
                <label className="field-label tasks-field-gap" htmlFor={`task-edit-date-${task.id}`}>
                  Tanggal deadline
                </label>
                <input
                  id={`task-edit-date-${task.id}`}
                  type="date"
                  className="text-input date-input"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label tasks-field-gap" htmlFor={`task-edit-time-${task.id}`}>
                  Jam deadline
                </label>
                <input
                  id={`task-edit-time-${task.id}`}
                  type="time"
                  className="text-input date-input"
                  value={editTime}
                  onChange={(e) => setEditTime(e.target.value)}
                />
              </div>
            </div>

            {editError && <p className="inline-error">{editError}</p>}

            <div className="quick-add-actions">
              <button type="button" className="secondary-text-btn" onClick={cancelEditing}>
                Batal
              </button>
              <button type="submit" className="primary-btn tasks-compact-btn" disabled={savingEdit}>
                {savingEdit ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </li>
      );
    }

    return (
      <li key={task.id} className={`cal-status-item tasks-card-item ${statusClass}`}>
        <div className="tasks-card-top">
          <div className="cal-task-info">
            <span className="cal-task-title">{task.title}</span>
            <p className={`task-desc-text ${task.description ? '' : 'is-empty'}`}>
              {task.description || 'Belum ada deskripsi tugas.'}
            </p>
            <div className="task-meta-row">
              <span className="cal-task-date">
                Deadline: {task.deadlineDate}
                {task.deadlineTime ? ` • ${task.deadlineTime} WIB` : ''}
              </span>
              <span className="task-source-badge">
                {task.source === 'daily_form' ? 'Form Harian' : 'Manual'}
              </span>
            </div>
          </div>

          <div className="cal-task-controls tasks-card-actions">
            <label htmlFor={`tasks-status-${task.id}`} className="sr-only">
              Status {task.title}
            </label>
            <select
              id={`tasks-status-${task.id}`}
              className={`status-select ${statusClass}`}
              value={task.status}
              onChange={(e) => onChangeTaskStatus(task.id, e.target.value)}
            >
              <option value="Belum">Belum</option>
              <option value="Proses">Proses</option>
              <option value="Selesai">Selesai</option>
            </select>

            <div className="tasks-icon-actions">
              {!isHistory && (
                <button
                  type="button"
                  className="task-edit-btn"
                  aria-label={`Edit tugas ${task.title}`}
                  onClick={() => startEditing(task)}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                  </svg>
                </button>
              )}

              <button
                type="button"
                className="task-delete-btn"
                aria-label={`Hapus tugas ${task.title}`}
                onClick={() => onDeleteTask(task.id)}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 6h18" />
                  <path d="M8 6V4h8v2" />
                  <path d="M19 6l-1 14H6L5 6" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </li>
    );
  }

  return (
    <section className="screen screen-light screen-tasks" aria-label="Daftar Tugas">
      <header className="notes-header">
        <span aria-hidden="true" />
        <h1 className="screen-title">Tugas</h1>
        <button
          type="button"
          className="plus-fab-btn"
          aria-label={showAddForm ? 'Tutup form tambah tugas' : 'Tambah tugas baru'}
          onClick={() => (showAddForm ? setShowAddForm(false) : openAddForm())}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            {showAddForm ? (
              <>
                <path d="M6 6l12 12" />
                <path d="M18 6L6 18" />
              </>
            ) : (
              <>
                <path d="M12 5v14" />
                <path d="M5 12h14" />
              </>
            )}
          </svg>
        </button>
      </header>

      <div className="tasks-body">
        {showAddForm && (
          <form className="note-composer-card tasks-add-card" onSubmit={handleCreateSubmit}>
            <h2 className="tasks-card-heading">Tambah Tugas Baru</h2>

            <label className="field-label" htmlFor="new-task-title">Nama tugas</label>
            <input
              id="new-task-title"
              type="text"
              className="text-input"
              maxLength={80}
              placeholder="Contoh: Kerjakan Laporan Praktikum"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />

            <label className="field-label tasks-field-gap" htmlFor="new-task-desc">
              Deskripsi tugas
            </label>
            <textarea
              id="new-task-desc"
              className="textarea-input tasks-desc-input"
              rows={2}
              maxLength={500}
              placeholder="Tulis detail atau langkah pengerjaan tugas..."
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
            />

            <div className="cal-deadline-row">
              <div>
                <label className="field-label tasks-field-gap" htmlFor="new-task-date">
                  Tanggal deadline
                </label>
                <input
                  id="new-task-date"
                  type="date"
                  className="text-input date-input"
                  value={newDeadlineDate}
                  onChange={(e) => setNewDeadlineDate(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label tasks-field-gap" htmlFor="new-task-time">
                  Jam deadline
                </label>
                <input
                  id="new-task-time"
                  type="time"
                  className="text-input date-input"
                  value={newDeadlineTime}
                  onChange={(e) => setNewDeadlineTime(e.target.value)}
                />
              </div>
            </div>

            {addError && <p className="inline-error">{addError}</p>}

            <div className="quick-add-actions">
              <button type="button" className="secondary-text-btn" onClick={() => setShowAddForm(false)}>
                Batal
              </button>
              <button type="submit" className="primary-btn tasks-compact-btn" disabled={submitting}>
                {submitting ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        )}

        <section className="cal-tasks-section tasks-section-card" aria-label="Daftar Tugas Aktif">
          <div className="tasks-section-head">
            <h2 className="tasks-card-heading">Daftar Tugas</h2>
            <span className="tasks-count-pill">{activeTasks.length} aktif</span>
          </div>

          {activeTasks.length === 0 ? (
            <div className="tasks-empty-state">
              <p className="tasks-empty-title">yeayyy semua tugas udah selesai ~miaw</p>
            </div>
          ) : (
            <ul className="cal-status-list">
              {activeTasks.map((task) => renderTaskItem(task, false))}
            </ul>
          )}
        </section>

        <section className="cal-tasks-section tasks-section-card tasks-history-card" aria-label="Riwayat Tugas Selesai">
          <div className="tasks-section-head">
            <h2 className="tasks-card-heading">Riwayat Tugas Selesai</h2>
            <span className="tasks-count-pill is-done">{completedTasks.length} selesai</span>
          </div>

          {completedTasks.length === 0 ? (
            <div className="tasks-empty-state">
              <p className="tasks-empty-title">jangan lupa ngerjain tugas yaaa ~miaw</p>
            </div>
          ) : (
            <ul className="cal-status-list">
              {completedTasks.map((task) => renderTaskItem(task, true))}
            </ul>
          )}
        </section>
      </div>
    </section>
  );
}
