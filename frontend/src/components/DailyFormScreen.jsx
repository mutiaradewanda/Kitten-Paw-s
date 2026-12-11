import { useEffect, useState } from 'react';
import { getCountdownToWibMidnight, getWibNowParts } from '../api.js';

export function DailyFormScreen({ formState, onSubmitForm, onGoToHome }) {
  const [masukKuliah, setMasukKuliah] = useState('Ya');
  const [adaTugas, setAdaTugas] = useState('Tidak ada');
  const [customTugas, setCustomTugas] = useState('');
  const [deadlineDate, setDeadlineDate] = useState(() => getWibNowParts().wibDate);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [countdown, setCountdown] = useState(() => getCountdownToWibMidnight());

  useEffect(() => {
    const id = setInterval(() => {
      setCountdown(getCountdownToWibMidnight());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const submittedToday = Boolean(formState && formState.submittedToday);
  const submission = formState && formState.submission;

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');

    if (adaTugas === 'Isi sendiri' && !customTugas.trim()) {
      setFormError('Silakan tulis nama tugas Anda.');
      return;
    }
    if (adaTugas !== 'Tidak ada' && !deadlineDate) {
      setFormError('Pilih tanggal deadline tugas.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitForm({
        masukKuliah,
        adaTugas,
        customTugas: adaTugas === 'Isi sendiri' ? customTugas.trim() : '',
        deadlineDate: adaTugas !== 'Tidak ada' ? deadlineDate : '',
      });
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
        <p className="screen-subtitle">
          {formState?.wibDate || getWibNowParts().wibDate} (Reset 00:00 WIB: {countdown})
        </p>
      </header>

      <div className="form-screen-body">
        {submittedToday && submission ? (
          <div className="daily-done-card">
            <div className="daily-done-badge">Sudah diisi hari ini</div>
            <h2 className="daily-done-title">+1 Makanan Kucing diterima!</h2>
            <p className="daily-done-desc">
              Form harian hanya dapat diisi 1 kali per hari dan akan reset otomatis pukul 00.00 WIB.
            </p>

            <dl className="daily-summary-list">
              <div className="daily-summary-row">
                <dt>Hari ini masuk kuliah?</dt>
                <dd>{submission.masukKuliah}</dd>
              </div>
              <div className="daily-summary-row">
                <dt>Tugas hari ini</dt>
                <dd>
                  {submission.adaTugas === 'Isi sendiri'
                    ? submission.customTugas
                    : submission.adaTugas}
                </dd>
              </div>
              {submission.deadlineDate && (
                <div className="daily-summary-row">
                  <dt>Deadline tugas</dt>
                  <dd>{submission.deadlineDate}</dd>
                </div>
              )}
            </dl>

            <button type="button" className="primary-btn" onClick={onGoToHome}>
              Beri Makan Kucing di Home
            </button>
          </div>
        ) : (
          <form className="daily-form-card" onSubmit={handleSubmit} noValidate>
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
                      onClick={() => setAdaTugas(opt)}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {adaTugas === 'Isi sendiri' && (
              <div className="form-field">
                <label htmlFor="custom-task-input">Nama tugas Anda</label>
                <input
                  id="custom-task-input"
                  type="text"
                  placeholder="Contoh: Presentasi Basis Data"
                  maxLength={80}
                  value={customTugas}
                  onChange={(e) => setCustomTugas(e.target.value)}
                  required
                />
              </div>
            )}

            {adaTugas !== 'Tidak ada' && (
              <div className="form-field">
                <label htmlFor="form-deadline-input">Tanggal deadline tugas</label>
                <input
                  id="form-deadline-input"
                  type="date"
                  value={deadlineDate}
                  onChange={(e) => setDeadlineDate(e.target.value)}
                  required
                />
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
