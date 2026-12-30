
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { supabase } from '../lib/supabase';

type Props = {
  editorialId: string;
  editorialTitle?: string;
  onSaved?: () => void | Promise<void>;
};

type Question = {
  id: string;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string | null;
  difficulty: string | null;
  subject: string | null;
  source: string | null;
  source_url: string | null;
  status: string;
  is_pyq: boolean;
  updated_at: string | null;
};

type Link = {
  id: string;
  question_id: string;
  question_role: string;
  relevance_note: string | null;
  display_order: number;
};

type LinkedQuestion = {
  link: Link;
  question: Question;
};

type Filter = 'all' | 'draft' | 'published';

const letters = ['A', 'B', 'C', 'D'];

const columns =
  'id,question,options,correct_index,explanation,difficulty,subject,source,source_url,status,is_pyq,updated_at';

const panel: CSSProperties = {
  padding: 16,
  marginBottom: 16,
  border: '1px solid rgba(148,163,184,.25)',
  borderRadius: 12,
  minWidth: 0,
  overflowWrap: 'anywhere'
};

const field: CSSProperties = {
  width: '100%',
  padding: 12,
  borderRadius: 8,
  border: '1px solid rgba(148,163,184,.3)',
  background: '#0e1525',
  color: '#e2e8f0',
  boxSizing: 'border-box',
  lineHeight: 1.6
};

const row: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  flexWrap: 'wrap',
  gap: 10,
  marginTop: 12,
  marginBottom: 12
};

const checkboxStyle: CSSProperties = {
  width: 17,
  height: 17,
  flex: '0 0 17px',
  margin: 0,
  accentColor: '#14b8a6'
};

function errorText(error: unknown): string {
  if (
    error &&
    typeof error === 'object' &&
    'message' in error
  ) {
    return String(error.message);
  }

  return String(error);
}

function isEditable(item: LinkedQuestion) {
  return (
    item.question.status === 'draft' &&
    item.link.question_role === 'practice' &&
    item.question.is_pyq === false &&
    item.question.source ===
      'UPSC Study Hub Editorial Practice'
  );
}

function validateQuestion(q: Question) {

  if (q.question.trim().length < 10) {
    throw new Error('Question text is too short.');
  }

  if (
    !Array.isArray(q.options) ||
    q.options.length !== 4 ||
    q.options.some(
      option =>
        typeof option !== 'string' ||
        !option.trim()
    )
  ) {
    throw new Error(
      'Four valid answer options are required.'
    );
  }

  if (
    new Set(
      q.options.map(
        option => option.trim().toLowerCase()
      )
    ).size !== 4
  ) {
    throw new Error(
      'Answer options must be distinct.'
    );
  }

  if (
    !Number.isInteger(q.correct_index) ||
    q.correct_index < 0 ||
    q.correct_index > 3
  ) {
    throw new Error('Invalid correct answer.');
  }

  if ((q.explanation || '').trim().length < 20) {
    throw new Error(
      'A detailed explanation is required.'
    );
  }

  if (
    !['easy', 'medium', 'hard'].includes(
      q.difficulty || ''
    )
  ) {
    throw new Error('Invalid difficulty.');
  }

  if (q.source_url) {

    const url = new URL(q.source_url);

    if (
      !['http:', 'https:'].includes(
        url.protocol
      ) ||
      url.username ||
      url.password
    ) {
      throw new Error('Invalid source URL.');
    }

  }

}

export function EditorialQuestionReview({
  editorialId,
  editorialTitle = '',
  onSaved
}: Props) {

  const [items, setItems] =
    useState<LinkedQuestion[]>([]);

  const [filter, setFilter] =
    useState<Filter>('all');

  const [search, setSearch] =
    useState('');

  const [selected, setSelected] =
    useState<string[]>([]);

  const [editing, setEditing] =
    useState<Question | null>(null);

  const [expanded, setExpanded] =
    useState<string[]>([]);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState('');

  const [message, setMessage] =
    useState('');

  const [missingCount, setMissingCount] =
    useState(0);

  const [loaded, setLoaded] =
    useState(false);

  // ========================================
  // LOAD LINKED QUESTIONS
  // ========================================

  async function loadQuestions() {

    const client = supabase;

    if (!client) {
      throw new Error(
        'Supabase is not configured.'
      );
    }

    const links: Link[] = [];

    let offset = 0;

    while (true) {

      const { data, error: linkError } =
        await client
          .from('editorial_prelims_links')
          .select(
            'id,question_id,question_role,relevance_note,display_order'
          )
          .eq('editorial_id', editorialId)
          .order('display_order')
          .order('id')
          .range(offset, offset + 199);

      if (linkError) throw linkError;

      const batch = (data || []) as Link[];

      links.push(...batch);

      if (batch.length < 200) break;

      offset += 200;

    }

    const ids = [
      ...new Set(
        links.map(link => link.question_id)
      )
    ];

    const questionMap =
      new Map<string, Question>();

    for (
      let index = 0;
      index < ids.length;
      index += 100
    ) {

      const { data, error: questionError } =
        await client
          .from('questions')
          .select(columns)
          .in('id', ids.slice(index, index + 100));

      if (questionError) throw questionError;

      for (const q of (data || []) as Question[]) {
        questionMap.set(q.id, q);
      }

    }

    const linked: LinkedQuestion[] = [];

    for (const link of links) {

      const question =
        questionMap.get(link.question_id);

      if (question) {
        linked.push({ link, question });
      }

    }

    setItems(linked);

    setMissingCount(
      links.length - linked.length
    );

    setSelected([]);
    setLoaded(true);

  }

  async function refresh() {

    setBusy(true);
    setError('');
    setMessage('');
    setLoaded(false);

    try {

      await loadQuestions();

    } catch (reason) {

      setItems([]);
      setError(errorText(reason));

    } finally {

      setBusy(false);

    }

  }

  useEffect(() => {

    setEditing(null);
    setExpanded([]);
    setSelected([]);
    setItems([]);
    setMissingCount(0);

    void refresh();

  }, [editorialId]);

  // ========================================
  // VERIFY EDITORIAL STATUS
  // ========================================

  async function ensureDraft() {

    const client = supabase;

    if (!client) {
      throw new Error(
        'Supabase is not configured.'
      );
    }

    const { data, error: draftError } =
      await client
        .from('editorials')
        .select('id,status')
        .eq('id', editorialId)
        .single();

    if (draftError) throw draftError;

    if (data.status !== 'draft') {
      throw new Error(
        'The editorial must be a draft before modifying its linked questions.'
      );
    }

  }

  async function notifyParent() {

    if (!onSaved) return;

    try {

      await onSaved();

    } catch {

      setError(
        'Changes were saved, but the parent view could not refresh.'
      );

    }

  }

  // ========================================
  // EDIT DRAFT QUESTION
  // ========================================

  function startEdit(item: LinkedQuestion) {

    if (!isEditable(item)) return;

    setEditing({
      ...item.question,
      options: Array.isArray(item.question.options)
        ? [...item.question.options]
        : ['', '', '', '']
    });

    setSelected([]);
    setError('');
    setMessage('');

  }

  function updateOption(
    index: number,
    value: string
  ) {

    setEditing(previous => {

      if (!previous) return previous;

      const options = [...previous.options];

      options[index] = value;

      return {
        ...previous,
        options
      };

    });

  }

  async function saveEdit() {

    const client = supabase;

    if (!client || !editing || busy) return;

    const original = items.find(
      item => item.question.id === editing.id
    );

    if (!original || !isEditable(original)) {
      setError('Question is not editable.');
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');

    try {

      validateQuestion(editing);

      await ensureDraft();

      const payload = {
        question: editing.question.trim(),
        options: editing.options.map(
          option => option.trim()
        ),
        correct_index: editing.correct_index,
        explanation:
          (editing.explanation || '').trim(),
        difficulty: editing.difficulty,
        source_url:
          (editing.source_url || '').trim() || null
      };

      let request = client
        .from('questions')
        .update(payload)
        .eq('id', editing.id)
        .eq('status', 'draft')
        .eq('is_pyq', false)
        .eq(
          'source',
          'UPSC Study Hub Editorial Practice'
        );

      request = editing.updated_at
        ? request.eq(
            'updated_at',
            editing.updated_at
          )
        : request.is('updated_at', null);

      const { error: saveError } =
        await request
          .select('id')
          .single();

      if (saveError) throw saveError;

      setEditing(null);

      setMessage(
        'Question updated successfully.'
      );

      await loadQuestions();

      await notifyParent();

    } catch (reason) {

      setError(errorText(reason));

    } finally {

      setBusy(false);

    }

  }

  // ========================================
  // PUBLISH REVIEWED QUESTIONS
  // ========================================

  async function publishQuestions(ids: string[]) {

    const client = supabase;

    if (
      !client ||
      !ids.length ||
      busy ||
      editing
    ) return;

    const targets = items.filter(
      item => ids.includes(item.question.id)
    );

    if (
      targets.length !== ids.length ||
      targets.some(item => !isEditable(item))
    ) {
      setError(
        'Only original draft practice questions can be published here.'
      );
      return;
    }

    if (
      !window.confirm(
        `Publish ${targets.length} reviewed question(s)? These questions may become available in the student question bank immediately.`
      )
    ) return;

    setBusy(true);
    setError('');
    setMessage('');

    let publishedCount = 0;

    try {

      await ensureDraft();

      for (const item of targets) {
        validateQuestion(item.question);
      }

      for (const item of targets) {

        const q = item.question;

        let request = client
          .from('questions')
          .update({
            status: 'published'
          })
          .eq('id', q.id)
          .eq('status', 'draft')
          .eq('is_pyq', false)
          .eq(
            'source',
            'UPSC Study Hub Editorial Practice'
          );

        request = q.updated_at
          ? request.eq(
              'updated_at',
              q.updated_at
            )
          : request.is('updated_at', null);

        const { error: publishError } =
          await request
            .select('id')
            .single();

        if (publishError) throw publishError;

        publishedCount += 1;

      }

      setMessage(
        `${publishedCount} question(s) published successfully.`
      );

    } catch (reason) {

      setError(
        `${publishedCount} question(s) published before stopping. ${errorText(reason)}`
      );

    } finally {

      try {

        await loadQuestions();

        await notifyParent();

      } catch (reason) {

        setLoaded(false);

        setError(
          `Refresh failed: ${errorText(reason)}`
        );

      }

      setBusy(false);

    }

  }

  // ========================================
  // UNLINK WITHOUT DELETING QUESTION
  // ========================================

  async function unlinkQuestion(
    item: LinkedQuestion
  ) {

    const client = supabase;

    if (!client || busy || editing) return;

    if (
      !window.confirm(
        'Remove this editorial association? The question will remain in the question bank.'
      )
    ) return;

    setBusy(true);
    setError('');
    setMessage('');

    try {

      await ensureDraft();

      const { error: unlinkError } =
        await client
          .from('editorial_prelims_links')
          .delete()
          .eq('id', item.link.id)
          .eq('editorial_id', editorialId)
          .select('id')
          .single();

      if (unlinkError) throw unlinkError;

      setMessage(
        'Question unlinked. Original question retained.'
      );

      await loadQuestions();

      await notifyParent();

    } catch (reason) {

      setError(errorText(reason));

    } finally {

      setBusy(false);

    }

  }

  // ========================================
  // FILTERS AND COUNTS
  // ========================================

  const draftCount = items.filter(
    item => item.question.status === 'draft'
  ).length;

  const publishedCount = items.filter(
    item => item.question.status === 'published'
  ).length;

  const visibleItems = items.filter(item => {

    const matchesStatus =
      filter === 'all' ||
      item.question.status === filter;

    const matchesSearch =
      item.question.question
        .toLowerCase()
        .includes(search.toLowerCase().trim());

    return matchesStatus && matchesSearch;

  });

  function toggleSelection(id: string) {

    setSelected(previous =>
      previous.includes(id)
        ? previous.filter(value => value !== id)
        : [...previous, id]
    );

  }

  function togglePreview(id: string) {

    setExpanded(previous =>
      previous.includes(id)
        ? previous.filter(value => value !== id)
        : [...previous, id]
    );

  }

  // ========================================
  // USER INTERFACE
  // ========================================

  return (

    <section style={panel}>

      <span className="eyebrow">
        UPSC STUDY HUB
      </span>

      <h2>Question Review Centre</h2>

      <p>
        Review, correct and publish linked
        Prelims practice questions.
      </p>

      <div style={panel}>

        <small>Selected Editorial</small>

        <h3>
          {editorialTitle || editorialId}
        </h3>

        <small>
          Only original draft practice questions
          can be edited or published here.
        </small>

      </div>

      {error && (

        <div
          role="alert"
          style={{
            ...panel,
            color: '#fca5a5',
            whiteSpace: 'pre-wrap'
          }}
        >
          {error}
        </div>

      )}

      {message && (

        <div
          role="status"
          style={{
            ...panel,
            color: '#6ee7b7'
          }}
        >
          {message}
        </div>

      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            'repeat(auto-fit, minmax(110px, 1fr))',
          gap: 10
        }}
      >

        {[
          ['Linked MCQs', items.length],
          ['Draft', draftCount],
          ['Published', publishedCount],
          ['Reviewed', selected.length]
        ].map(([label, value]) => (

          <div key={label} style={panel}>

            <small>{label}</small>

            <h2 style={{ color: '#5eead4' }}>
              {value}
            </h2>

          </div>

        ))}

      </div>

      <div style={row}>

        {(
          ['all', 'draft', 'published'] as Filter[]
        ).map(value => (

          <button
            key={value}
            type="button"
            disabled={busy || Boolean(editing)}
            className={
              filter === value
                ? 'primary-btn'
                : 'secondary-btn'
            }
            onClick={() => {

              setFilter(value);
              setSelected([]);

            }}
          >
            {value === 'all'
              ? 'All Questions'
              : value === 'draft'
                ? 'Draft'
                : 'Published'}
          </button>

        ))}

        <button
          type="button"
          className="secondary-btn"
          disabled={busy || Boolean(editing)}
          onClick={() => void refresh()}
        >
          Refresh Questions
        </button>

      </div>

      <input
        style={field}
        value={search}
        disabled={busy || Boolean(editing)}
        placeholder="Search linked questions..."
        onChange={event => {

          setSearch(event.target.value);
          setSelected([]);

        }}
      />

      {missingCount > 0 && (

        <p style={{ color: '#fbbf24' }}>
          {missingCount} linked question(s)
          could not be loaded.
        </p>

      )}

      {busy && (
        <p>Processing request...</p>
      )}

      {loaded &&
        !busy &&
        items.length === 0 && (

          <div style={panel}>

            <h3>No Linked Questions Found</h3>

            <p>
              Import Prelims MCQs or link existing
              questions to this editorial first.
            </p>

          </div>

        )}

      {editing && (

        <fieldset
          disabled={busy}
          style={{
            ...panel,
            marginTop: 16
          }}
        >

          <h3>Edit Draft Question</h3>

          <label>Question Text</label>

          <textarea
            style={{
              ...field,
              minHeight: 180
            }}
            value={editing.question}
            onChange={event =>
              setEditing({
                ...editing,
                question: event.target.value
              })
            }
          />

          {letters.map((letter, index) => (

            <div
              key={letter}
              style={{ marginTop: 12 }}
            >

              <label>
                Option {letter}
              </label>

              <textarea
                style={field}
                value={editing.options[index] || ''}
                onChange={event =>
                  updateOption(
                    index,
                    event.target.value
                  )
                }
              />

            </div>

          ))}

          <label>Correct Answer</label>

          <select
            style={field}
            value={editing.correct_index}
            onChange={event =>
              setEditing({
                ...editing,
                correct_index:
                  Number(event.target.value)
              })
            }
          >

            {letters.map((letter, index) => (

              <option key={letter} value={index}>
                Option {letter}
              </option>

            ))}

          </select>

          <label>Difficulty</label>

          <select
            style={field}
            value={editing.difficulty || 'medium'}
            onChange={event =>
              setEditing({
                ...editing,
                difficulty: event.target.value
              })
            }
          >

            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>

          </select>

          <label>Detailed Explanation</label>

          <textarea
            style={{
              ...field,
              minHeight: 220
            }}
            value={editing.explanation || ''}
            onChange={event =>
              setEditing({
                ...editing,
                explanation: event.target.value
              })
            }
          />

          <label>Source URL</label>

          <input
            style={field}
            value={editing.source_url || ''}
            onChange={event =>
              setEditing({
                ...editing,
                source_url: event.target.value
              })
            }
          />

          <div style={row}>

            <button
              type="button"
              className="primary-btn"
              onClick={() => void saveEdit()}
            >
              Save Draft Changes
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => setEditing(null)}
            >
              Cancel Editing
            </button>

          </div>

        </fieldset>

      )}

      {!editing && loaded && (

        <>

          <div style={row}>

            <button
              type="button"
              className="secondary-btn"
              disabled={busy || !selected.length}
              onClick={() => setSelected([])}
            >
              Clear Review Selection
            </button>

            <button
              type="button"
              className="primary-btn"
              disabled={busy || !selected.length}
              onClick={() =>
                void publishQuestions(selected)
              }
            >
              Publish {selected.length}
              {' '}Reviewed Questions
            </button>

          </div>

          {visibleItems.map((item, index) => {

            const q = item.question;

            const open =
              expanded.includes(q.id);

            const reviewed =
              selected.includes(q.id);

            const editable =
              isEditable(item);

            return (

              <article
                key={item.link.id}
                style={panel}
              >

                <small
                  style={{
                    color:
                      q.status === 'published'
                        ? '#6ee7b7'
                        : '#fbbf24'
                  }}
                >
                  Question {index + 1}
                  {' · '}
                  {q.status.toUpperCase()}
                  {' · '}
                  {q.difficulty || 'Unclassified'}
                </small>

                <p>
                  {item.link.question_role ===
                    'related_pyq'
                    ? 'Related PYQ'
                    : 'Practice Question'}
                </p>

                <h3
                  style={{
                    whiteSpace: 'pre-wrap',
                    lineHeight: 1.7
                  }}
                >
                  {q.question}
                </h3>

                <div style={row}>

                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() =>
                      togglePreview(q.id)
                    }
                  >
                    {open
                      ? 'Hide Answer'
                      : 'Preview Answer'}
                  </button>

                  {editable && (

                    <button
                      type="button"
                      className="secondary-btn"
                      disabled={busy}
                      onClick={() =>
                        startEdit(item)
                      }
                    >
                      Edit Question
                    </button>

                  )}

                  <button
                    type="button"
                    className="secondary-btn"
                    disabled={busy}
                    onClick={() =>
                      void unlinkQuestion(item)
                    }
                  >
                    Unlink
                  </button>

                </div>

                {open && (

                  <div style={panel}>

                    {Array.isArray(q.options) &&
                      q.options.map(
                        (option, optionIndex) => (

                          <div
                            key={optionIndex}
                            style={{
                              padding: 12,
                              marginBottom: 8,
                              borderRadius: 8,
                              whiteSpace: 'pre-wrap',
                              background:
                                optionIndex ===
                                  q.correct_index
                                  ? 'rgba(16,185,129,.12)'
                                  : 'transparent',
                              border:
                                optionIndex ===
                                  q.correct_index
                                  ? '1px solid #10b981'
                                  : '1px solid rgba(148,163,184,.2)'
                            }}
                          >

                            {letters[optionIndex]}.
                            {' '}
                            {option}

                            {optionIndex ===
                              q.correct_index &&
                              ' — Correct Answer'}

                          </div>

                        )
                      )}

                    <h4>Detailed Explanation</h4>

                    <p
                      style={{
                        whiteSpace: 'pre-wrap',
                        lineHeight: 1.7
                      }}
                    >
                      {q.explanation ||
                        'Explanation missing.'}
                    </p>

                    <h4>Editorial Relevance</h4>

                    <p>
                      {item.link.relevance_note ||
                        'No relevance note.'}
                    </p>

                    <h4>Source Reference</h4>

                    <p>
                      {q.source_url ||
                        'Source URL not provided.'}
                    </p>

                    {editable && (

                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: 10
                        }}
                      >

                        <input
                          type="checkbox"
                          style={checkboxStyle}
                          disabled={busy}
                          checked={reviewed}
                          onChange={() =>
                            toggleSelection(q.id)
                          }
                        />

                        <span>
                          I have reviewed the question,
                          all options, correct answer,
                          explanation and source.
                        </span>

                      </label>

                    )}

                  </div>

                )}

                {editable && (

                  <button
                    type="button"
                    className="primary-btn"
                    disabled={busy || !reviewed}
                    onClick={() =>
                      void publishQuestions([q.id])
                    }
                  >
                    Publish Reviewed Question
                  </button>

                )}

              </article>

            );

          })}

        </>

      )}

    </section>

  );

}

export default EditorialQuestionReview;
