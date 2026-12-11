import { useEffect, useRef, useState } from 'react';

export function NotesScreen({ notes, onCreateNote, onUpdateNote, onDeleteNote }) {
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const titleInputRef = useRef(null);

  useEffect(() => {
    if (isComposerOpen) {
      setTimeout(() => titleInputRef.current?.focus(), 0);
    }
  }, [isComposerOpen]);

  useEffect(() => {
    if (!isComposerOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closeComposer();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isComposerOpen]);

  function openNewComposer() {
    setEditingId(null);
    setTitle('');
    setContent('');
    setError('');
    setIsComposerOpen(true);
  }

  function openEditComposer(note) {
    setEditingId(note.id);
    setTitle(note.title);
    setContent(note.content);
    setError('');
    setIsComposerOpen(true);
  }

  function closeComposer() {
    setIsComposerOpen(false);
    setEditingId(null);
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim() && !content.trim()) {
      setError('Tulis judul atau isi catatan terlebih dahulu.');
      titleInputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      if (editingId !== null) {
        await onUpdateNote(editingId, { title: title.trim(), content: content.trim() });
      } else {
        await onCreateNote({ title: title.trim(), content: content.trim() });
      }
      closeComposer();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="screen screen-light is-active" aria-labelledby="notes-title">
      <header className="notes-header">
        <span className="header-spacer" aria-hidden="true" />
        <h1 className="screen-title screen-title-dark" id="notes-title">Catatan</h1>
        <button
          type="button"
          className="plus-fab-btn"
          aria-label="Tambah catatan baru"
          title="Tambah catatan"
          onClick={openNewComposer}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>
      </header>

      <div className="notes-body">
        {isComposerOpen && (
          <form className="note-composer-card" onSubmit={handleSubmit} noValidate>
            <div className="form-field">
              <label htmlFor="note-title-input">Judul catatan</label>
              <input
                ref={titleInputRef}
                id="note-title-input"
                type="text"
                placeholder="Contoh: Catatan kuliah hari ini"
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="note-content-input">Isi catatan</label>
              <textarea
                id="note-content-input"
                rows={4}
                placeholder="Tulis catatan harianmu di sini..."
                maxLength={1000}
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="modal-actions">
              <button type="button" className="secondary-text-btn" onClick={closeComposer}>
                Batal
              </button>
              <button type="submit" className="primary-btn" disabled={submitting}>
                {submitting ? 'Menyimpan...' : editingId !== null ? 'Perbarui' : 'Simpan'}
              </button>
            </div>
          </form>
        )}

        {notes.length === 0 ? (
          <div className="state-box">
            <p className="state-title">Belum ada catatan</p>
            <p className="state-desc">Tekan tombol + di atas untuk menulis catatan harian Anda.</p>
          </div>
        ) : (
          <ul className="notes-list">
            {notes.map((note) => (
              <li key={note.id} className="note-card">
                <div className="note-card-head">
                  <strong className="note-card-title">{note.title}</strong>
                  <span className="note-card-date">{note.wibDate}</span>
                </div>
                <p className="note-card-content">{note.content}</p>
                <div className="note-card-actions">
                  <button
                    type="button"
                    className="note-action-btn"
                    onClick={() => openEditComposer(note)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="note-action-btn note-delete-btn"
                    onClick={() => onDeleteNote(note.id)}
                  >
                    Hapus
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
