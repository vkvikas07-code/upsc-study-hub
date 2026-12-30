
import { useState } from 'react';
import type { CSSProperties } from 'react';
import { supabase } from '../lib/supabase';

import { EditorialPrelimsBulkImport } from './EditorialPrelimsBulkImport';

import { EditorialQuestionReview } from './EditorialQuestionReview';

import { EditorialMainsBulkImport } from './EditorialMainsBulkImport';
import { EditorialMainsQuestionReview } from './EditorialMainsQuestionReview';





type Props = {
  editorialId: string;
  editorialTitle: string;
  subject: string;
  topic?: string;
  syllabusLink?: string;
  gsPapers?: string[];
  onSaved?: () => void | Promise<void>;
};

type Mode = 'prelims' | 'mains';

type ExistingQuestion = {
  id: string;
  question: string;
  status: string;
};

const patterns = [
  'Statement Based',
  'How Many Statements',
  'Statement-I and Statement-II',
  'Matching Pairs',
  'Conceptual Understanding',
  'Application Based',
  'Current Affairs and Static Concepts',
  'Map Based',
  'Chronological Sequence',
  'Direct Factual'
];

const directives = [
  'Discuss',
  'Examine',
  'Critically Examine',
  'Analyse',
  'Critically Analyse',
  'Evaluate',
  'Explain',
  'Elucidate',
  'Comment',
  'Substantiate',
  'Illustrate',
  'Compare and Contrast',
  'Justify',
  'Assess'
];

const papers = [
  'GS-I',
  'GS-II',
  'GS-III',
  'GS-IV'
];

const prelimsChecks = [
  'Question is directly relevant to the editorial',
  'Question is linked to the UPSC syllabus',
  'All facts and statements are verified',
  'Exactly one option is correct',
  'Distractors are plausible and unambiguous',
  'Explanation covers all relevant statements',
  'Question is original and not falsely labelled as PYQ'
];

const mainsChecks = [
  'Question is directly relevant to the editorial',
  'Question matches the UPSC GS syllabus',
  'Directive and demand are clear',
  'Marks and word limit are appropriate',
  'Model answer addresses every part of the question',
  'Facts and examples are verified',
  'Analysis is balanced and multidimensional',
  'Question is original and not falsely labelled as PYQ'
];

const inputStyle: CSSProperties = {
  width: '100%',
  minHeight: 44,
  padding: '11px 12px',
  boxSizing: 'border-box',
  background: '#0e1525',
  color: '#e2e8f0',
  border: '1px solid rgba(148,163,184,.3)',
  borderRadius: 8,
  fontSize: 14,
  colorScheme: 'dark'
};

const panelStyle: CSSProperties = {
  border: '1px solid rgba(148,163,184,.2)',
  borderRadius: 12,
  padding: 16,
  marginBottom: 16,
  minWidth: 0
};

const rowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 10,
  marginTop: 12,
  marginBottom: 12
};

function normalize(value: string) {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function errorMessage(error: unknown) {
  if (
    error &&
    typeof error === 'object' &&
    'message' in error
  ) {
    return String(error.message);
  }

  return String(error);
}

function Field({
  label,
  value,
  onChange,
  multiline = false,
  placeholder = ''
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  placeholder?: string;
}) {
  return (
    <label
      style={{
        display: 'grid',
        gap: 7,
        width: '100%',
        marginBottom: 15
      }}
    >
      <strong style={{ fontSize: 13 }}>
        {label}
      </strong>

      {multiline ? (
        <textarea
          value={value}
          placeholder={placeholder}
          onChange={e => onChange(e.target.value)}
          style={{
            ...inputStyle,
            minHeight: 120,
            resize: 'vertical',
            lineHeight: 1.7
          }}
        />
      ) : (
        <input
          value={value}
          placeholder={placeholder}
          onChange={e => onChange(e.target.value)}
          style={inputStyle}
        />
      )}
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <label
      style={{
        display: 'grid',
        gap: 7,
        marginBottom: 15
      }}
    >
      <strong style={{ fontSize: 13 }}>
        {label}
      </strong>

      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        style={inputStyle}
      >
        {options.map(option => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function CheckField({
  label,
  checked,
  onChange
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      style={{
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: 12,
        width: '100%',
        padding: '12px',
        boxSizing: 'border-box',
        borderRadius: 8,
        marginBottom: 8,
        border: checked
          ? '1px solid #2dd4bf'
          : '1px solid rgba(148,163,184,.25)',
        background: checked
          ? 'rgba(20,184,166,.12)'
          : 'transparent',
        cursor: 'pointer'
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={e => onChange(e.target.checked)}
        style={{
          appearance: 'auto',
          width: 17,
          height: 17,
          minWidth: 17,
          maxWidth: 17,
          padding: 0,
          margin: 0,
          flex: '0 0 17px',
          accentColor: '#14b8a6'
        }}
      />

      <span
        style={{
          flex: '1 1 auto',
          minWidth: 0,
          lineHeight: 1.5,
          textAlign: 'left',
          wordBreak: 'normal',
          fontSize: 14
        }}
      >
        {label}
      </span>
    </label>
  );
}

export function EditorialQuestionManager({
  editorialId,
  editorialTitle,
  subject,
  topic = '',
  syllabusLink = '',
  gsPapers = [],
  onSaved
}: Props) {
  const [mode, setMode] =
    useState<Mode>('prelims');
  



const [questionWorkspace, setQuestionWorkspace] =
  useState<
    'manual' |
    'bulk-prelims' |
    'bulk-mains' |
    'review' |
    'review-mains'
  >('manual');





  const [question, setQuestion] = useState('');

  const [pattern, setPattern] =
    useState(patterns[0]);

  const [difficulty, setDifficulty] =
    useState('medium');

  const [options, setOptions] =
    useState<string[]>(['', '', '', '']);

  const [correctIndex, setCorrectIndex] =
    useState(0);

  const [explanation, setExplanation] =
    useState('');

  const [directive, setDirective] =
    useState('Discuss');

  const [gsPaper, setGsPaper] = useState(
    gsPapers.find(paper => papers.includes(paper))
      || 'GS-II'
  );

  const [marks, setMarks] = useState('10');

  const [answer, setAnswer] = useState('');

  const [introduction, setIntroduction] =
    useState('');

  const [keyPoints, setKeyPoints] =
    useState('');

  const [conclusion, setConclusion] =
    useState('');

  const [sourceUrl, setSourceUrl] =
    useState('');

  const [relevanceNote, setRelevanceNote] =
    useState('');

  const [syllabus, setSyllabus] =
    useState(syllabusLink);

  const [checks, setChecks] =
    useState<Record<string, boolean>>({});

  const [matches, setMatches] =
    useState<ExistingQuestion[]>([]);

  const [duplicateChecked, setDuplicateChecked] =
    useState(false);

  const [preview, setPreview] =
    useState(false);

  const [busy, setBusy] = useState(false);

  const [message, setMessage] = useState('');

  const [error, setError] = useState('');

  const [pendingId, setPendingId] =
    useState<string | null>(null);

  const [pendingEditorialId, setPendingEditorialId] =
    useState<string | null>(null);

  const qualityChecks =
    mode === 'prelims'
      ? prelimsChecks
      : mainsChecks;

  const completedChecks = qualityChecks.filter(
    item => checks[item]
  ).length;

  const wordLimit = marks === '10' ? 150 : 250;

  const answerWordCount = answer.trim()
    ? answer.trim().split(/\s+/).length
    : 0;

  function resetQuality() {
    setChecks({});
  }

  function resetQuestion() {
    setQuestion('');
    setOptions(['', '', '', '']);
    setCorrectIndex(0);
    setExplanation('');
    setAnswer('');
    setIntroduction('');
    setKeyPoints('');
    setConclusion('');
    setSourceUrl('');
    setRelevanceNote('');
    setChecks({});
    setMatches([]);
    setDuplicateChecked(false);
    setPreview(false);
    setPendingId(null);
    setPendingEditorialId(null);
    setError('');
    setMessage('');
  }

  function switchMode(next: Mode) {
    if (next === mode || pendingId) return;

    if (
      question.trim() &&
      !window.confirm(
        'Switch question type? Unsaved content will be cleared.'
      )
    ) {
      return;
    }

    resetQuestion();
    setMode(next);
  }

  function updateQuestion(value: string) {
    setQuestion(value);
    setDuplicateChecked(false);
    setMatches([]);
    resetQuality();
  }

  function updateOption(index: number, value: string) {
    setOptions(previous =>
      previous.map((item, i) =>
        i === index ? value : item
      )
    );

    resetQuality();
  }

  async function checkDuplicates() {
    if (!supabase) {
      throw new Error('Supabase is not configured.');
    }

    const cleanQuestion = question.trim();

    if (!cleanQuestion) {
      throw new Error('Enter the question first.');
    }

    const table = mode === 'prelims'
      ? 'questions'
      : 'mains_questions';

    const found: ExistingQuestion[] = [];

    const normalized = normalize(cleanQuestion);

    const words = normalized
      .split(' ')
      .filter(word => word.length > 3);

    const searchWords = Array.from(
      new Set(words)
    ).slice(0, 5);

    const { data: exact, error: exactError } =
      await supabase
        .from(table)
        .select('id,question,status')
        .eq('question', cleanQuestion)
        .limit(20);

    if (exactError) throw exactError;

    found.push(
      ...((exact || []) as ExistingQuestion[])
    );

    for (const word of searchWords) {
      const { data, error: searchError } =
        await supabase
          .from(table)
          .select('id,question,status')
          .ilike('question', `%${word}%`)
          .limit(100);

      if (searchError) throw searchError;

      for (
        const item of
        (data || []) as ExistingQuestion[]
      ) {
        const candidate = normalize(item.question);

        const candidateWords =
          new Set(candidate.split(' '));

        const originalWords =
          new Set(normalized.split(' '));

        const common = Array.from(
          originalWords
        ).filter(word =>
          candidateWords.has(word)
        ).length;

        const union = new Set([
          ...originalWords,
          ...candidateWords
        ]).size;

        const similarity =
          union ? common / union : 0;

        if (
          candidate === normalized ||
          similarity >= 0.65
        ) {
          found.push(item);
        }
      }
    }

    const unique = Array.from(
      new Map(
        found.map(item => [item.id, item])
      ).values()
    );

    setMatches(unique);
    setDuplicateChecked(true);

    return unique;
  }

  async function runDuplicateCheck() {
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const found = await checkDuplicates();

      setMessage(
        found.length
          ? `${found.length} possible duplicate(s) found. Review before proceeding.`
          : 'No duplicate found in the screening results.'
      );
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  function validate() {
    if (!editorialId) {
      return 'Save the editorial as a draft first.';
    }

    if (!subject.trim()) {
      return 'Select an editorial subject.';
    }

    if (!question.trim()) {
      return 'Enter the question.';
    }

    if (!syllabus.trim()) {
      return 'Enter the exact UPSC syllabus linkage.';
    }

    if (!relevanceNote.trim()) {
      return 'Explain the relevance to this editorial.';
    }

    if (
      sourceUrl.trim() &&
      !/^https?:\/\/\S+$/i.test(sourceUrl.trim())
    ) {
      return 'Enter a valid source URL.';
    }

    if (mode === 'prelims') {
      if (options.some(option => !option.trim())) {
        return 'Complete all four options.';
      }

      if (
        new Set(options.map(normalize)).size !== 4
      ) {
        return 'All four options must be different.';
      }

      if (!explanation.trim()) {
        return 'Enter the detailed answer explanation.';
      }
    }

    if (mode === 'mains') {
      if (!answer.trim()) {
        return 'Enter the complete model answer.';
      }

      if (
        !introduction.trim() ||
        !keyPoints.trim() ||
        !conclusion.trim()
      ) {
        return 'Complete the introduction, key points and conclusion.';
      }
    }

    if (!qualityChecks.every(item => checks[item])) {
      return 'Complete the question quality checklist.';
    }

    return '';
  }

  async function ensureEditorialDraft() {
    if (!supabase) {
      throw new Error('Supabase is not configured.');
    }

    const { data, error: queryError } =
      await supabase
        .from('editorials')
        .select('id,status')
        .eq('id', editorialId)
        .single();

    if (queryError) throw queryError;

    if (data.status !== 'draft') {
      throw new Error(
        'Save the editorial as a draft before adding questions.'
      );
    }
  }

  async function saveQuestion() {
    if (!supabase) return;

    setError('');
    setMessage('');

    const validationError = validate();

    if (validationError) {
      setError(validationError);
      return;
    }

    if (
      pendingId &&
      pendingEditorialId !== editorialId
    ) {
      setError(
        'Return to the original editorial before retrying this question.'
      );
      return;
    }

    setBusy(true);

    try {
      await ensureEditorialDraft();

      const {
        data: authData,
        error: authError
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!authData.user) {
        throw new Error('Please log in again.');
      }

      let questionId = pendingId;

      const questionTable = mode === 'prelims'
        ? 'questions'
        : 'mains_questions';

      if (!questionId) {
        const found = await checkDuplicates();

        if (found.length) {
          throw new Error(
            'Possible duplicate detected. Review or link the existing question instead.'
          );
        }

        const tags = [
          'editorial-practice',
          mode === 'prelims'
            ? pattern
            : directive
        ];

        if (topic.trim()) {
          tags.push(topic.trim());
        }

       const payload: Record<string, unknown> =
          mode === 'prelims'
            ? {
                question: question.trim(),
                options: options.map(
                  item => item.trim()
                ),
                correct_index: correctIndex,
                explanation: explanation.trim(),
                subject,
                topic: topic || null,
                difficulty,
                source: 'UPSC Study Hub Editorial Practice',
                source_url: sourceUrl.trim() || null,
                tags,
                exam_stage: 'prelims',
                is_pyq: false,
                status: 'draft',
                created_by: authData.user.id
              }
            : {
                question: question.trim(),
                question_type: 'practice',
                section_type: 'gs',
                gs_paper: gsPaper,
                subject,
                topic: topic || null,
                syllabus_link: syllabus.trim(),
                directive,
                marks: Number(marks),
                word_limit: wordLimit,
                difficulty,
                source: 'UPSC Study Hub Editorial Practice',
                source_url: sourceUrl.trim() || null,
                tags,
                status: 'draft',
                created_by: authData.user.id
              };

        const { data, error: insertError } =
          await supabase
            .from(questionTable)
            .insert(payload)
            .select('id')
            .single();

        if (insertError) throw insertError;

        questionId = String(data.id);

        setPendingId(questionId);
        setPendingEditorialId(editorialId);
      }

      if (mode === 'mains') {
        const { error: solutionError } =
          await supabase
            .from('mains_question_solutions')
            .upsert(
              {
                question_id: questionId,
                answer_framework: answer.trim(),
                introduction_hint: introduction.trim(),
                key_points: keyPoints.trim(),
                conclusion_hint: conclusion.trim()
              },
              {
                onConflict: 'question_id'
              }
            );

        if (solutionError) throw solutionError;
      }

      const linkTable = mode === 'prelims'
        ? 'editorial_prelims_links'
        : 'editorial_mains_links';

      const { error: linkError } =
        await supabase
          .from(linkTable)
          .upsert(
            {
              editorial_id: editorialId,
              question_id: questionId,
              question_role: 'practice',
              relevance_note: relevanceNote.trim()
            },
            {
              onConflict: 'editorial_id,question_id',
              ignoreDuplicates: true
            }
          );

      if (linkError) throw linkError;

      const { data: published, error: publishError } =
        await supabase
          .from(questionTable)
          .update({
            status: 'published'
          })
          .eq('id', questionId)
          .select('id,status')
          .single();

      if (publishError) throw publishError;

      if (published.status !== 'published') {
        throw new Error(
          'Question publication could not be verified.'
        );
      }

      resetQuestion();

      setMessage(
        'Question saved, published and linked successfully.'
      );

      if (onSaved) {
        try {
          await onSaved();
        } catch {
          setMessage(
            'Question saved successfully. Refresh the editorial to update the linked question list.'
          );
        }
      }

    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  async function linkExisting(item: ExistingQuestion) {
    if (!supabase) return;

    if (pendingId) {
      setError('Complete the pending question first.');
      return;
    }

    if (item.status !== 'published') {
      setError(
        'Only published questions can be linked here.'
      );
      return;
    }

    if (!relevanceNote.trim()) {
      setError('Enter the editorial relevance note.');
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');

    try {
      await ensureEditorialDraft();

      const table = mode === 'prelims'
        ? 'questions'
        : 'mains_questions';

      const linkTable = mode === 'prelims'
        ? 'editorial_prelims_links'
        : 'editorial_mains_links';

      const columns = mode === 'prelims'
        ? 'id,is_pyq,status'
        : 'id,question_type,status';

      const { data, error: queryError } =
        await supabase
          .from(table)
          .select(columns)
          .eq('id', item.id)
          .single();

      if (queryError) throw queryError;

      const record = data as unknown as {
        id: string;
        status: string;
        is_pyq?: boolean;
        question_type?: string;
      };

      if (record.status !== 'published') {
        throw new Error('Question is not published.');
      }

      const isPyq = mode === 'prelims'
        ? record.is_pyq === true
        : record.question_type === 'pyq';

      const { error: linkError } =
        await supabase
          .from(linkTable)
          .upsert(
            {
              editorial_id: editorialId,
              question_id: item.id,
              question_role: isPyq
                ? 'related_pyq'
                : 'practice',
              relevance_note: relevanceNote.trim()
            },
            {
              onConflict: 'editorial_id,question_id',
              ignoreDuplicates: true
            }
          );

      if (linkError) throw linkError;

      setMessage(
        'Existing question linked without creating a duplicate.'
      );

      if (onSaved) {
        await onSaved();
      }

    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

if (questionWorkspace === 'review-mains') {
  return (
    <section style={panelStyle}>

      <span className="eyebrow">
        UPSC STUDY HUB
      </span>

      <h2>Editorial Practice Studio</h2>

      <div style={rowStyle}>

        <button
          type="button"
          className="secondary-btn"
          onClick={() =>
            setQuestionWorkspace('manual')
          }
        >
          Back to Manual Question Creation
        </button>

      </div>

      <EditorialMainsQuestionReview
        key={editorialId}
        editorialId={editorialId}
        editorialTitle={editorialTitle}
        onSaved={onSaved}
      />

    </section>
  );
}

if (questionWorkspace === 'bulk-mains') {
  return (
    <section style={panelStyle}>

      <span className="eyebrow">
        UPSC STUDY HUB
      </span>

      <h2>Editorial Practice Studio</h2>

      <div style={rowStyle}>

        <button
          type="button"
          className="secondary-btn"
          onClick={() =>
            setQuestionWorkspace('manual')
          }
        >
          Back to Manual Question Creation
        </button>

      </div>

      <EditorialMainsBulkImport
        key={editorialId}
        editorialId={editorialId}
        editorialTitle={editorialTitle}
        editorialStatus="draft"
        onImported={onSaved}
      />

    </section>
  );
}

if (questionWorkspace === 'review') {
  return (
    <section style={panelStyle}>

      <span className="eyebrow">
        UPSC STUDY HUB
      </span>

      <h2>Editorial Practice Studio</h2>

      <div style={rowStyle}>

        <button
          type="button"
          className="secondary-btn"
          onClick={() =>
            setQuestionWorkspace('manual')
          }
        >
          Back to Manual Question Creation
        </button>

      </div>

      <EditorialQuestionReview
        key={editorialId}
        editorialId={editorialId}
        editorialTitle={editorialTitle}
        onSaved={onSaved}
      />

    </section>
  );
}

if (questionWorkspace === 'bulk-prelims') {
  return (
    <section style={panelStyle}>

      <span className="eyebrow">
        UPSC STUDY HUB
      </span>

      <h2>Editorial Practice Studio</h2>

      <div style={rowStyle}>

        <button
          type="button"
          className="secondary-btn"
          onClick={() =>
            setQuestionWorkspace('manual')
          }
        >
          Back to Manual Question Creation
        </button>

      </div>

      <EditorialPrelimsBulkImport
        key={editorialId}
        editorialId={editorialId}
        editorialTitle={editorialTitle}
        onImported={onSaved}
      />

    </section>
  );
}

  return (
    <section style={panelStyle}>

      <span className="eyebrow">
        UPSC STUDY HUB
      </span>

    
<h2>Editorial Practice Studio</h2>

<div
  style={{
    display: 'flex',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 16,
    marginBottom: 16
  }}
>

  <button
    type="button"
    className="primary-btn"
  >
    Manual Question Creation
  </button>

  <button
    type="button"
    className="secondary-btn"
    disabled={
      busy ||
      !editorialId ||
      Boolean(pendingId)
    }
    onClick={() =>
      setQuestionWorkspace('bulk-prelims')
    }
  >
   
  
    Bulk Prelims JSON Import
  </button>

  <button
    type="button"
    className="secondary-btn"
    disabled={
      busy ||
      !editorialId ||
      Boolean(pendingId)
    }
    onClick={() =>
      setQuestionWorkspace('bulk-mains')
    }
  >
    Bulk Mains JSON Import
  </button>


  <button
    type="button"
    className="secondary-btn"
    disabled={
      busy ||
      !editorialId ||
      Boolean(pendingId)
    }
    onClick={() =>
      setQuestionWorkspace('review')
    }
  >
  
    Review Prelims Questions
  </button>

  <button
    type="button"
    className="secondary-btn"
    disabled={
      busy ||
      !editorialId ||
      Boolean(pendingId)
    }
    onClick={() =>
      setQuestionWorkspace('review-mains')
    }
  >
    Review Mains Questions
  </button>


</div>



      <p>
        Create original UPSC-standard questions
        connected to the editorial.
      </p>

      <div style={panelStyle}>
        <strong>{editorialTitle}</strong>
        <p>
          Subject: {subject}
          {topic ? ` · ${topic}` : ''}
        </p>
      </div>

      {!editorialId && (
        <p style={{ color: '#fbbf24' }}>
          Save the editorial as a draft first.
        </p>
      )}

      {error && (
        <p
          role="alert"
          style={{ color: '#fca5a5' }}
        >
          {error}
        </p>
      )}

      {message && (
        <p
          role="status"
          style={{ color: '#6ee7b7' }}
        >
          {message}
        </p>
      )}

      {pendingId && (
        <div style={panelStyle}>
          <strong style={{ color: '#fbbf24' }}>
            Pending question
          </strong>
          <p>
            A question record has been created.
            Retry Save &amp; Link to complete the
            remaining operations.
          </p>
          <small>{pendingId}</small>
        </div>
      )}

      <div style={rowStyle}>

        <button
          type="button"
          disabled={busy || Boolean(pendingId)}
          className={
            mode === 'prelims'
              ? 'primary-btn'
              : 'secondary-btn'
          }
          onClick={() => switchMode('prelims')}
        >
          Create Prelims MCQ
        </button>

        <button
          type="button"
          disabled={busy || Boolean(pendingId)}
          className={
            mode === 'mains'
              ? 'primary-btn'
              : 'secondary-btn'
          }
          onClick={() => switchMode('mains')}
        >
          Create Mains Question
        </button>

      </div>

      <fieldset
        disabled={busy || Boolean(pendingId)}
        style={{
          border: 0,
          padding: 0,
          margin: 0,
          minWidth: 0
        }}
      >

        {mode === 'prelims' ? (
          <SelectField
            label="UPSC Question Pattern"
            value={pattern}
            options={patterns}
            onChange={value => {
              setPattern(value);
              resetQuality();
            }}
          />
        ) : (
          <>
            <SelectField
              label="GS Paper"
              value={gsPaper}
              options={papers}
              onChange={value => {
                setGsPaper(value);
                resetQuality();
              }}
            />

            <SelectField
              label="Question Directive"
              value={directive}
              options={directives}
              onChange={value => {
                setDirective(value);
                resetQuality();
              }}
            />

            <SelectField
              label="Marks"
              value={marks}
              options={['10', '15']}
              onChange={value => {
                setMarks(value);
                resetQuality();
              }}
            />

            <p>
              <strong>
                Word Limit: {wordLimit} words
              </strong>
            </p>
          </>
        )}

        <Field
          label="UPSC Syllabus Linkage"
          multiline
          value={syllabus}
          onChange={value => {
            setSyllabus(value);
            resetQuality();
          }}
        />

        <Field
          label="Question"
          multiline
          value={question}
          onChange={updateQuestion}
          placeholder={
            mode === 'prelims'
              ? 'Consider the following statements...'
              : 'Enter an analytical UPSC Mains question...'
          }
        />

        <SelectField
          label="Difficulty"
          value={difficulty}
          options={['easy', 'medium', 'hard']}
          onChange={value => {
            setDifficulty(value);
            resetQuality();
          }}
        />

        {mode === 'prelims' && (
          <div style={panelStyle}>

            <h3>Answer Options</h3>

            <p>
              Select the radio button beside the
              correct answer.
            </p>

            {options.map((option, index) => (
              <div
                key={index}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  marginBottom: 12
                }}
              >
                <input
                  type="radio"
                  name={`correct-${editorialId}`}
                  aria-label={`Correct option ${String.fromCharCode(65 + index)}`}
                  checked={correctIndex === index}
                  onChange={() => {
                    setCorrectIndex(index);
                    resetQuality();
                  }}
                  style={{
                    width: 18,
                    height: 18,
                    minWidth: 18,
                    flex: '0 0 18px',
                    padding: 0,
                    margin: 0,
                    accentColor: '#14b8a6'
                  }}
                />

                <strong>
                  {String.fromCharCode(65 + index)}.
                </strong>

                <input
                  value={option}
                  onChange={e =>
                    updateOption(index, e.target.value)
                  }
                  placeholder={`Option ${String.fromCharCode(65 + index)}`}
                  style={{
                    ...inputStyle,
                    flex: '1 1 auto',
                    minWidth: 0,
                    border:
                      correctIndex === index
                        ? '1px solid #2dd4bf'
                        : inputStyle.border
                  }}
                />
              </div>
            ))}

            <Field
              label="Detailed Answer Explanation"
              multiline
              value={explanation}
              onChange={value => {
                setExplanation(value);
                resetQuality();
              }}
              placeholder="Explain why each statement or option is correct or incorrect."
            />

          </div>
        )}

        {mode === 'mains' && (
          <div style={panelStyle}>

            <h3>Protected Mains Model Answer</h3>

            <Field
              label="Model Introduction"
              multiline
              value={introduction}
              onChange={value => {
                setIntroduction(value);
                resetQuality();
              }}
            />

            <Field
              label="Key Points and Analytical Dimensions"
              multiline
              value={keyPoints}
              onChange={value => {
                setKeyPoints(value);
                resetQuality();
              }}
              placeholder="Include evidence, examples, challenges, counterarguments and evaluation criteria."
            />

            <Field
              label="Model Conclusion"
              multiline
              value={conclusion}
              onChange={value => {
                setConclusion(value);
                resetQuality();
              }}
            />

            <Field
              label="Complete Model Answer"
              multiline
              value={answer}
              onChange={value => {
                setAnswer(value);
                resetQuality();
              }}
            />

            <p
              style={{
                color:
                  answerWordCount > wordLimit
                    ? '#fbbf24'
                    : '#6ee7b7'
              }}
            >
              Model answer: {answerWordCount}
              {' / '}{wordLimit} words
            </p>

          </div>
        )}

        <Field
          label="Supporting Source URL"
          value={sourceUrl}
          onChange={value => {
            setSourceUrl(value);
            resetQuality();
          }}
        />

        <Field
          label="Relevance to Editorial"
          multiline
          value={relevanceNote}
          onChange={value => {
            setRelevanceNote(value);
            resetQuality();
          }}
        />

        <div style={panelStyle}>

          <h3>Duplicate Screening</h3>

          <button
            type="button"
            className="secondary-btn"
            onClick={() => void runDuplicateCheck()}
          >
            Check Existing Questions
          </button>

          {duplicateChecked && (
            <p>
              {matches.length
                ? `${matches.length} possible duplicate(s)`
                : 'No matches found in screening'}
            </p>
          )}

          {matches.map(item => (
            <article
              key={item.id}
              style={{
                ...panelStyle,
                marginTop: 12
              }}
            >
              <small>Status: {item.status}</small>

              <p
                style={{
                  whiteSpace: 'pre-wrap',
                  lineHeight: 1.7,
                  overflowWrap: 'anywhere'
                }}
              >
                {item.question}
              </p>

              <button
                type="button"
                className="secondary-btn"
                disabled={
                  item.status !== 'published' ||
                  !editorialId
                }
                onClick={() =>
                  void linkExisting(item)
                }
              >
                Link Existing Question
              </button>

            </article>
          ))}

        </div>

        <div style={panelStyle}>

          <h3>UPSC Question Quality Checklist</h3>

          <p>
            Verified: {completedChecks}
            {' / '}{qualityChecks.length}
          </p>

          <progress
            value={completedChecks}
            max={qualityChecks.length}
            style={{
              width: '100%',
              accentColor: '#14b8a6',
              marginBottom: 15
            }}
          />

          {qualityChecks.map(item => (
            <CheckField
              key={item}
              label={item}
              checked={Boolean(checks[item])}
              onChange={checked =>
                setChecks(previous => ({
                  ...previous,
                  [item]: checked
                }))
              }
            />
          ))}

        </div>

      </fieldset>

      <div style={rowStyle}>

        <button
          type="button"
          className="secondary-btn"
          disabled={busy}
          onClick={() => setPreview(!preview)}
        >
          {preview
            ? 'Hide Preview'
            : 'Preview Question'}
        </button>

        <button
          type="button"
          className="primary-btn"
          disabled={busy || !editorialId}
          onClick={() => void saveQuestion()}
        >
          {busy
            ? 'Processing...'
            : pendingId
              ? 'Retry Save & Link'
              : 'Save & Link Question'}
        </button>

        <button
          type="button"
          className="secondary-btn"
          disabled={busy || Boolean(pendingId)}
          onClick={() => {
            if (
              window.confirm(
                'Clear the current question?'
              )
            ) {
              resetQuestion();
            }
          }}
        >
          Clear Question
        </button>

      </div>

      {preview && (
        <article
          style={{
            ...panelStyle,
            lineHeight: 1.8,
            overflowWrap: 'anywhere'
          }}
        >
          <h3>Question Preview</h3>

          <small>
            Original UPSC-style practice
            {' · '}{difficulty}
          </small>

          {mode === 'mains' && (
            <p>
              {gsPaper}
              {' · '}{marks} marks
              {' · '}{wordLimit} words
            </p>
          )}

          <p style={{ whiteSpace: 'pre-wrap' }}>
            {question}
          </p>

          {mode === 'prelims' ? (
            <>
              {options.map((option, index) => (
                <p
                  key={index}
                  style={{
                    color:
                      correctIndex === index
                        ? '#6ee7b7'
                        : 'inherit'
                  }}
                >
                  {String.fromCharCode(65 + index)}.
                  {' '}{option}
                </p>
              ))}

              <h4>Correct Answer</h4>

              <p>
                Option {String.fromCharCode(
                  65 + correctIndex
                )}
              </p>

              <h4>Explanation</h4>

              <div
                style={{ whiteSpace: 'pre-wrap' }}
              >
                {explanation}
              </div>
            </>
          ) : (
            <>
              <h4>Model Answer — Admin Preview</h4>

              <div
                style={{ whiteSpace: 'pre-wrap' }}
              >
                {answer}
              </div>
            </>
          )}

        </article>
      )}

    </section>
  );
}

export default EditorialQuestionManager;
