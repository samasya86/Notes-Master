import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  FileText,
  LogOut,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { generateTodoListFromTitle } from '../lib/gemini';

function formatTimestamp(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function NotesWorkspace({ user }) {
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  // Selection & editing state
  const [selectedId, setSelectedId] = useState(null);
  const [mode, setMode] = useState('view'); // 'view' | 'create' | 'edit'
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');

  useEffect(() => {
    fetchNotes();
  }, [user.id]);

  async function fetchNotes() {
    setLoading(true);
    setError('');
    try {
      const { data, error: fetchError } = await supabase
        .from('notes')
        .select('id, title, body, created_at, updated_at')
        .order('updated_at', { ascending: false });

      if (fetchError) throw fetchError;
      setNotes(data || []);
      if (data && data.length > 0) {
        setSelectedId((prev) =>
          prev && data.some((n) => n.id === prev) ? prev : data[0].id
        );
      } else {
        setSelectedId(null);
      }
    } catch (err) {
      setError(err.message || 'Failed to load notes.');
    } finally {
      setLoading(false);
    }
  }

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)
    );
  }, [notes, search]);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedId) || null,
    [notes, selectedId]
  );

  function startCreate() {
    setError('');
    setMode('create');
    setDraftTitle('');
    setDraftBody('');
  }

  function startEdit(note) {
    setError('');
    setSelectedId(note.id);
    setMode('edit');
    setDraftTitle(note.title);
    setDraftBody(note.body);
  }

  function cancelDraft() {
    setError('');
    setMode('view');
    setDraftTitle('');
    setDraftBody('');
  }

  async function handleGenerateSteps() {
    setError('');
    const title = draftTitle.trim();
    if (!title) {
      setError('Please enter a note title before generating steps.');
      return;
    }

    setGenerating(true);
    try {
      const checklist = await generateTodoListFromTitle(title);
      setDraftBody(checklist);
    } catch (err) {
      setError(err.message || 'Could not generate steps with Gemini.');
    } finally {
      setGenerating(false);
    }
  }

  function selectNote(note) {
    setError('');
    setSelectedId(note.id);
    setMode('view');
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');

    const title = draftTitle.trim();
    const body = draftBody.trimEnd();

    if (!title) {
      setError('Please enter a note title.');
      return;
    }

    setSaving(true);
    try {
      if (mode === 'create') {
        const { data, error: insertError } = await supabase
          .from('notes')
          .insert({ title, body })
          .select('id, title, body, created_at, updated_at')
          .single();

        if (insertError) throw insertError;

        setNotes((prev) => [data, ...prev]);
        setSelectedId(data.id);
        setMode('view');
      } else if (mode === 'edit' && selectedNote) {
        const { data, error: updateError } = await supabase
          .from('notes')
          .update({ title, body })
          .eq('id', selectedNote.id)
          .select('id, title, body, created_at, updated_at')
          .single();

        if (updateError) throw updateError;

        setNotes((prev) =>
          [data, ...prev.filter((n) => n.id !== data.id)]
        );
        setSelectedId(data.id);
        setMode('view');
      }
    } catch (err) {
      setError(err.message || 'Could not save your note.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(note) {
    setError('');
    setSaving(true);
    try {
      const { error: deleteError } = await supabase
        .from('notes')
        .delete()
        .eq('id', note.id);

      if (deleteError) throw deleteError;

      const remaining = notes.filter((n) => n.id !== note.id);
      setNotes(remaining);
      setSelectedId(remaining.length > 0 ? remaining[0].id : null);
      setMode('view');
    } catch (err) {
      setError(err.message || 'Could not delete the note.');
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  const isEditingOrCreating = mode === 'create' || mode === 'edit';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-left">
          <div className="brand-badge small">
            <FileText size={16} />
          </div>
          <span className="topbar-title">Master Notes</span>
        </div>

        <div className="topbar-right">
          <span className="user-pill" title={user.email}>
            {user.email}
          </span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={startCreate}
          >
            <Plus size={16} />
            <span>New Note</span>
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleLogout}
            title="Log out"
          >
            <LogOut size={16} />
            <span className="hide-sm">Log Out</span>
          </button>
        </div>
      </header>

      <main className="workspace">
        <aside className="sidebar">
          <div className="search-box">
            <Search size={15} className="search-icon" />
            <input
              type="search"
              placeholder="Search notes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="notes-list">
            {loading ? (
              <p className="muted-state">Loading your notes...</p>
            ) : filteredNotes.length === 0 ? (
              <div className="muted-state">
                {notes.length === 0
                  ? 'No notes yet. Click "New Note" to create your first one.'
                  : 'No notes match your search.'}
              </div>
            ) : (
              filteredNotes.map((note) => {
                const active = mode !== 'create' && note.id === selectedId;
                return (
                  <button
                    key={note.id}
                    type="button"
                    className={`note-item ${active ? 'active' : ''}`}
                    onClick={() => selectNote(note)}
                  >
                    <div className="note-item-title">{note.title}</div>
                    <div className="note-item-snippet">
                      {note.body ? note.body : 'Empty note'}
                    </div>
                    <div className="note-item-date">
                      {formatTimestamp(note.updated_at)}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <section className="editor-pane">
          {error && <div className="banner banner-error">{error}</div>}

          {isEditingOrCreating ? (
            <form onSubmit={handleSave} className="note-editor">
              <div className="editor-header">
                <span className="editor-mode-label">
                  {mode === 'create' ? 'New Note' : 'Editing Note'}
                </span>
                <div className="editor-actions">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={cancelDraft}
                    disabled={saving}
                  >
                    <X size={16} />
                    <span>Cancel</span>
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={saving}
                  >
                    <Check size={16} />
                    <span>
                      {saving
                        ? 'Saving...'
                        : mode === 'create'
                        ? 'Save Note'
                        : 'Save Changes'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="title-row">
                <input
                  type="text"
                  className="title-input"
                  placeholder="Note title..."
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  autoFocus
                />
                <button
                  type="button"
                  className="btn btn-ai"
                  onClick={handleGenerateSteps}
                  disabled={generating || saving}
                  title="Generate a to-do list from the title using Gemini"
                >
                  <Sparkles size={15} />
                  <span>{generating ? 'Generating...' : 'Generate'}</span>
                </button>
              </div>

              <textarea
                className="body-textarea"
                placeholder="Write your note here..."
                value={draftBody}
                onChange={(e) => setDraftBody(e.target.value)}
              />
            </form>
          ) : selectedNote ? (
            <article className="note-reader">
              <div className="editor-header">
                <span className="note-timestamps">
                  Updated {formatTimestamp(selectedNote.updated_at)}
                </span>
                <div className="editor-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => startEdit(selectedNote)}
                    disabled={saving}
                  >
                    <Pencil size={15} />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-ghost"
                    onClick={() => handleDelete(selectedNote)}
                    disabled={saving}
                    title="Delete note"
                  >
                    <Trash2 size={15} />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              <h1 className="reader-title">{selectedNote.title}</h1>
              <div className="reader-body">
                {selectedNote.body || (
                  <span className="empty-body">This note has no body text.</span>
                )}
              </div>
            </article>
          ) : (
            <div className="empty-pane">
              <FileText size={36} className="empty-icon" />
              <h2>Select or create a note</h2>
              <p>
                Your notes are saved securely to your account and will be waiting
                whenever you log back in.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={startCreate}
              >
                <Plus size={16} />
                <span>Create your first note</span>
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
