
import { useState } from 'react';
import type { CSSProperties } from 'react';
import { supabase } from '../lib/supabase';

type Props = {
  editorialId: string;
  editorialTitle?: string;
  editorialStatus?: string;
  onImported?: () => void | Promise<void>;
};

type Question = {
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
  source_url: string;
  relevance_note: string;
};

type ImportResponse = {
  success: boolean;
  imported_count: number;
  editorial_id: string;
  status: string;
  questions: {
    question_id: string;
    question: string;
    status: string;
  }[];
};

const panel: CSSProperties = {
  padding: 16,
  marginBottom: 16,
  border: '1px solid rgba(148,163,184,.25)',
  borderRadius: 12,
  minWidth: 0,
  boxSizing: 'border-box'
};

const inputStyle: CSSProperties = {
  width: '100%',
  padding: 12,
  borderRadius: 8,
  border: '1px solid rgba(148,163,184,.3)',
  background: '#0e1525',
  color: '#e2e8f0',
  boxSizing: 'border-box'
};

const buttonRow: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 10,
  marginTop: 12,
  marginBottom: 12
};

const letters = ['A', 'B', 'C', 'D'];

const template = {
  prelims_questions: [
    {
      question: '',
      options: ['', '', '', ''],
      correct_index: 0,
      explanation: '',
      difficulty: 'medium',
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

function getError(error: unknown): string {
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

// ==========================================
// JSON VALIDATION
// ==========================================

function parseQuestions(raw: string): Question[] {

  if (!raw.trim()) {
    throw new Error('Paste or upload JSON first.');
  }

  if (raw.length > 2_000_000) {
    throw new Error('JSON package is too large.');
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(
      'Invalid JSON. Check commas and quotation marks.'
    );
  }

  let rows: unknown[];

  if (Array.isArray(parsed)) {

    rows = parsed;

  } else if (
    isObject(parsed) &&
    Array.isArray(parsed.prelims_questions)
  ) {

    rows = parsed.prelims_questions;

  } else {

    throw new Error(
      'Expected a prelims_questions array.'
    );

  }

  if (rows.length < 1 || rows.length > 50) {
    throw new Error(
      'Import between 1 and 50 questions.'
    );
  }

  const seen = new Set<string>();
  const errors: string[] = [];
  const questions: Question[] = [];

  rows.forEach((row, index) => {

    try {

      if (!isObject(row)) {
        throw new Error(
          'Question must be an object.'
        );
      }

      const question = getText(row.question);

      const explanation = getText(
        row.explanation
      );

      const relevance = getText(
        row.relevance_note
      );

      if (question.length < 10) {
        throw new Error(
          'Question text is too short.'
        );
      }

      if (explanation.length < 20) {
        throw new Error(
          'Detailed explanation is required.'
        );
      }

      if (!relevance) {
        throw new Error(
          'Editorial relevance is required.'
        );
      }

      if (
        !Array.isArray(row.options) ||
        row.options.length !== 4 ||
        row.options.some(
          option => typeof option !== 'string'
        )
      ) {
        throw new Error(
          'Exactly four text options are required.'
        );
      }

      const options = row.options.map(
        option => String(option).trim()
      );

      if (options.some(option => !option)) {
        throw new Error(
          'Answer options cannot be empty.'
        );
      }

      if (
        new Set(
          options.map(option =>
            option.toLowerCase()
          )
        ).size !== 4
      ) {
        throw new Error(
          'All four options must be different.'
        );
      }

      const correctIndex = row.correct_index;

      if (
        typeof correctIndex !== 'number' ||
        !Number.isInteger(correctIndex) ||
        correctIndex < 0 ||
        correctIndex > 3
      ) {
        throw new Error(
          'correct_index must be 0, 1, 2 or 3.'
        );
      }

      const difficulty =
        row.difficulty ?? 'medium';

      if (
        difficulty !== 'easy' &&
        difficulty !== 'medium' &&
        difficulty !== 'hard'
      ) {
        throw new Error(
          'Difficulty must be easy, medium or hard.'
        );
      }

      const sourceUrl = getText(
        row.source_url
      );

      if (sourceUrl) {

        let url: URL;

        try {
          url = new URL(sourceUrl);
        } catch {
          throw new Error(
            'Invalid source URL.'
          );
        }

        if (
          !['http:', 'https:'].includes(
            url.protocol
          ) ||
          url.username ||
          url.password
        ) {
          throw new Error(
            'Source URL must be HTTP or HTTPS.'
          );
        }

      }

      const fingerprint = normalize(question);

      if (seen.has(fingerprint)) {
        throw new Error(
          'Duplicate question within JSON package.'
        );
      }

      seen.add(fingerprint);

      questions.push({
        question,
        options,
        correct_index: correctIndex,
        explanation,
        difficulty,
        source_url: sourceUrl,
        relevance_note: relevance
      });

    } catch (error) {

      errors.push(
        `Question ${index + 1}: ${getError(error)}`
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

export function EditorialPrelimsBulkImport({
  editorialId,
  editorialTitle = '',
  editorialStatus = 'draft',
  onImported
}: Props) {

  const [raw, setRaw] = useState('');

  const [questions, setQuestions] =
    useState<Question[]>([]);

  const [validated, setValidated] =
    useState(false);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState('');

  const [message, setMessage] = useState('');

  const [result, setResult] =
    useState<ImportResponse | null>(null);

  const [showAnswers, setShowAnswers] =
    useState(true);

  const [reviewed, setReviewed] =
    useState(false);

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
        'Replace the existing JSON content?'
      )
    );

  }

  // ========================================
  // EASY CLIPBOARD PASTE
  // ========================================

  async function pasteClipboard() {

    if (!confirmReplace()) return;

    setBusy(true);

    try {

      const content =
        await navigator.clipboard.readText();

      if (!content.trim()) {
        throw new Error('Clipboard is empty.');
      }

      updateRaw(content);

      setMessage(
        'JSON pasted successfully.'
      );

    } catch {

      setError(
        'Clipboard access unavailable or empty. Paste manually using Ctrl + V.'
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
        'Clipboard access unavailable. Select the text and press Ctrl + C.'
      );

    }

  }

  function formatJson() {

    try {

      const formatted = JSON.stringify(
        JSON.parse(raw),
        null,
        2
      );

      updateRaw(formatted);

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

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;

    link.download =
      'editorial-prelims-template.json';

    document.body.appendChild(link);

    link.click();

    link.remove();

    window.setTimeout(
      () => URL.revokeObjectURL(url),
      1000
    );

  }

  async function uploadFile(file?: File) {

    if (!file) return;

    if (!confirmReplace()) return;

    if (
      !file.name.toLowerCase().endsWith('.json')
    ) {
      setError('Select a JSON file.');
      return;
    }

    if (file.size > 5_000_000) {
      setError('Maximum file size is 5 MB.');
      return;
    }

    setBusy(true);

    try {

      updateRaw(await file.text());

      setMessage(
        `Loaded ${file.name}. Validate before importing.`
      );

    } catch (reason) {

      setError(getError(reason));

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
        `${parsed.length} question(s) passed local validation.`
      );

    } catch (reason) {

      setError(getError(reason));

    }

  }

  // ========================================
  // TRANSACTIONAL DATABASE IMPORT
  // ========================================

  async function importQuestions() {

    const client = supabase;

    if (!client) {
      setError('Supabase is not configured.');
      return;
    }

    if (!canImport) {
      setError(
        'Select a saved draft editorial first.'
      );
      return;
    }

    if (!validated || !reviewed || result) {
      setError(
        'Validate and review the questions before importing.'
      );
      return;
    }

    if (
      !window.confirm(
        `Import ${questions.length} questions as drafts?`
      )
    ) {
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');
    setResult(null);

    try {

      const parsed = parseQuestions(raw);

      const {
        data,
        error: rpcError
      } = await client.rpc(
        'import_editorial_prelims_v1',
        {
          p_editorial_id: editorialId,
          p_questions: parsed
        }
      );

      if (rpcError) throw rpcError;

      if (
        !isObject(data) ||
        data.success !== true ||
        typeof data.imported_count !== 'number'
      ) {
        throw new Error(
          'Import result could not be confirmed. Refresh linked questions before retrying.'
        );
      }

      const response =
        data as unknown as ImportResponse;

      setResult(response);
      setValidated(false);
      setReviewed(false);

      setMessage(
        `${response.imported_count} questions imported and linked successfully as drafts.`
      );

      if (onImported) {

        try {

          await onImported();

        } catch {

          setError(
            'Import succeeded, but the editorial could not refresh. Refresh it manually.'
          );

        }

      }

    } catch (reason) {

      setError(
        `${getError(reason)}\nCheck the linked questions before retrying. Database validation errors roll back the batch.`
      );

    } finally {

      setBusy(false);

    }

  }

  const easyCount = questions.filter(
    q => q.difficulty === 'easy'
  ).length;

  const mediumCount = questions.filter(
    q => q.difficulty === 'medium'
  ).length;

  const hardCount = questions.filter(
    q => q.difficulty === 'hard'
  ).length;

  // ========================================
  // USER INTERFACE
  // ========================================

  return (

    <section style={panel}>

      <span className="eyebrow">
        UPSC STUDY HUB
      </span>

      <h2>
        Editorial Prelims Bulk Import
      </h2>

      <p>
        Import original UPSC-style MCQs,
        explanations and editorial relevance
        through a single JSON package.
      </p>

      <div
        style={{
          ...panel,
          background: 'rgba(20,184,166,.06)'
        }}
      >

        <strong>Selected Editorial</strong>

        <p>
          {editorialTitle ||
            'No editorial title provided'}
        </p>

        <small>
          Status: {editorialStatus}
        </small>

        <p>
          New questions are saved as drafts.
          They are not marked as UPSC PYQs.
        </p>

      </div>

      {!canImport && (

        <div
          style={{
            ...panel,
            color: '#fbbf24'
          }}
        >
          Save or select a draft editorial
          before importing questions.
        </div>

      )}

      {error && (

        <div
          role="alert"
          style={{
            ...panel,
            color: '#fca5a5',
            background: 'rgba(239,68,68,.08)',
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere'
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
          padding: 0,
          margin: 0,
          minWidth: 0
        }}
      >

        <div style={buttonRow}>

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
            aria-label="Upload Prelims JSON"
            style={inputStyle}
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

          <h3>Paste Prelims Questions JSON</h3>

          <div style={buttonRow}>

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
                    'Clear the current JSON?'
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
            aria-label="Prelims questions JSON"
            value={raw}
            onChange={event =>
              updateRaw(event.target.value)
            }
            placeholder="Paste the complete prelims_questions JSON package here..."
            spellCheck={false}
            style={{
              ...inputStyle,
              minHeight: 320,
              resize: 'vertical',
              fontFamily: 'monospace',
              fontSize: 13,
              lineHeight: 1.6
            }}
          />

          <small>
            Characters: {
              raw.length.toLocaleString()
            }
          </small>

          <div style={buttonRow}>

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

              <h3>Question Import Summary</h3>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns:
                    'repeat(auto-fit, minmax(110px, 1fr))',
                  gap: 10
                }}
              >

                {[
                  ['Total MCQs', questions.length],
                  ['Easy', easyCount],
                  ['Medium', mediumCount],
                  ['Hard', hardCount]
                ].map(([label, count]) => (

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
                      {count}
                    </h2>

                  </div>

                ))}

              </div>

              <p>
                Local duplicate screening completed.
                Database duplicate screening will
                occur during transactional import.
              </p>

            </div>

            <div style={panel}>

              <h3>Question Preview</h3>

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

                Show correct answers and explanations

              </label>

              {questions.map((q, index) => (

                <article
                  key={index}
                  style={{
                    ...panel,
                    overflowWrap: 'anywhere'
                  }}
                >

                  <small
                    style={{
                      color: '#94a3b8',
                      textTransform: 'uppercase'
                    }}
                  >
                    Question {index + 1}
                    {' · '}
                    {q.difficulty}
                    {' · '}
                    Original model MCQ
                  </small>

                  <h3
                    style={{
                      whiteSpace: 'pre-wrap',
                      lineHeight: 1.7
                    }}
                  >
                    {q.question}
                  </h3>

                  {q.options.map(
                    (option, optionIndex) => {

                      const correct =
                        showAnswers &&
                        optionIndex === q.correct_index;

                      return (

                        <div
                          key={optionIndex}
                          style={{
                            padding: 12,
                            marginBottom: 8,
                            borderRadius: 8,
                            border: correct
                              ? '1px solid #10b981'
                              : '1px solid rgba(148,163,184,.25)',
                            background: correct
                              ? 'rgba(16,185,129,.12)'
                              : 'transparent',
                            color: correct
                              ? '#6ee7b7'
                              : 'inherit',
                            whiteSpace: 'pre-wrap',
                            lineHeight: 1.6
                          }}
                        >

                          <strong>
                            {letters[optionIndex]}.
                          </strong>

                          {' '}

                          {option}

                          {correct &&
                            ' — Correct Answer'}

                        </div>

                      );

                    }
                  )}

                  {showAnswers && (

                    <div
                      style={{
                        ...panel,
                        marginTop: 16,
                        background:
                          'rgba(20,184,166,.05)'
                      }}
                    >

                      <h4>
                        Correct Answer:
                        {' '}
                        {letters[q.correct_index]}
                      </h4>

                      <h4>
                        Detailed Explanation
                      </h4>

                      <div
                        style={{
                          whiteSpace: 'pre-wrap',
                          lineHeight: 1.7
                        }}
                      >
                        {q.explanation}
                      </div>

                    </div>

                  )}

                  <h4>Editorial Relevance</h4>

                  <p
                    style={{
                      whiteSpace: 'pre-wrap'
                    }}
                  >
                    {q.relevance_note}
                  </p>

                  {q.source_url && (

                    <p>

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

                    </p>

                  )}

                </article>

              ))}

            </div>

          </>

        )}

        {validated && !result && (

          <div style={panel}>

            <h3>Review Before Import</h3>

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
                correct answers, explanations
                and editorial relevance.
              </span>

            </label>

            <div style={buttonRow}>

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
                MCQs as Drafts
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
            background: 'rgba(16,185,129,.08)'
          }}
        >

          <h3>Import Successful</h3>

          <h2
            style={{
              color: '#6ee7b7'
            }}
          >
            {result.imported_count}
            {' '}
            Questions Imported
          </h2>

          <p>
            Questions are linked to the
            selected editorial as drafts.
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
                  Status: {q.status}
                </small>

              </div>

            ))}

        </div>

      )}

    </section>

  );

}

export default EditorialPrelimsBulkImport;
