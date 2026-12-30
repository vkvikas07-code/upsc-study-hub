
import { useState } from 'react';
import type { CSSProperties } from 'react';
import { supabase } from '../lib/supabase';

type Props = {
  editorialId: string;
  editorialTitle?: string;
  editorialStatus?: string;
  onImported?: () => void | Promise<void>;
};

type MainsQuestion = {
  question: string;
  gs_paper: string;
  subject: string;
  topic: string;
  syllabus_link: string;
  directive: string;
  marks: number;
  word_limit: number;
  difficulty: string;
  answer_framework: string;
  key_points: string;
  introduction_hint: string;
  conclusion_hint: string;
  source_url: string;
  relevance_note: string;
};

type ImportedQuestion = {
  question_id: string;
  question: string;
  gs_paper: string;
  marks: number;
  word_limit: number;
  status: string;
};

type ImportResult = {
  success: boolean;
  editorial_id: string;
  total: number;
  imported: number;
  status: string;
  questions: ImportedQuestion[];
};

const papers = [
  'GS-I',
  'GS-II',
  'GS-III',
  'GS-IV'
];

const panel: CSSProperties = {
  padding: 16,
  marginBottom: 16,
  border: '1px solid rgba(148,163,184,.25)',
  borderRadius: 12,
  minWidth: 0,
  overflowWrap: 'anywhere',
  boxSizing: 'border-box'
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
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 10,
  marginTop: 12,
  marginBottom: 12
};

const template = {
  mains_questions: [
    {
      question: '',
      gs_paper: 'GS-II',
      subject: '',
      topic: '',
      syllabus_link: '',
      directive: 'Discuss',
      marks: 10,
      word_limit: 150,
      difficulty: 'medium',
      answer_framework: '',
      key_points: '',
      introduction_hint: '',
      conclusion_hint: '',
      source_url: '',
      relevance_note: ''
    }
  ]
};

function isObject(
  value: unknown
): value is Record<string, unknown> {

  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  );

}

function getText(value: unknown): string {

  return typeof value === 'string'
    ? value.trim()
    : '';

}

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

function normalize(value: string): string {

  return value
    .toLowerCase()
    .replace(/[\p{P}\s]+/gu, ' ')
    .trim();

}

function wordCount(value: string): number {

  return value.trim()
    ? value.trim().split(/\s+/).length
    : 0;

}

// ==========================================
// JSON VALIDATION
// ==========================================

function parseQuestions(
  raw: string
): MainsQuestion[] {

  if (!raw.trim()) {
    throw new Error('Paste or upload JSON first.');
  }

  if (
    new TextEncoder().encode(raw).length >
    2_000_000
  ) {
    throw new Error('JSON package is too large.');
  }

  let parsed: unknown;

  try {

    parsed = JSON.parse(raw);

  } catch {

    throw new Error(
      'Invalid JSON. Check quotation marks and commas.'
    );

  }

  let records: unknown[];

  if (Array.isArray(parsed)) {

    records = parsed;

  } else if (
    isObject(parsed) &&
    Array.isArray(parsed.mains_questions)
  ) {

    records = parsed.mains_questions;

  } else {

    throw new Error(
      'Expected a mains_questions array.'
    );

  }

  if (
    records.length < 1 ||
    records.length > 50
  ) {
    throw new Error(
      'Import between 1 and 50 Mains questions.'
    );
  }

  const questions: MainsQuestion[] = [];

  const errors: string[] = [];

  const seen = new Set<string>();

  records.forEach((record, index) => {

    try {

      if (!isObject(record)) {

        throw new Error(
          'Question must be a JSON object.'
        );

      }

      const question =
        getText(record.question);

      const gsPaper =
        getText(record.gs_paper);

      const subject =
        getText(record.subject);

      const topic =
        getText(record.topic);

      const syllabusLink =
        getText(record.syllabus_link);

      const directive =
        getText(record.directive);

      const difficulty =
        getText(record.difficulty)
          .toLowerCase() || 'medium';

      const framework =
        getText(record.answer_framework);

      const keyPoints =
        getText(record.key_points);

      const introduction =
        getText(record.introduction_hint);

      const conclusion =
        getText(record.conclusion_hint);

      const sourceUrl =
        getText(record.source_url);

      const relevance =
        getText(record.relevance_note);

      if (
        question.length < 20 ||
        question.length > 10000
      ) {
        throw new Error(
          'Invalid question length.'
        );
      }

      if (!papers.includes(gsPaper)) {
        throw new Error(
          'Select GS-I, GS-II, GS-III or GS-IV.'
        );
      }

      if (!directive) {
        throw new Error(
          'Question directive is required.'
        );
      }

      if (
        !['easy', 'medium', 'hard']
          .includes(difficulty)
      ) {
        throw new Error(
          'Invalid difficulty.'
        );
      }

      const marks = record.marks;

      if (marks !== 10 && marks !== 15) {
        throw new Error(
          'Marks must be 10 or 15.'
        );
      }

      const wordLimit =
        marks === 10 ? 150 : 250;

      if (
        record.word_limit !== undefined &&
        record.word_limit !== wordLimit
      ) {
        throw new Error(
          `Expected word limit: ${wordLimit}.`
        );
      }

      if (framework.length < 100) {
        throw new Error(
          'Detailed model answer is required.'
        );
      }

      if (keyPoints.length < 20) {
        throw new Error(
          'Key points and value addition are required.'
        );
      }

      if (introduction.length < 20) {
        throw new Error(
          'Introduction is required.'
        );
      }

      if (conclusion.length < 20) {
        throw new Error(
          'Conclusion is required.'
        );
      }

      if (relevance.length < 10) {
        throw new Error(
          'Editorial relevance is required.'
        );
      }

      if (!sourceUrl) {
        throw new Error(
          'Source URL is required.'
        );
      }

      let url: URL;

      try {

        url = new URL(sourceUrl);

      } catch {

        throw new Error(
          'Invalid source URL.'
        );

      }

      if (
        !['http:', 'https:']
          .includes(url.protocol) ||
        url.username ||
        url.password ||
        /\s/.test(sourceUrl)
      ) {
        throw new Error(
          'Use a valid HTTP or HTTPS source URL.'
        );
      }

      const fingerprint =
        normalize(question);

      if (seen.has(fingerprint)) {
        throw new Error(
          'Duplicate question within JSON package.'
        );
      }

      seen.add(fingerprint);

      questions.push({

        question,
        gs_paper: gsPaper,
        subject,
        topic,
        syllabus_link: syllabusLink,
        directive,
        marks,
        word_limit: wordLimit,
        difficulty,
        answer_framework: framework,
        key_points: keyPoints,
        introduction_hint: introduction,
        conclusion_hint: conclusion,
        source_url: sourceUrl,
        relevance_note: relevance

      });

    } catch (error) {

      errors.push(
        `Question ${index + 1}: ${errorText(error)}`
      );

    }

  });

  if (errors.length) {

    throw new Error(errors.join('\n'));

  }

  return questions;

}

// ==========================================
// MAIN COMPONENT
// ==========================================

export function EditorialMainsBulkImport({

  editorialId,
  editorialTitle = '',
  editorialStatus = 'draft',
  onImported

}: Props) {

  const [raw, setRaw] =
    useState('');

  const [questions, setQuestions] =
    useState<MainsQuestion[]>([]);

  const [validated, setValidated] =
    useState(false);

  const [reviewed, setReviewed] =
    useState(false);

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState('');

  const [message, setMessage] =
    useState('');

  const [showAnswers, setShowAnswers] =
    useState(true);

  const [result, setResult] =
    useState<ImportResult | null>(null);

  const canImport =
    Boolean(editorialId) &&
    editorialStatus === 'draft';

  function updateRaw(value: string) {

    setRaw(value);
    setQuestions([]);
    setValidated(false);
    setReviewed(false);
    setResult(null);
    setError('');
    setMessage('');

  }

  function confirmReplace() {

    return (
      !raw.trim() ||
      window.confirm(
        'Replace existing JSON content?'
      )
    );

  }

  // ========================================
  // CLIPBOARD OPERATIONS
  // ========================================

  async function pasteClipboard() {

    if (!confirmReplace()) return;

    setBusy(true);

    try {

      const content =
        await navigator.clipboard.readText();

      if (!content.trim()) {

        throw new Error(
          'Clipboard is empty.'
        );

      }

      updateRaw(content);

      setMessage(
        'JSON pasted successfully.'
      );

    } catch {

      setError(
        'Clipboard unavailable. Paste manually using Ctrl + V.'
      );

    } finally {

      setBusy(false);

    }

  }

  async function copyJson() {

    try {

      await navigator.clipboard.writeText(raw);

      setError('');

      setMessage(
        'JSON copied successfully.'
      );

    } catch {

      setError(
        'Clipboard unavailable. Select text and press Ctrl + C.'
      );

    }

  }

  function formatJson() {

    try {

      updateRaw(
        JSON.stringify(
          JSON.parse(raw),
          null,
          2
        )
      );

      setMessage(
        'JSON formatted successfully.'
      );

    } catch {

      setError(
        'Invalid JSON. Formatting failed.'
      );

    }

  }

  function loadTemplate() {

    if (!confirmReplace()) return;

    updateRaw(
      JSON.stringify(template, null, 2)
    );

  }

  function downloadTemplate() {

    const blob = new Blob(

      [JSON.stringify(template, null, 2)],

      { type: 'application/json' }

    );

    const url =
      URL.createObjectURL(blob);

    const link =
      document.createElement('a');

    link.href = url;

    link.download =
      'editorial-mains-template.json';

    document.body.appendChild(link);

    link.click();

    link.remove();

    window.setTimeout(
      () => URL.revokeObjectURL(url),
      1000
    );

  }

  async function uploadFile(file?: File) {

    if (!file || !confirmReplace()) return;

    if (
      !file.name.toLowerCase().endsWith('.json')
    ) {

      setError('Select a JSON file.');

      return;

    }

    if (file.size > 2_000_000) {

      setError(
        'Maximum JSON file size is 2 MB.'
      );

      return;

    }

    setBusy(true);

    try {

      updateRaw(await file.text());

      setMessage(
        `Loaded ${file.name}. Validate before importing.`
      );

    } catch (error) {

      setError(errorText(error));

    } finally {

      setBusy(false);

    }

  }

  // ========================================
  // VALIDATE AND PREVIEW
  // ========================================

  function validateJson() {

    setError('');
    setMessage('');
    setValidated(false);
    setReviewed(false);
    setQuestions([]);
    setResult(null);

    try {

      const parsed = parseQuestions(raw);

      setQuestions(parsed);
      setValidated(true);

      setMessage(
        `${parsed.length} Mains question(s) passed local validation.`
      );

    } catch (error) {

      setError(errorText(error));

    }

  }

  // ========================================
  // TRANSACTIONAL DATABASE IMPORT
  // ========================================

  async function importQuestions() {

    const client = supabase;

    if (!client) {

      setError(
        'Supabase is not configured.'
      );

      return;

    }

    if (
      busy ||
      !canImport ||
      !validated ||
      !reviewed ||
      result
    ) {

      setError(
        'Select a draft editorial and review validated questions first.'
      );

      return;

    }

    if (
      !window.confirm(
        `Import ${questions.length} Mains questions and protected model answers as drafts?`
      )
    ) return;

    setBusy(true);
    setError('');
    setMessage('');

    try {

      const parsed = parseQuestions(raw);

      const {
        data,
        error: rpcError
      } = await client.rpc(

        'import_editorial_mains_questions',

        {
          p_editorial_id: editorialId,
          p_questions: parsed
        }

      );

      if (rpcError) throw rpcError;

      if (
        !isObject(data) ||
        data.success !== true ||
        data.imported !== parsed.length ||
        data.editorial_id !== editorialId
      ) {

        throw new Error(
          'Import result could not be confirmed. Check linked questions before retrying.'
        );

      }

      const response =
        data as unknown as ImportResult;

      setResult(response);
      setValidated(false);
      setReviewed(false);

      setMessage(
        `${response.imported} Mains questions imported successfully as drafts.`
      );

      if (onImported) {

        try {

          await onImported();

        } catch {

          setError(
            'Import succeeded, but the editorial view could not refresh.'
          );

        }

      }

    } catch (error) {

      setError(
        `${errorText(error)}\nDatabase validation failures roll back the batch. Check linked questions before retrying.`
      );

    } finally {

      setBusy(false);

    }

  }

  // ========================================
  // SUMMARY
  // ========================================

  const tenMarks = questions.filter(
    q => q.marks === 10
  ).length;

  const fifteenMarks = questions.filter(
    q => q.marks === 15
  ).length;

  const totalMarks = questions.reduce(
    (total, q) => total + q.marks,
    0
  );

  // ========================================
  // USER INTERFACE
  // ========================================

  return (

    <section style={panel}>

      <span className="eyebrow">
        UPSC STUDY HUB
      </span>

      <h2>
        Editorial Mains Bulk Import
      </h2>

      <p>
        Import UPSC-style Mains questions,
        model answers and answer-writing
        guidance through a single JSON package.
      </p>

      <div
        style={{
          ...panel,
          background: 'rgba(20,184,166,.06)'
        }}
      >

        <strong>Selected Editorial</strong>

        <p>
          {editorialTitle || editorialId}
        </p>

        <small>
          Status: {editorialStatus}
        </small>

        <p>
          Questions are saved as drafts.
          Model answers are stored separately
          in the protected solutions table.
        </p>

      </div>

      {!canImport && (

        <div
          style={{
            ...panel,
            color: '#fbbf24'
          }}
        >

          Select a saved draft editorial
          before importing Mains questions.

        </div>

      )}

      {error && (

        <div
          role="alert"
          style={{
            ...panel,
            color: '#fca5a5',
            background: 'rgba(239,68,68,.08)',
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
            color: '#6ee7b7',
            background: 'rgba(16,185,129,.08)'
          }}
        >

          {message}

        </div>

      )}

      <fieldset
        disabled={busy}
        style={{
          border: 0,
          margin: 0,
          padding: 0,
          minWidth: 0
        }}
      >

        <div style={row}>

          <button
            type="button"
            className="secondary-btn"
            onClick={loadTemplate}
          >

            Load JSON Template

          </button>

          <button
            type="button"
            className="secondary-btn"
            onClick={downloadTemplate}
          >

            Download Template

          </button>

        </div>

        <div style={panel}>

          <h3>Upload JSON File</h3>

          <input
            type="file"
            accept=".json,application/json"
            aria-label="Upload Mains JSON"
            style={field}
            onChange={event => {

              const file =
                event.target.files?.[0];

              void uploadFile(file);

              event.target.value = '';

            }}
          />

          <small>
            Maximum 50 questions per batch.
          </small>

        </div>

        <div style={panel}>

          <h3>
            Paste Mains Questions JSON
          </h3>

          <div style={row}>

            <button
              type="button"
              className="primary-btn"
              onClick={() =>
                void pasteClipboard()
              }
            >

              Paste JSON from Clipboard

            </button>

            <button
              type="button"
              className="secondary-btn"
              disabled={!raw.trim()}
              onClick={() => void copyJson()}
            >

              Copy JSON

            </button>

            <button
              type="button"
              className="secondary-btn"
              disabled={!raw.trim()}
              onClick={formatJson}
            >

              Format JSON

            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => {

                if (
                  window.confirm(
                    'Clear current JSON?'
                  )
                ) {

                  updateRaw('');

                }

              }}
            >

              Clear JSON

            </button>

          </div>

          <textarea
            aria-label="Mains questions JSON"
            value={raw}
            onChange={event =>
              updateRaw(event.target.value)
            }
            placeholder="Paste the complete mains_questions JSON package here..."
            spellCheck={false}
            style={{
              ...field,
              minHeight: 340,
              resize: 'vertical',
              fontFamily: 'monospace',
              fontSize: 13
            }}
          />

          <small>

            Characters: {
              raw.length.toLocaleString()
            }

          </small>

          <div style={row}>

            <button
              type="button"
              className="primary-btn"
              onClick={validateJson}
            >

              Validate JSON & Preview

            </button>

          </div>

        </div>

        {questions.length > 0 && (

          <>

            <div style={panel}>

              <h3>
                Mains Import Summary
              </h3>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns:
                    'repeat(auto-fit, minmax(110px, 1fr))',
                  gap: 10
                }}
              >

                {[

                  ['Total Questions', questions.length],
                  ['10 Marks', tenMarks],
                  ['15 Marks', fifteenMarks],
                  ['Total Marks', totalMarks]

                ].map(([label, value]) => (

                  <div
                    key={label}
                    style={{
                      ...panel,
                      marginBottom: 0
                    }}
                  >

                    <small>{label}</small>

                    <h2
                      style={{
                        color: '#5eead4',
                        margin: '8px 0 0'
                      }}
                    >

                      {value}

                    </h2>

                  </div>

                ))}

              </div>

              <h4>
                GS Paper Distribution
              </h4>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns:
                    'repeat(auto-fit, minmax(100px, 1fr))',
                  gap: 10
                }}
              >

                {papers.map(paper => (

                  <div
                    key={paper}
                    style={panel}
                  >

                    <small>{paper}</small>

                    <h3>

                      {questions.filter(
                        q => q.gs_paper === paper
                      ).length}

                    </h3>

                  </div>

                ))}

              </div>

              <p>

                Local duplicate screening
                completed. Database duplicate
                screening occurs during import.

              </p>

            </div>

            <div style={panel}>

              <h3>
                Mains Question Preview
              </h3>

              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 10,
                  marginBottom: 16
                }}
              >

                <input
                  type="checkbox"
                  checked={showAnswers}
                  onChange={event =>
                    setShowAnswers(
                      event.target.checked
                    )
                  }
                  style={{
                    width: 17,
                    height: 17,
                    flex: '0 0 17px',
                    margin: 0,
                    accentColor: '#14b8a6'
                  }}
                />

                Show model answers

              </label>

              {questions.map((q, index) => (

                <article
                  key={index}
                  style={panel}
                >

                  <small
                    style={{
                      color: '#5eead4',
                      textTransform: 'uppercase'
                    }}
                  >

                    Question {index + 1}
                    {' · '}
                    {q.gs_paper}
                    {' · '}
                    {q.difficulty}

                  </small>

                  <h3
                    style={{
                      whiteSpace: 'pre-wrap',
                      lineHeight: 1.7
                    }}
                  >

                    {q.question}

                  </h3>

                  <div style={row}>

                    <strong>
                      {q.marks} Marks
                    </strong>

                    <span>·</span>

                    <strong>
                      {q.word_limit} Words
                    </strong>

                    <span>·</span>

                    <span>
                      Directive: {q.directive}
                    </span>

                  </div>

                  <div style={panel}>

                    <p>

                      <strong>Subject: </strong>

                      {q.subject ||
                        'Inherited from editorial'}

                    </p>

                    <p>

                      <strong>Topic: </strong>

                      {q.topic ||
                        'Inherited from editorial'}

                    </p>

                    <p>

                      <strong>Syllabus: </strong>

                      {q.syllabus_link ||
                        'Inherited from editorial'}

                    </p>

                  </div>

                  {showAnswers && (

                    <div
                      style={{
                        ...panel,
                        background:
                          'rgba(20,184,166,.05)'
                      }}
                    >

                      <h3>
                        Model Answer & Guidance
                      </h3>

                      <p
                        style={{
                          color:
                            wordCount(
                              q.answer_framework
                            ) > q.word_limit
                              ? '#fbbf24'
                              : '#94a3b8'
                        }}
                      >

                        Model answer text:
                        {' '}

                        {wordCount(
                          q.answer_framework
                        )}

                        {' '}words

                        {' · '}

                        Target: {q.word_limit}

                      </p>

                      {wordCount(
                        q.answer_framework
                      ) > q.word_limit && (

                        <p
                          style={{
                            color: '#fbbf24'
                          }}
                        >

                          Review answer length.
                          The framework exceeds
                          the examination word limit.

                        </p>

                      )}

                      {[

                        [
                          'Introduction Guidance',
                          q.introduction_hint
                        ],

                        [
                          'Detailed Model Answer',
                          q.answer_framework
                        ],

                        [
                          'Key Points & Value Addition',
                          q.key_points
                        ],

                        [
                          'Conclusion Guidance',
                          q.conclusion_hint
                        ]

                      ].map(([label, content]) => (

                        <div
                          key={label}
                          style={{
                            marginBottom: 20
                          }}
                        >

                          <h4
                            style={{
                              color: '#5eead4'
                            }}
                          >

                            {label}

                          </h4>

                          <div
                            style={{
                              whiteSpace: 'pre-wrap',
                              lineHeight: 1.8
                            }}
                          >

                            {content}

                          </div>

                        </div>

                      ))}

                    </div>

                  )}

                  <h4>
                    Editorial Relevance
                  </h4>

                  <p
                    style={{
                      whiteSpace: 'pre-wrap'
                    }}
                  >

                    {q.relevance_note}

                  </p>

                  <a
                    href={q.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      color: '#5eead4'
                    }}
                  >

                    Open Source Reference

                  </a>

                </article>

              ))}

            </div>

          </>

        )}

        {validated && !result && (

          <div style={panel}>

            <h3>
              Review Before Import
            </h3>

            <label
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10
              }}
            >

              <input
                type="checkbox"
                checked={reviewed}
                onChange={event =>
                  setReviewed(
                    event.target.checked
                  )
                }
                style={{
                  width: 17,
                  height: 17,
                  flex: '0 0 17px',
                  margin: '3px 0 0',
                  accentColor: '#14b8a6'
                }}
              />

              <span>

                I have reviewed the questions,
                syllabus mapping, model answers,
                sources, marks and editorial relevance.

              </span>

            </label>

            <div style={row}>

              <button
                type="button"
                className="primary-btn"
                disabled={
                  !canImport ||
                  !validated ||
                  !reviewed
                }
                onClick={() =>
                  void importQuestions()
                }
              >

                Import {questions.length}
                {' '}
                Mains Questions as Drafts

              </button>

            </div>

          </div>

        )}

      </fieldset>

      {busy && (

        <div style={panel}>

          Processing request. Please wait...

        </div>

      )}

      {result && (

        <div
          style={{
            ...panel,
            background:
              'rgba(16,185,129,.08)'
          }}
        >

          <h3>
            Import Successful
          </h3>

          <h2
            style={{
              color: '#6ee7b7'
            }}
          >

            {result.imported}
            {' '}
            Mains Questions Imported

          </h2>

          <p>

            Questions, model answers and
            editorial links have been saved.

          </p>

          {Array.isArray(result.questions) &&

            result.questions.map((q, index) => (

              <div
                key={q.question_id}
                style={panel}
              >

                <strong>
                  Question {index + 1}
                </strong>

                <p
                  style={{
                    whiteSpace: 'pre-wrap'
                  }}
                >

                  {q.question}

                </p>

                <small>

                  {q.gs_paper}
                  {' · '}
                  {q.marks} Marks
                  {' · '}
                  {q.word_limit} Words
                  {' · '}
                  {q.status}

                </small>

              </div>

            ))

          }

        </div>

      )}

    </section>

  );

}

export default EditorialMainsBulkImport;
