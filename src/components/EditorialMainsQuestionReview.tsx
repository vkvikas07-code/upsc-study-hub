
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
  question_type: string;
  section_type: string;
  gs_paper: string;
  subject: string;
  topic: string | null;
  syllabus_link: string | null;
  directive: string | null;
  marks: number;
  word_limit: number;
  difficulty: string;
  source: string | null;
  source_url: string | null;
  status: string;
  updated_at: string;
};

type Solution = {
  question_id: string;
  answer_framework: string | null;
  key_points: string | null;
  introduction_hint: string | null;
  conclusion_hint: string | null;
};

type Link = {
  id: string;
  question_id: string;
  question_role: string;
  relevance_note: string | null;
  display_order: number;
};

type ReviewItem = {
  link: Link;
  question: Question;
  solution: Solution | null;
};

const SOURCE =
  'UPSC Study Hub Editorial Practice';

const PAPERS = [
  'GS-I',
  'GS-II',
  'GS-III',
  'GS-IV'
];

const panel: CSSProperties = {
  padding: 16,
  border: '1px solid rgba(148,163,184,.25)',
  borderRadius: 12,
  marginBottom: 16,
  minWidth: 0,
  overflowWrap: 'anywhere',
  boxSizing: 'border-box'
};

const row: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 10,
  margin: '12px 0'
};

const field: CSSProperties = {
  width: '100%',
  padding: 10,
  borderRadius: 8,
  border: '1px solid rgba(148,163,184,.3)',
  background: '#0e1525',
  color: '#e2e8f0',
  lineHeight: 1.7,
  boxSizing: 'border-box'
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

function wordCount(value: string): number {
  return value.trim()
    ? value.trim().split(/\s+/).length
    : 0;
}

function isEditable(item: ReviewItem): boolean {
  return (
    item.question.status === 'draft' &&
    item.question.question_type === 'practice' &&
    item.question.section_type === 'gs' &&
    item.question.source === SOURCE &&
    item.link.question_role === 'practice'
  );
}

function hasCompleteSolution(
  solution: Solution | null
): boolean {
  return Boolean(
    solution &&
    (solution.answer_framework || '').trim().length >= 100 &&
    (solution.key_points || '').trim().length >= 20 &&
    (solution.introduction_hint || '').trim().length >= 20 &&
    (solution.conclusion_hint || '').trim().length >= 20
  );
}

function validSource(value: string | null): boolean {
  try {
    const url = new URL(value || '');

    return (
      ['http:', 'https:'].includes(url.protocol) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

function canPublish(item: ReviewItem): boolean {
  const q = item.question;

  return (
    isEditable(item) &&
    hasCompleteSolution(item.solution) &&
    q.question.trim().length >= 20 &&
    PAPERS.includes(q.gs_paper) &&
    Boolean(q.subject.trim()) &&
    Boolean(q.directive?.trim()) &&
    Boolean(q.syllabus_link?.trim()) &&
    validSource(q.source_url) &&
    (item.link.relevance_note || '').trim().length >= 10 &&
    (
      (q.marks === 10 && q.word_limit === 150) ||
      (q.marks === 15 && q.word_limit === 250)
    )
  );
}

export function EditorialMainsQuestionReview({
  editorialId,
  editorialTitle = '',
  onSaved
}: Props) {

  const [items, setItems] =
    useState<ReviewItem[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState('');

  const [message, setMessage] =
    useState('');

  const [search, setSearch] =
    useState('');

  const [paperFilter, setPaperFilter] =
    useState('all');

  const [statusFilter, setStatusFilter] =
    useState('all');

  const [reviewed, setReviewed] =
    useState<string[]>([]);

  const [expanded, setExpanded] =
    useState<string[]>([]);

  const [missing, setMissing] =
    useState(0);

  const [editing, setEditing] =
    useState<Solution | null>(null);

  const [editorialStatus, setEditorialStatus] =
    useState('');

  // ======================================
  // LOAD LINKED QUESTIONS AND SOLUTIONS
  // ======================================

  async function fetchItems() {

    const client = supabase;

    if (!client) {
      throw new Error('Supabase is not configured.');
    }

    const {
      data: editorial,
      error: editorialError
    } = await client
      .from('editorials')
      .select('id,status')
      .eq('id', editorialId)
      .single();

    if (editorialError) throw editorialError;

    const links: Link[] = [];
    const pageSize = 200;

    for (let start = 0; ; start += pageSize) {

      const { data, error } = await client
        .from('editorial_mains_links')
        .select(
          'id,question_id,question_role,relevance_note,display_order'
        )
        .eq('editorial_id', editorialId)
        .order('display_order', { ascending: true })
        .order('id', { ascending: true })
        .range(start, start + pageSize - 1);

      if (error) throw error;

      const page = (data || []) as Link[];

      links.push(...page);

      if (page.length < pageSize) break;
    }

    const ids = [
      ...new Set(links.map(link => link.question_id))
    ];

    const questionMap =
      new Map<string, Question>();

    const solutionMap =
      new Map<string, Solution>();

    for (let start = 0; start < ids.length; start += 100) {

      const batch = ids.slice(start, start + 100);

      const [questionResponse, solutionResponse] =
        await Promise.all([

          client
            .from('mains_questions')
            .select(
              'id,question,question_type,section_type,gs_paper,subject,topic,syllabus_link,directive,marks,word_limit,difficulty,source,source_url,status,updated_at'
            )
            .in('id', batch),

          client
            .from('mains_question_solutions')
            .select(
              'question_id,answer_framework,key_points,introduction_hint,conclusion_hint'
            )
            .in('question_id', batch)

        ]);

      if (questionResponse.error) {
        throw questionResponse.error;
      }

      if (solutionResponse.error) {
        throw solutionResponse.error;
      }

      for (const q of (
        questionResponse.data || []
      ) as Question[]) {

        questionMap.set(q.id, q);

      }

      for (const s of (
        solutionResponse.data || []
      ) as Solution[]) {

        solutionMap.set(s.question_id, s);

      }
    }

    const result: ReviewItem[] = [];

    let missingCount = 0;

    for (const link of links) {

      const question =
        questionMap.get(link.question_id);

      if (!question) {

        missingCount++;

        continue;

      }

      result.push({
        link,
        question,
        solution:
          solutionMap.get(question.id) || null
      });

    }

    return {
      items: result,
      missing: missingCount,
      status: String(editorial.status)
    };

  }

  async function load() {

    setLoading(true);
    setError('');
    setReviewed([]);

    try {

      const result = await fetchItems();

      setItems(result.items);
      setMissing(result.missing);
      setEditorialStatus(result.status);

    } catch (error) {

      setItems([]);
      setError(errorText(error));

    } finally {

      setLoading(false);

    }

  }

  useEffect(() => {

    let active = true;

    setLoading(true);
    setError('');
    setItems([]);
    setReviewed([]);
    setExpanded([]);
    setEditing(null);

    void fetchItems()
      .then(result => {

        if (!active) return;

        setItems(result.items);
        setMissing(result.missing);
        setEditorialStatus(result.status);

      })
      .catch(error => {

        if (active) {
          setError(errorText(error));
        }

      })
      .finally(() => {

        if (active) setLoading(false);

      });

    return () => {
      active = false;
    };

  }, [editorialId]);

  // ======================================
  // VERIFY EDITORIAL STATUS
  // ======================================

  async function ensureDraftEditorial() {

    const client = supabase;

    if (!client) {
      throw new Error('Supabase is not configured.');
    }

    const { data, error } = await client
      .from('editorials')
      .select('status')
      .eq('id', editorialId)
      .single();

    if (error) throw error;

    if (data.status !== 'draft') {
      throw new Error(
        'Only draft editorials can be modified here.'
      );
    }

  }

  // ======================================
  // EDIT PROTECTED MODEL ANSWER
  // ======================================

  async function saveSolution() {

    const client = supabase;

    if (!client || !editing || busy) return;

    const item = items.find(
      value =>
        value.question.id === editing.question_id
    );

    if (
      !item ||
      !isEditable(item) ||
      !hasCompleteSolution(editing)
    ) {

      setError(
        'Complete all model-answer fields before saving.'
      );

      return;

    }

    setBusy(true);
    setError('');
    setMessage('');

    try {

      await ensureDraftEditorial();

      const { data: current, error: currentError } =
        await client
          .from('mains_questions')
          .select('id,status,source,question_type,updated_at')
          .eq('id', editing.question_id)
          .single();

      if (currentError) throw currentError;

      if (
        current.status !== 'draft' ||
        current.source !== SOURCE ||
        current.question_type !== 'practice' ||
        current.updated_at !== item.question.updated_at
      ) {

        throw new Error(
          'Question has changed. Refresh before editing.'
        );

      }

      const { data: links, error: linkError } =
        await client
          .from('editorial_mains_links')
          .select('id,editorial_id,question_role')
          .eq('question_id', editing.question_id);

      if (linkError) throw linkError;

      if (
        !links ||
        links.length !== 1 ||
        links[0].editorial_id !== editorialId ||
        links[0].question_role !== 'practice'
      ) {

        throw new Error(
          'Shared or unlinked questions cannot be edited here.'
        );

      }

      let query = client
        .from('mains_question_solutions')
        .update({
          answer_framework:
            editing.answer_framework?.trim(),
          key_points:
            editing.key_points?.trim(),
          introduction_hint:
            editing.introduction_hint?.trim(),
          conclusion_hint:
            editing.conclusion_hint?.trim()
        })
        .eq('question_id', editing.question_id);

      const original = item.solution;

      if (!original) {
        throw new Error(
          'Solution record is missing.'
        );
      }

      const keys = [
        'answer_framework',
        'key_points',
        'introduction_hint',
        'conclusion_hint'
      ] as const;

      for (const key of keys) {

        const oldValue = original[key];

        query = oldValue === null
          ? query.is(key, null)
          : query.eq(key, oldValue);

      }

      const { error: saveError } = await query
        .select('question_id')
        .single();

      if (saveError) throw saveError;

      setEditing(null);

      setMessage(
        'Protected model answer updated successfully.'
      );

      await load();

      if (onSaved) {

        try {
          await onSaved();
        } catch {
          setError(
            'Answer saved, but parent view refresh failed.'
          );
        }

      }

    } catch (error) {

      setError(errorText(error));

    } finally {

      setBusy(false);

    }

  }

  // ======================================
  // REVIEW AND PUBLICATION
  // ======================================

  async function publishQuestions(ids: string[]) {

    const client = supabase;

    if (!client || busy || !ids.length) return;

    const selected = items.filter(
      item => ids.includes(item.question.id)
    );

    if (
      selected.length !== ids.length ||
      selected.some(
        item =>
          !canPublish(item) ||
          !reviewed.includes(item.question.id)
      )
    ) {

      setError(
        'Every selected question must be complete and reviewed.'
      );

      return;

    }

    if (
      !window.confirm(
        `Publish ${selected.length} reviewed Mains question(s)? Published questions may become visible in the general Mains practice bank.`
      )
    ) return;

    setBusy(true);
    setError('');
    setMessage('');

    let published = 0;

    try {

      for (const item of selected) {

        await ensureDraftEditorial();

        const q = item.question;

        const {
          data: latestSolution,
          error: solutionError
        } = await client
          .from('mains_question_solutions')
          .select(
            'question_id,answer_framework,key_points,introduction_hint,conclusion_hint'
          )
          .eq('question_id', q.id)
          .single();

        if (solutionError) throw solutionError;

        const currentSolution =
          latestSolution as Solution;

        if (
          !hasCompleteSolution(currentSolution) ||
          currentSolution.answer_framework !==
            item.solution?.answer_framework ||
          currentSolution.key_points !==
            item.solution?.key_points ||
          currentSolution.introduction_hint !==
            item.solution?.introduction_hint ||
          currentSolution.conclusion_hint !==
            item.solution?.conclusion_hint
        ) {

          throw new Error(
            'Model answer changed. Review it again.'
          );

        }

        const {
          data: links,
          error: linkError
        } = await client
          .from('editorial_mains_links')
          .select('id,editorial_id,question_role,relevance_note')
          .eq('question_id', q.id);

        if (linkError) throw linkError;

        if (
          !links ||
          links.length !== 1 ||
          links[0].id !== item.link.id ||
          links[0].editorial_id !== editorialId ||
          links[0].question_role !== 'practice' ||
          links[0].relevance_note !==
            item.link.relevance_note
        ) {

          throw new Error(
            'Editorial linkage changed or question is shared.'
          );

        }

        const { error: publishError } =
          await client
            .from('mains_questions')
            .update({
              status: 'published'
            })
            .eq('id', q.id)
            .eq('status', 'draft')
            .eq('source', SOURCE)
            .eq('question_type', 'practice')
            .eq('updated_at', q.updated_at)
            .select('id')
            .single();

        if (publishError) throw publishError;

        published++;

      }

      setMessage(
        `${published} Mains question(s) published successfully.`
      );

      await load();

    } catch (error) {

      await load();

      setError(
        `${published} of ${selected.length} questions published. ${errorText(error)}`
      );

    } finally {

      setBusy(false);

      if (published > 0 && onSaved) {

        try {
          await onSaved();
        } catch {
          setError(previous =>
            `${previous}\nParent view refresh failed.`.trim()
          );
        }

      }

    }

  }

  // ======================================
  // FILTERS AND COUNTERS
  // ======================================

  const drafts = items.filter(
    item => item.question.status === 'draft'
  ).length;

  const published = items.filter(
    item => item.question.status === 'published'
  ).length;

  const complete = items.filter(
    item => hasCompleteSolution(item.solution)
  ).length;

  const selectedIds = items
    .filter(
      item =>
        reviewed.includes(item.question.id) &&
        canPublish(item)
    )
    .map(item => item.question.id);

  const filtered = items.filter(item => {

    const q = item.question;

    const matchesSearch = [
      q.question,
      q.subject,
      q.topic || '',
      q.gs_paper || ''
    ].join(' ')
      .toLowerCase()
      .includes(search.toLowerCase().trim());

    return (
      matchesSearch &&
      (
        paperFilter === 'all' ||
        q.gs_paper === paperFilter
      ) &&
      (
        statusFilter === 'all' ||
        q.status === statusFilter
      )
    );

  });

  function toggleReview(id: string) {

    setReviewed(previous =>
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

  // ======================================
  // USER INTERFACE
  // ======================================

  return (

    <section style={panel}>

      <span className="eyebrow">
        UPSC STUDY HUB
      </span>

      <h2>
        Mains Question Review Centre
      </h2>

      <p>
        Review model answers and publish
        original editorial practice questions.
      </p>

      <div style={panel}>

        <strong>
          {editorialTitle || editorialId}
        </strong>

        <p>
          Editorial status:
          {' '}
          {editorialStatus || 'Loading'}
        </p>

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

      {missing > 0 && (

        <p style={{ color: '#fbbf24' }}>
          Warning: {missing} linked questions
          could not be loaded.
        </p>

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

          ['Linked', items.length],
          ['Draft', drafts],
          ['Published', published],
          ['Complete Answers', complete],
          ['Reviewed', selectedIds.length]

        ].map(([label, value]) => (

          <div key={label} style={panel}>

            <small>{label}</small>

            <h2 style={{ color: '#5eead4' }}>
              {value}
            </h2>

          </div>

        ))}

      </div>

      <fieldset
        disabled={busy || loading}
        style={{
          border: 0,
          padding: 0,
          margin: 0,
          minWidth: 0
        }}
      >

        <div style={panel}>

          <h3>Search and Filter</h3>

          <input
            style={field}
            value={search}
            placeholder="Search questions, subjects or topics..."
            onChange={event =>
              setSearch(event.target.value)
            }
          />

          <div style={row}>

            <select
              aria-label="GS paper filter"
              style={{ ...field, width: 'auto' }}
              value={paperFilter}
              onChange={event =>
                setPaperFilter(event.target.value)
              }
            >

              <option value="all">
                All GS Papers
              </option>

              {PAPERS.map(paper => (

                <option key={paper} value={paper}>
                  {paper}
                </option>

              ))}

            </select>

            <select
              aria-label="Status filter"
              style={{ ...field, width: 'auto' }}
              value={statusFilter}
              onChange={event =>
                setStatusFilter(event.target.value)
              }
            >

              <option value="all">All Statuses</option>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>

            </select>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => void load()}
            >
              Refresh Questions
            </button>

          </div>

          <div style={row}>

            <button
              type="button"
              className="primary-btn"
              disabled={
                !selectedIds.length ||
                Boolean(editing) ||
                editorialStatus !== 'draft'
              }
              onClick={() =>
                void publishQuestions(selectedIds)
              }
            >

              Publish {selectedIds.length}
              {' '}Reviewed Questions

            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => setReviewed([])}
            >
              Clear Review Selection
            </button>

          </div>

          <small>
            Review selections include questions
            hidden by the current filters.
          </small>

        </div>

        {loading && <p>Loading questions...</p>}

        {!loading && filtered.length === 0 && (

          <p>No matching Mains questions found.</p>

        )}

        {filtered.map(item => {

          const q = item.question;

          const isExpanded =
            expanded.includes(q.id);

          const isReviewed =
            reviewed.includes(q.id);

          const editable =
            isEditable(item) &&
            editorialStatus === 'draft';

          return (

            <article key={item.link.id} style={panel}>

              <small style={{ color: '#5eead4' }}>

                {q.gs_paper || 'Mains'}
                {' · '}
                {q.difficulty}
                {' · '}
                {q.status.toUpperCase()}

              </small>

              <h3
                style={{
                  whiteSpace: 'pre-wrap',
                  lineHeight: 1.7
                }}
              >
                {q.question}
              </h3>

              <p>
                <strong>{q.marks} Marks</strong>
                {' · '}
                <strong>{q.word_limit} Words</strong>
                {' · '}
                {q.directive}
              </p>

              <p>
                <strong>Subject: </strong>
                {q.subject}
              </p>

              <p>
                <strong>Topic: </strong>
                {q.topic}
              </p>

              <p>
                <strong>Syllabus: </strong>
                {q.syllabus_link}
              </p>

              <p>
                <strong>Editorial Relevance: </strong>
                {item.link.relevance_note}
              </p>

              <p style={{
                color: hasCompleteSolution(item.solution)
                  ? '#6ee7b7'
                  : '#fbbf24'
              }}>

                {hasCompleteSolution(item.solution)
                  ? 'Model answer fields complete'
                  : 'Model answer incomplete or unavailable'}

              </p>

              <div style={row}>

                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => togglePreview(q.id)}
                >

                  {isExpanded
                    ? 'Hide Model Answer'
                    : 'Preview Model Answer'}

                </button>

                <button
                  type="button"
                  className="secondary-btn"
                  disabled={
                    !editable ||
                    !item.solution ||
                    Boolean(editing)
                  }
                  onClick={() => {

                    if (item.solution) {

                      setEditing({ ...item.solution });

                      setReviewed(previous =>
                        previous.filter(id => id !== q.id)
                      );

                    }

                  }}
                >

                  Edit Model Answer

                </button>

                {validSource(q.source_url) && (

                  <a
                    href={q.source_url || ''}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: '#5eead4' }}
                  >

                    Verify Source

                  </a>

                )}

              </div>

              {isExpanded && item.solution && (

                <div
                  style={{
                    ...panel,
                    background: 'rgba(20,184,166,.05)'
                  }}
                >

                  <h3>Model Answer and Guidance</h3>

                  <p>

                    Answer text:
                    {' '}
                    {wordCount(
                      item.solution.answer_framework || ''
                    )}
                    {' '}words
                    {' · '}
                    Target: {q.word_limit}

                  </p>

                  {wordCount(
                    item.solution.answer_framework || ''
                  ) > q.word_limit && (

                    <p style={{ color: '#fbbf24' }}>
                      Review the answer length.
                    </p>

                  )}

                  {[

                    [
                      'Introduction',
                      item.solution.introduction_hint
                    ],
                    [
                      'Detailed Model Answer',
                      item.solution.answer_framework
                    ],
                    [
                      'Key Points and Value Addition',
                      item.solution.key_points
                    ],
                    [
                      'Conclusion',
                      item.solution.conclusion_hint
                    ]

                  ].map(([label, content]) => (

                    <div key={label}>

                      <h4 style={{ color: '#5eead4' }}>
                        {label}
                      </h4>

                      <p style={{
                        whiteSpace: 'pre-wrap',
                        lineHeight: 1.8
                      }}>
                        {content || 'Not available'}
                      </p>

                    </div>

                  ))}

                </div>

              )}

              {editing?.question_id === q.id && (

                <div style={panel}>

                  <h3>Edit Protected Model Answer</h3>

                  {([

                    ['introduction_hint', 'Introduction', 100],
                    ['answer_framework', 'Detailed Model Answer', 320],
                    ['key_points', 'Key Points and Value Addition', 150],
                    ['conclusion_hint', 'Conclusion', 100]

                  ] as const).map(([key, label, height]) => (

                    <label
                      key={key}
                      style={{
                        display: 'block',
                        marginBottom: 16
                      }}
                    >

                      <strong>{label}</strong>

                      <textarea
                        style={{
                          ...field,
                          minHeight: height,
                          marginTop: 8,
                          resize: 'vertical'
                        }}
                        value={editing[key] || ''}
                        onChange={event => {

                          const value = event.target.value;

                          setEditing(previous =>
                            previous
                              ? {
                                  ...previous,
                                  [key]: value
                                }
                              : null
                          );

                        }}
                      />

                    </label>

                  ))}

                  <div style={row}>

                    <button
                      type="button"
                      className="primary-btn"
                      onClick={() => void saveSolution()}
                    >
                      Save Model Answer
                    </button>

                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => setEditing(null)}
                    >
                      Cancel
                    </button>

                  </div>

                </div>

              )}

              {editable && (

                <div style={panel}>

                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10
                    }}
                  >

                    <input
                      type="checkbox"
                      checked={isReviewed}
                      disabled={
                        !canPublish(item) ||
                        Boolean(editing) ||
                        (!isExpanded && !isReviewed)
                      }
                      onChange={() => toggleReview(q.id)}
                      style={{
                        width: 17,
                        height: 17,
                        flex: '0 0 17px',
                        margin: '3px 0 0',
                        accentColor: '#14b8a6'
                      }}
                    />

                    <span>

                      I have reviewed the question,
                      directive, marks, syllabus,
                      model answer, factual accuracy
                      and source references.

                    </span>

                  </label>

                  <div style={row}>

                    <button
                      type="button"
                      className="primary-btn"
                      disabled={
                        !isReviewed ||
                        !canPublish(item) ||
                        Boolean(editing)
                      }
                      onClick={() =>
                        void publishQuestions([q.id])
                      }
                    >

                      Publish Reviewed Question

                    </button>

                  </div>

                </div>

              )}

            </article>

          );

        })}

      </fieldset>

      {busy && (

        <p>Processing request. Please wait...</p>

      )}

    </section>

  );

}

export default EditorialMainsQuestionReview;
