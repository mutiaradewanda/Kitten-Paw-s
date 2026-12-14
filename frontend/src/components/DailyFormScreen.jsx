import { useRef, useState } from 'react';
import { getWibNowParts } from '../api.js';

export function DailyFormScreen({ formState, onSubmitForm, onGoToHome }) {
  const [masukKuliah, setMasukKuliah] = useState('Ya');
  const [adaTugas, setAdaTugas] = useState('Tidak ada');
  const [customTasks, setCustomTasks] = useState(() => [
    { id: 1, title: '', deadlineDate: getWibNowParts().wibDate, deadlineTime: '23:59' },
  ]);
  const nextTaskKeyRef = useRef(2);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const dailyLimit = formState?.dailyLimit ?? 5;
  const submissionsToday = formState?.submissionsToday ?? 0;
  const remainingToday = formState?.remainingToday ?? Math.max(0, dailyLimit - submissionsToday);
  const submittedToday = Boolean(formState && formState.submittedToday);
  const submission = formState && formState.submission;

  function resetFormFields() {
    const id = nextTaskKeyRef.current;
    nextTaskKeyRef.current += 1;
    setMasukKuliah('Ya');
    setAdaTugas('Tidak ada');
    setCustomTasks([
      { id, title: '', deadlineDate: getWibNowParts().wibDate, deadlineTime: '23:59' },
    ]);
  }

  function handleSelectAdaTugas(opt) {
    setAdaTugas(opt);
    setFormError('');
    if (opt === 'Tidak ada') return;

    const todayWib = getWibNowParts().wibDate;
    setCustomTasks((prev) => {
      const first = prev[0] || { id: 1, title: '', deadlineDate: todayWib, deadlineTime: '23:59' };
      let nextTitle = first.title;
      if (opt === 'Tugas teori' || opt === 'Laprak') {
        if (!first.title.trim() || first.title === 'Tugas teori' || first.title === 'Laprak') {
          nextTitle = opt;
        }
      } else if (opt === 'Isi sendiri') {
        if (first.title === 'Tugas teori' || first.title === 'Laprak') {
          nextTitle = '';
        }
      }
      return [{ ...first, title: nextTitle }, ...prev.slice(1)];
    });
  }

  function addCustomTask() {
    if (customTasks.length >= 20) return;
    const id = nextTaskKeyRef.current;
    nextTaskKeyRef.current += 1;
    setCustomTasks((prev) => [
      ...prev,
      { id, title: '', deadlineDate: getWibNowParts().wibDate, deadlineTime: '23:59' },
    ]);
  }

  function removeCustomTask(id) {
    setCustomTasks((prev) => (prev.length > 1 ? prev.filter((item) => item.id !== id) : prev));
  }

  function updateCustomTask(id, field, value) {
    setCustomTasks((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');

    if (adaTugas !== 'Tidak ada') {
      const cleaned = customTasks.map((t) => ({
        title: t.title.trim(),
        deadlineDate: t.deadlineDate,
        deadlineTime: t.deadlineTime || '',
      }));
      if (cleaned.some((t) => !t.title)) {
        setFormError('Silakan tulis semua nama tugas Anda.');
        return;
      }
      if (cleaned.some((t) => !t.deadlineDate)) {
        setFormError('Pilih tanggal deadline untuk semua tugas.');
        return;
      }

      setSubmitting(true);
      try {
        await onSubmitForm({
          masukKuliah,
          adaTugas,
          customTugas: cleaned[0].title,
          deadlineDate: cleaned[0].deadlineDate,
          deadlineTime: cleaned[0].deadlineTime,
          tasks: cleaned,
        });
        resetFormFields();
      } catch (err) {
        setFormError(err.message);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitForm({
        masukKuliah,
        adaTugas,
        customTugas: '',
        deadlineDate: '',
      });
      resetFormFields();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="screen screen-light is-active" aria-labelledby="form-title">
      <header className="light-header">
        <h1 className="screen-title screen-title-dark" id="form-title">Form Harian</h1>
      </header>

      <div className="form-screen-body">
        {submittedToday && submission ? (
          <div className="daily-done-card">
            <div className="daily-done-badge">Batas {submissionsToday}/{dailyLimit} hari ini tercapai</div>
            <h2 className="daily-done-title">+1 Makanan Kucing diterima!</h2>
            <p className="daily-done-desc">
              Form harian dapat diisi maksimal {dailyLimit} kali per hari dan akan reset otomatis pukul 00.00 WIB.
            </p>

            <dl className="daily-summary-list">
              <div className="daily-summary-row">
                <dt>Hari ini masuk kuliah?</dt>
                <dd>{submission.masukKuliah}</dd>
              </div>
              {Array.isArray(submission.tasks) && submission.tasks.length > 1 ? (
                submission.tasks.map((t, idx) => (
                  <div key={`${t.title}-${idx}`} className="daily-summary-row">
                    <dt>Tugas {idx + 1}</dt>
                    <dd>{t.title} ({t.deadlineDate}{t.deadlineTime ? ` ${t.deadlineTime}` : ''})</dd>
                  </div>
                ))
              ) : (
                <>
                  <div className="daily-summary-row">
                    <dt>Tugas hari ini</dt>
                    <dd>
                      {submission.adaTugas === 'Tidak ada'
                        ? submission.adaTugas
                        : (submission.customTugas || submission.adaTugas)}
                    </dd>
                  </div>
                  {submission.deadlineDate && (
                    <div className="daily-summary-row">
                      <dt>Deadline tugas</dt>
                      <dd>
                        {submission.deadlineDate}
                        {submission.tasks?.[0]?.deadlineTime ? ` · ${submission.tasks[0].deadlineTime} WIB` : ''}
                      </dd>
                    </div>
                  )}
                </>
              )}
            </dl>

            <button type="button" className="primary-btn" onClick={onGoToHome}>
              Beri Makan Kucing di Home
            </button>
          </div>
        ) : (
          <form className="daily-form-card" onSubmit={handleSubmit} noValidate>
            <div className="daily-quota-pill">
              Pengisian hari ini: <strong>{submissionsToday}/{dailyLimit}</strong> (sisa {remainingToday}x)
            </div>
            <fieldset className="question-group">
              <legend className="question-legend">1. Hari ini masuk kuliah?</legend>
              <div className="choice-grid choice-grid-2">
                {['Ya', 'Libur'].map((opt) => {
                  const selected = masukKuliah === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      className={`choice-btn ${selected ? 'is-selected' : ''}`}
                      aria-pressed={selected}
                      onClick={() => setMasukKuliah(opt)}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="question-group">
              <legend className="question-legend">2. Apakah hari ini ada tugas?</legend>
              <div className="choice-grid choice-grid-2">
                {['Tidak ada', 'Tugas teori', 'Laprak', 'Isi sendiri'].map((opt) => {
                  const selected = adaTugas === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      className={`choice-btn ${selected ? 'is-selected' : ''}`}
                      aria-pressed={selected}
                      onClick={() => handleSelectAdaTugas(opt)}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {adaTugas !== 'Tidak ada' && (
              <div className="custom-tasks-stack">
                {customTasks.map((item, idx) => (
                  <div
                    key={item.id}
                    className={`custom-task-group ${idx > 0 ? 'has-divider' : ''}`}
                  >
                    <div className="form-field">
                      <label htmlFor={`custom-task-input-${item.id}`}>
                        {idx === 0 ? 'Nama tugas Anda' : `Nama tugas ${idx + 1}`}
                      </label>
                      <div className="form-input-with-action">
                        <input
                          id={`custom-task-input-${item.id}`}
                          type="text"
                          placeholder={
                            idx === 0
                              ? 'Contoh: Presentasi Basis Data'
                              : adaTugas === 'Isi sendiri'
                                ? 'Contoh: Tugas Tambahan'
                                : `Contoh: ${adaTugas} Tambahan`
                          }
                          maxLength={80}
                          value={item.title}
                          onChange={(e) => updateCustomTask(item.id, 'title', e.target.value)}
                          required
                        />
                        {idx === 0 ? (
                          <button
                            type="button"
                            className="form-inline-plus-btn"
                            aria-label="Tambah tugas lagi"
                            title="Tambah tugas"
                            disabled={customTasks.length >= 20}
                            onClick={addCustomTask}
                          >
                            +
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="form-inline-remove-btn"
                            aria-label={`Hapus tugas ${idx + 1}`}
                            title="Hapus tugas"
                            onClick={() => removeCustomTask(item.id)}
                          >
                            ×
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="form-field">
                      <label htmlFor={`custom-deadline-input-${item.id}`}>
                        {idx === 0 ? 'Deadline tugas (Tanggal & Jam)' : `Deadline tugas ${idx + 1} (Tanggal & Jam)`}
                      </label>
                      <div className="form-deadline-row">
                        <input
                          id={`custom-deadline-input-${item.id}`}
                          type="date"
                          value={item.deadlineDate}
                          onChange={(e) => updateCustomTask(item.id, 'deadlineDate', e.target.value)}
                          required
                        />
                        <input
                          id={`custom-deadline-time-${item.id}`}
                          type="time"
                          aria-label={`Jam deadline tugas ${idx + 1}`}
                          value={item.deadlineTime}
                          onChange={(e) => updateCustomTask(item.id, 'deadlineTime', e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {formError && (
              <p className="form-error" role="alert">{formError}</p>
            )}

            <div className="daily-form-footer">
              <p className="reward-hint">Hadiah pengisian: +1 Makanan Kucing</p>
              <button type="submit" className="primary-btn" disabled={submitting}>
                {submitting ? 'Menyimpan...' : 'Kirim Form Harian'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
