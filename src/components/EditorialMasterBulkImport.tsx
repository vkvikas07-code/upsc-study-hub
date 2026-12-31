
import { useState } from 'react';
import type { CSSProperties } from 'react';
import { supabase } from '../lib/supabase';

type JsonObject = Record<string, unknown>;

type Props = {
  onImported?: () => void | Promise<void>;
};

type MasterPackage = {
  schema_version: number;
  editorials: JsonObject[];
};

type ValidationResult = {
  data: MasterPackage | null;
  errors: string[];
  warnings: string[];
};

const MAX_BYTES = 5000000;

const SUBJECTS = [
  'History',
  'Art and Culture',
  'Geography',
  'Indian Society',
  'Polity',
  'Governance',
  'Social Justice',
  'International Relations',
  'Economy',
  'Agriculture',
  'Environment',
  'Science and Technology',
  'Internal Security',
  'Defence',
  'Disaster Management',
  'Ethics',
  'Essay',
  'Current Affairs',
  'Other',
];

const GS_PAPERS = [
  'GS-I',
  'GS-II',
  'GS-III',
  'GS-IV',
  'Essay',
];

const SOURCE_TYPES = [
  'newspaper',
  'government',
  'report',
  'journal',
  'magazine',
  'international_body',
  'expert_discussion',
  'other',
];

const ANALYSIS_FIELDS = [
  'why_in_news',
  'quick_summary',
  'background',
  'basic_concepts',
  'detailed_analysis',
  'key_arguments',
  'counterarguments',
  'fact_vs_opinion',
  'stakeholder_analysis',
  'multidimensional_analysis',
  'constitutional_aspects',
  'legal_aspects',
  'government_initiatives',
  'facts_and_statistics',
  'reports_and_indices',
  'committees',
  'international_perspective',
  'best_practices',
  'case_studies',
  'challenges',
  'opportunities',
  'way_forward',
  'conclusion',
  'important_terminology',
  'common_misconceptions',
  'topic_timeline',
  'prelims_takeaways',
  'essay_enrichment',
  'interview_questions',
  'revision_notes',
];

const BOOLEAN_FIELDS = [
  'prelims_relevant',
  'mains_relevant',
  'essay_relevant',
  'interview_relevant',
  'monthly_selected',
  'yearly_selected',
];

const EDITORIAL_FIELDS = [
  'title',
  'original_headline',
  'topic_key',
  'publication_date',
  'language',
  'subject',
  'topic',
  'subtopic',
  'gs_papers',
  'syllabus_link',
  'tags',
  'importance',
  'reading_minutes',
  'sources',
  'prelims_questions',
  'mains_questions',
  ...BOOLEAN_FIELDS,
  ...ANALYSIS_FIELDS,
];

const SOURCE_FIELDS = [
  'source_name',
  'original_headline',
  'author',
  'source_url',
  'publication_date',
  'source_type',
  'is_primary',
];

const PRELIMS_FIELDS = [
  'question',
  'options',
  'correct_index',
  'explanation',
  'difficulty',
  'source_url',
  'relevance_note',
];

const MAINS_FIELDS = [
  'question',
  'gs_paper',
  'subject',
  'topic',
  'syllabus_link',
  'directive',
  'marks',
  'word_limit',
  'difficulty',
  'answer_framework',
  'key_points',
  'introduction_hint',
  'conclusion_hint',
  'source_url',
  'relevance_note',
];

const panelStyle: CSSProperties = {
  border: '1px solid rgba(148,163,184,0.2)',
  borderRadius: 16,
  padding: 18,
  background: 'rgba(15,23,42,0.45)',
  marginBottom: 16,
};

const rowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 10,
  alignItems: 'center',
};

const textStyle: CSSProperties = {
  whiteSpace: 'pre-wrap',
  overflowWrap: 'anywhere',
  lineHeight: 1.7,
};

const inputStyle: CSSProperties = {
  width: '100%',
  minHeight: 360,
  boxSizing: 'border-box',
  background: '#0f172a',
  color: '#e2e8f0',
  border: '1px solid #334155',
  borderRadius: 12,
  padding: 14,
  fontFamily: 'monospace',
  fontSize: 13,
  lineHeight: 1.6,
  resize: 'vertical',
};

function isObject(value: unknown): value is JsonObject {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  );
}

function str(value: unknown): string {
  return typeof value === 'string'
    ? value.trim()
    : '';
}

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function normalize(value: unknown): string {
  return str(value)
    .toLowerCase()
    .replace(/[\p{P}\s]+/gu, ' ')
    .trim();
}

function validUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false;

  try {
    if (/\s/.test(value)) return false;

    const url = new URL(value);

    return (
      ['http:', 'https:'].includes(url.protocol) &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

function validDate(value: unknown): boolean {
  const date = str(value);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const parsed = new Date(`${date}T00:00:00Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  );
}

function label(value: string): string {
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function messageOf(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (isObject(error)) {
    return str(error.message) || 'Unknown error.';
  }

  return String(error);
}

function makeTemplate(): MasterPackage {
  const analysis: JsonObject = {};

  ANALYSIS_FIELDS.forEach((field) => {
    analysis[field] = '';
  });

  return {
    schema_version: 2,

    editorials: [
      {
        title: '',
        original_headline: '',
        topic_key: '',
        publication_date: '',
        language: 'en',
        subject: 'Polity',
        topic: '',
        subtopic: '',
        gs_papers: ['GS-II'],
        syllabus_link: '',
        tags: [],
        importance: 'high',
        prelims_relevant: true,
        mains_relevant: true,
        essay_relevant: false,
        interview_relevant: false,

        ...analysis,

        monthly_selected: true,
        yearly_selected: false,
        reading_minutes: 10,

        sources: [
          {
            source_name: '',
            original_headline: '',
            author: '',
            source_url: '',
            publication_date: '',
            source_type: 'newspaper',
            is_primary: true,
          },
        ],

        prelims_questions: [
          {
            question: '',
            options: ['', '', '', ''],
            correct_index: 0,
            explanation: '',
            difficulty: 'medium',
            source_url: '',
            relevance_note: '',
          },
        ],

        mains_questions: [
          {
            question: '',
            gs_paper: 'GS-II',
            subject: 'Polity',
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
            relevance_note: '',
          },
        ],
      },
    ],
  };
}

function downloadJson(
  filename: string,
  content: unknown
) {
  const blob = new Blob(
    [JSON.stringify(content, null, 2)],
    { type: 'application/json' }
  );

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');

  anchor.href = url;
  anchor.download = filename;

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

function validatePackage(raw: string): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const fail = (
    message: string
  ): ValidationResult => ({
    data: null,
    errors: [message],
    warnings: [],
  });

  if (!raw.trim()) {
    return fail('Paste or upload a JSON package.');
  }

  if (new TextEncoder().encode(raw).length > MAX_BYTES) {
    return fail('JSON exceeds the 5 MB size limit.');
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    return fail('Invalid JSON syntax.');
  }

  if (!isObject(parsed)) {
    return fail('Master package must be an object.');
  }

  if (parsed.schema_version !== 2) {
    errors.push('Schema version must be 2.');
  }

  if (
    !Array.isArray(parsed.editorials) ||
    parsed.editorials.length < 1 ||
    parsed.editorials.length > 10
  ) {
    return fail('Provide between 1 and 10 editorials.');
  }

  const checkFields = (
    item: JsonObject,
    allowed: string[],
    prefix: string
  ) => {
    Object.keys(item).forEach((key) => {
      if (!allowed.includes(key)) {
        errors.push(`${prefix}: Unsupported field "${key}".`);
      }
    });
  };

  checkFields(
    parsed,
    ['schema_version', 'editorials'],
    'Package'
  );

  const seenEditorials = new Set<string>();
  const seenTitles = new Set<string>();
  const seenPrelims = new Set<string>();
  const seenMains = new Set<string>();

  parsed.editorials.forEach((item, index) => {
    const prefix = `Editorial ${index + 1}`;

    if (!isObject(item)) {
      errors.push(`${prefix}: Must be an object.`);
      return;
    }

    checkFields(item, EDITORIAL_FIELDS, prefix);

    const title = str(item.title);
    const topicKey = str(item.topic_key);
    const date = str(item.publication_date);
    const language = item.language ?? 'en';

    if (title.length < 10) {
      errors.push(`${prefix}: Title is too short.`);
    }

    if (!str(item.original_headline)) {
      errors.push(`${prefix}: Original headline required.`);
    }

    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(topicKey)) {
      errors.push(`${prefix}: Invalid topic key.`);
    }

    if (!validDate(date)) {
      errors.push(`${prefix}: Invalid publication date.`);
    }

    if (!['en', 'hi'].includes(String(language))) {
      errors.push(`${prefix}: Invalid language.`);
    }

    if (!SUBJECTS.includes(str(item.subject))) {
      errors.push(`${prefix}: Invalid subject.`);
    }

    if (
      !['low', 'medium', 'high'].includes(
        String(item.importance ?? 'high')
      )
    ) {
      errors.push(`${prefix}: Invalid importance.`);
    }

    const identity =
      `${topicKey}|${date}|${language}`;

    const titleIdentity =
      `${normalize(title)}|${date}|${language}`;

    if (
      seenEditorials.has(identity) ||
      seenTitles.has(titleIdentity)
    ) {
      errors.push(`${prefix}: Duplicate editorial in package.`);
    }

    seenEditorials.add(identity);
    seenTitles.add(titleIdentity);

    BOOLEAN_FIELDS.forEach((field) => {
      if (
        field in item &&
        typeof item[field] !== 'boolean'
      ) {
        errors.push(`${prefix}: ${field} must be boolean.`);
      }
    });

    [
      ...ANALYSIS_FIELDS,
      'topic',
      'subtopic',
      'syllabus_link',
    ].forEach((field) => {
      if (
        field in item &&
        typeof item[field] !== 'string'
      ) {
        errors.push(`${prefix}: ${field} must be text.`);
      }
    });

    const gs = list(item.gs_papers);

    if (
      'gs_papers' in item &&
      !Array.isArray(item.gs_papers)
    ) {
      errors.push(`${prefix}: GS papers must be an array.`);
    }

    if (
      gs.some(
        (paper) => !GS_PAPERS.includes(String(paper))
      )
    ) {
      errors.push(`${prefix}: Invalid GS paper.`);
    }

    if (
      item.mains_relevant !== false &&
      gs.length === 0
    ) {
      errors.push(`${prefix}: GS mapping required.`);
    }

    if (
      'tags' in item &&
      (
        !Array.isArray(item.tags) ||
        item.tags.some((tag) => typeof tag !== 'string')
      )
    ) {
      errors.push(`${prefix}: Tags must be a text array.`);
    }

    const minutes = item.reading_minutes ?? 10;

    if (
      typeof minutes !== 'number' ||
      !Number.isInteger(minutes) ||
      minutes < 1 ||
      minutes > 180
    ) {
      errors.push(`${prefix}: Reading time must be 1–180 minutes.`);
    }

    [
      'quick_summary',
      'detailed_analysis',
      'way_forward',
      'conclusion',
      'revision_notes',
      'syllabus_link',
    ].forEach((field) => {
      if (!str(item[field])) {
        warnings.push(`${prefix}: ${label(field)} is empty.`);
      }
    });

    // Source validation

    const sources = list(item.sources);

    if (
      !Array.isArray(item.sources) ||
      sources.length < 1 ||
      sources.length > 30
    ) {
      errors.push(`${prefix}: Provide 1–30 sources.`);
    }

    const sourceUrls = new Set<string>();
    let primarySources = 0;

    sources.forEach((source, sourceIndex) => {
      const name = `${prefix}, source ${sourceIndex + 1}`;

      if (!isObject(source)) {
        errors.push(`${name}: Invalid source.`);
        return;
      }

      checkFields(source, SOURCE_FIELDS, name);

      if (!str(source.source_name)) {
        errors.push(`${name}: Source name required.`);
      }

      if (!validUrl(source.source_url)) {
        errors.push(`${name}: Invalid source URL.`);
      }

      const url = str(source.source_url);

      if (sourceUrls.has(url)) {
        errors.push(`${name}: Duplicate source URL.`);
      }

      sourceUrls.add(url);

      if (
        !SOURCE_TYPES.includes(
          String(source.source_type ?? 'newspaper')
        )
      ) {
        errors.push(`${name}: Invalid source type.`);
      }

      if (
        str(source.publication_date) &&
        !validDate(source.publication_date)
      ) {
        errors.push(`${name}: Invalid publication date.`);
      }

      if (
        'is_primary' in source &&
        typeof source.is_primary !== 'boolean'
      ) {
        errors.push(`${name}: is_primary must be boolean.`);
      }

      if (source.is_primary === true) {
        primarySources++;
      }
    });

    if (primarySources === 0) {
      warnings.push(`${prefix}: No primary source selected.`);
    }

    // Prelims validation

    const prelims = list(item.prelims_questions);

    if (
      'prelims_questions' in item &&
      !Array.isArray(item.prelims_questions)
    ) {
      errors.push(`${prefix}: Prelims questions must be an array.`);
    }

    if (prelims.length > 50) {
      errors.push(`${prefix}: Maximum 50 Prelims questions.`);
    }

    if (
      item.prelims_relevant === false &&
      prelims.length > 0
    ) {
      errors.push(`${prefix}: Prelims relevance is disabled.`);
    }

    if (
      item.prelims_relevant !== false &&
      prelims.length === 0
    ) {
      warnings.push(`${prefix}: No Prelims questions supplied.`);
    }

    prelims.forEach((question, questionIndex) => {
      const name =
        `${prefix}, Prelims ${questionIndex + 1}`;

      if (!isObject(question)) {
        errors.push(`${name}: Invalid question.`);
        return;
      }

      checkFields(question, PRELIMS_FIELDS, name);

      if (str(question.question).length < 10) {
        errors.push(`${name}: Question text is too short.`);
      }

      const fingerprint = normalize(question.question);

      if (seenPrelims.has(fingerprint)) {
        errors.push(`${name}: Duplicate Prelims question.`);
      }

      seenPrelims.add(fingerprint);

      const options = list(question.options);

      if (
        options.length !== 4 ||
        options.some((option) => !str(option)) ||
        new Set(options.map(normalize)).size !== 4
      ) {
        errors.push(`${name}: Four distinct options required.`);
      }

      const correct = question.correct_index;

      if (
        typeof correct !== 'number' ||
        !Number.isInteger(correct) ||
        correct < 0 ||
        correct > 3
      ) {
        errors.push(`${name}: Correct index must be 0–3.`);
      }

      if (str(question.explanation).length < 20) {
        errors.push(`${name}: Detailed explanation required.`);
      }

      if (!str(question.relevance_note)) {
        errors.push(`${name}: Relevance note required.`);
      }

      if (
        !['easy', 'medium', 'hard'].includes(
          String(question.difficulty ?? 'medium')
        )
      ) {
        errors.push(`${name}: Invalid difficulty.`);
      }

      if (
        str(question.source_url) &&
        !validUrl(question.source_url)
      ) {
        errors.push(`${name}: Invalid source URL.`);
      }

      if (!str(question.source_url)) {
        warnings.push(`${name}: Source URL missing.`);
      }
    });

    // Mains validation

    const mains = list(item.mains_questions);

    if (
      'mains_questions' in item &&
      !Array.isArray(item.mains_questions)
    ) {
      errors.push(`${prefix}: Mains questions must be an array.`);
    }

    if (mains.length > 50) {
      errors.push(`${prefix}: Maximum 50 Mains questions.`);
    }

    if (
      item.mains_relevant === false &&
      mains.length > 0
    ) {
      errors.push(`${prefix}: Mains relevance is disabled.`);
    }

    if (
      item.mains_relevant !== false &&
      mains.length === 0
    ) {
      warnings.push(`${prefix}: No Mains questions supplied.`);
    }

    mains.forEach((question, questionIndex) => {
      const name =
        `${prefix}, Mains ${questionIndex + 1}`;

      if (!isObject(question)) {
        errors.push(`${name}: Invalid question.`);
        return;
      }

      checkFields(question, MAINS_FIELDS, name);

      const questionText = str(question.question);

      if (
        questionText.length < 20 ||
        questionText.length > 10000
      ) {
        errors.push(`${name}: Invalid question length.`);
      }

      const fingerprint = normalize(questionText);

      if (seenMains.has(fingerprint)) {
        errors.push(`${name}: Duplicate Mains question.`);
      }

      seenMains.add(fingerprint);

      if (
        !GS_PAPERS.slice(0, 4).includes(
          str(question.gs_paper)
        )
      ) {
        errors.push(`${name}: Invalid GS paper.`);
      }

      if (!gs.includes(question.gs_paper)) {
        warnings.push(`${name}: GS paper differs from editorial mapping.`);
      }

      if (!str(question.directive)) {
        errors.push(`${name}: Directive required.`);
      }

      if (
        question.marks !== 10 &&
        question.marks !== 15
      ) {
        errors.push(`${name}: Marks must be 10 or 15.`);
      }

      const expectedWords =
        question.marks === 15 ? 250 : 150;

      if (
        'word_limit' in question &&
        question.word_limit !== expectedWords
      ) {
        errors.push(`${name}: Word limit must be ${expectedWords}.`);
      }

      if (
        !['easy', 'medium', 'hard'].includes(
          String(question.difficulty ?? 'medium')
        )
      ) {
        errors.push(`${name}: Invalid difficulty.`);
      }

      if (str(question.answer_framework).length < 100) {
        errors.push(`${name}: Model answer is too short.`);
      }

      [
        'key_points',
        'introduction_hint',
        'conclusion_hint',
      ].forEach((field) => {
        if (str(question[field]).length < 20) {
          errors.push(`${name}: ${label(field)} required.`);
        }
      });

      if (str(question.relevance_note).length < 10) {
        errors.push(`${name}: Relevance note required.`);
      }

      if (!validUrl(question.source_url)) {
        errors.push(`${name}: Valid source URL required.`);
      }

      const answer = str(question.answer_framework);

      const wordCount = answer
        ? answer.split(/\s+/).length
        : 0;

      if (wordCount > expectedWords * 1.2) {
        warnings.push(
          `${name}: Model answer exceeds the suggested word limit.`
        );
      }
    });
  });

  return {
    data:
      errors.length === 0
        ? {
            schema_version: 2,
            editorials: parsed.editorials as JsonObject[],
          }
        : null,

    errors,
    warnings,
  };
}

function getTotals(editorials: JsonObject[]) {
  return editorials.reduce(
    (total, editorial) => ({
      editorials: total.editorials + 1,

      sources:
        total.sources +
        list(editorial.sources).length,

      prelims:
        total.prelims +
        list(editorial.prelims_questions).length,

      mains:
        total.mains +
        list(editorial.mains_questions).length,
    }),
    {
      editorials: 0,
      sources: 0,
      prelims: 0,
      mains: 0,
    }
  );
}

export function EditorialMasterBulkImport({
  onImported,
}: Props) {
  const [raw, setRaw] = useState('');

  const [validation, setValidation] =
    useState<ValidationResult | null>(null);

  const [busy, setBusy] = useState(false);

  const [reviewed, setReviewed] = useState(false);

  const [showAnswers, setShowAnswers] = useState(false);

  const [message, setMessage] = useState('');

  const [error, setError] = useState('');

  const [result, setResult] =
    useState<JsonObject | null>(null);

  const [fileName, setFileName] = useState('');

  const data = validation?.data ?? null;

  const totals = getTotals(data?.editorials ?? []);

  function updateRaw(value: string) {
    setRaw(value);
    setValidation(null);
    setReviewed(false);
    setResult(null);
    setMessage('');
    setError('');
  }

  function runValidation() {
    setError('');
    setMessage('');
    setReviewed(false);
    setResult(null);

    const checked = validatePackage(raw);

    setValidation(checked);

    if (checked.data) {
      setMessage('JSON validation passed. Review the content below.');
    } else {
      setError('Validation failed. Correct the listed errors.');
    }
  }

  async function pasteClipboard() {
    try {
      const value = await navigator.clipboard.readText();

      updateRaw(value);

      setMessage('JSON pasted successfully.');
    } catch {
      setError('Clipboard unavailable. Use Ctrl+V in the JSON box.');
    }
  }

  async function copyJson() {
    try {
      await navigator.clipboard.writeText(raw);
      setMessage('JSON copied successfully.');
    } catch {
      setError('Clipboard unavailable. Select the JSON and press Ctrl+C.');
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

      setMessage('JSON formatted successfully.');
    } catch {
      setError('Invalid JSON. Formatting failed.');
    }
  }

  async function uploadFile(file?: File) {
    if (!file) return;

    if (file.size > MAX_BYTES) {
      setError('File exceeds the 5 MB limit.');
      return;
    }

    setBusy(true);

    try {
      const content = await file.text();

      updateRaw(content);

      setFileName(file.name);

      setMessage(`Loaded ${file.name}. Validate before importing.`);
    } catch (uploadError) {
      setError(messageOf(uploadError));
    } finally {
      setBusy(false);
    }
  }

  async function importMasterPackage() {
    if (busy || !reviewed || !data || result) {
      return;
    }

    const checked = validatePackage(raw);

    if (!checked.data) {
      setValidation(checked);
      setReviewed(false);
      setError('Package validation failed.');
      return;
    }

    const expected = getTotals(
      checked.data.editorials
    );

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const {
        data: authData,
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !authData.user) {
        throw new Error('Please sign in again.');
      }

      const {
        data: response,
        error: rpcError,
      } = await supabase.rpc(
        'import_editorial_master_v1',
        {
          p_package: checked.data,
        }
      );

      if (rpcError) {
        throw rpcError;
      }

      if (
        !isObject(response) ||
        response.success !== true
      ) {
        throw new Error(
          'Unexpected server response. Check the Editorial Library before retrying.'
        );
      }

      // Store the response before checking totals.
      // A successful database import must not be
      // accidentally repeated.

      setResult(response);
      setReviewed(false);

      if (
        response.editorials_imported !== expected.editorials ||
        response.sources_imported !== expected.sources ||
        response.prelims_imported !== expected.prelims ||
        response.mains_imported !== expected.mains ||
        response.status !== 'draft'
      ) {
        setError(
          'Server reported success but returned unexpected totals. Review the library before retrying.'
        );
        return;
      }

      setMessage(
        'Complete editorial package imported successfully as drafts.'
      );

      if (onImported) {
        try {
          await onImported();
        } catch {
          setMessage(
            'Import succeeded. Refresh the Editorial Library to see the new drafts.'
          );
        }
      }
    } catch (importError) {
      setReviewed(false);

      setError(
        `${messageOf(importError)} Check the Editorial Library before retrying if the connection was interrupted.`
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section style={panelStyle}>
      <span className="eyebrow">
        UPSC STUDY HUB
      </span>

      <h2>Unified Editorial JSON Import</h2>

      <p style={{ opacity: 0.8 }}>
        Import complete editorial study packages,
        sources, Prelims MCQs, Mains questions
        and protected model answers together.
        All imported content remains in draft status.
      </p>

      <div style={panelStyle}>
        <h3>Master JSON Package</h3>

        <div style={rowStyle}>
          <button
            type="button"
            className="secondary-btn"
            disabled={busy}
            onClick={pasteClipboard}
          >
            Paste JSON
          </button>

          <button
            type="button"
            className="secondary-btn"
            disabled={busy || !raw.trim()}
            onClick={copyJson}
          >
            Copy JSON
          </button>

          <button
            type="button"
            className="secondary-btn"
            disabled={busy || !raw.trim()}
            onClick={formatJson}
          >
            Format JSON
          </button>

          <button
            type="button"
            className="secondary-btn"
            disabled={busy}
            onClick={() => {
              updateRaw(
                JSON.stringify(makeTemplate(), null, 2)
              );
              setFileName('');
            }}
          >
            Load Template
          </button>

          <button
            type="button"
            className="secondary-btn"
            disabled={busy}
            onClick={() =>
              downloadJson(
                'upsc-editorial-master-template.json',
                makeTemplate()
              )
            }
          >
            Download Template
          </button>

          <button
            type="button"
            className="secondary-btn"
            disabled={busy}
            onClick={() => {
              updateRaw('');
              setFileName('');
            }}
          >
            Clear
          </button>
        </div>

        <div style={{ marginTop: 16 }}>
          <label>
            Upload JSON file
            <input
              type="file"
              accept=".json,application/json"
              disabled={busy}
              style={{
                display: 'block',
                marginTop: 8,
                maxWidth: '100%',
                color: '#cbd5e1',
              }}
              onChange={(event) => {
                const file = event.target.files?.[0];

                event.target.value = '';

                void uploadFile(file);
              }}
            />
          </label>

          {fileName && <p>Loaded file: {fileName}</p>}
        </div>

        <textarea
          value={raw}
          disabled={busy}
          onChange={(event) =>
            updateRaw(event.target.value)
          }
          placeholder="Paste schema version 2 master JSON here..."
          spellCheck={false}
          aria-label="Master editorial JSON"
          style={{
            ...inputStyle,
            marginTop: 16,
          }}
        />

        <p style={{ opacity: 0.7 }}>
          JSON size:{' '}
          {(
            new TextEncoder().encode(raw).length / 1024
          ).toFixed(1)} KB
          {' · '}Maximum 5 MB
        </p>

        <button
          type="button"
          className="primary-btn"
          disabled={busy || !raw.trim()}
          onClick={runValidation}
        >
          Validate Master JSON
        </button>
      </div>

      {message && (
        <div
          role="status"
          style={{
            ...panelStyle,
            color: '#86efac',
          }}
        >
          {message}
        </div>
      )}

      {error && (
        <div
          role="alert"
          style={{
            ...panelStyle,
            color: '#fca5a5',
          }}
        >
          {error}
        </div>
      )}

      {validation &&
        validation.errors.length > 0 && (
          <div style={panelStyle}>
            <h3 style={{ color: '#fca5a5' }}>
              Validation Errors ({validation.errors.length})
            </h3>

            <ul style={textStyle}>
              {validation.errors.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          </div>
        )}

      {validation &&
        validation.warnings.length > 0 && (
          <div style={panelStyle}>
            <h3 style={{ color: '#fcd34d' }}>
              Review Warnings ({validation.warnings.length})
            </h3>

            <ul style={textStyle}>
              {validation.warnings.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          </div>
        )}

      {data && (
        <>
          <div style={panelStyle}>
            <h3>Import Summary</h3>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns:
                  'repeat(auto-fit,minmax(130px,1fr))',
                gap: 12,
              }}
            >
              {[
                ['Editorials', totals.editorials],
                ['Sources', totals.sources],
                ['Prelims MCQs', totals.prelims],
                ['Mains Questions', totals.mains],
              ].map(([name, count]) => (
                <div
                  key={name}
                  style={{
                    ...panelStyle,
                    marginBottom: 0,
                  }}
                >
                  <div style={{ opacity: 0.8 }}>
                    {name}
                  </div>

                  <strong
                    style={{
                      fontSize: 30,
                      color: '#5eead4',
                    }}
                  >
                    {count}
                  </strong>
                </div>
              ))}
            </div>

            <p>
              Duplicate checking against the existing
              database will occur during the transactional
              import.
            </p>
          </div>

          <div style={panelStyle}>
            <div style={rowStyle}>
              <h3>Complete Content Preview</h3>

              <button
                type="button"
                className="secondary-btn"
                onClick={() =>
                  setShowAnswers((previous) => !previous)
                }
              >
                {showAnswers
                  ? 'Hide Answers'
                  : 'Show Answers'}
              </button>
            </div>

            {data.editorials.map((editorial, index) => (
              <details
                key={index}
                style={panelStyle}
              >
                <summary
                  style={{
                    cursor: 'pointer',
                    fontWeight: 600,
                    lineHeight: 1.6,
                  }}
                >
                  {index + 1}. {str(editorial.title)}
                </summary>

                <p>
                  {str(editorial.subject)}
                  {' · '}
                  {str(editorial.publication_date)}
                  {' · '}
                  {list(editorial.gs_papers).join(', ')}
                </p>

                <p>
                  <strong>Original headline:</strong>{' '}
                  {str(editorial.original_headline)}
                </p>

                <p>
                  <strong>Syllabus:</strong>{' '}
                  {str(editorial.syllabus_link)}
                </p>

                {ANALYSIS_FIELDS.map((field) =>
                  str(editorial[field]) ? (
                    <details
                      key={field}
                      style={{
                        ...panelStyle,
                        padding: 12,
                      }}
                    >
                      <summary style={{ cursor: 'pointer' }}>
                        {label(field)}
                      </summary>

                      <p style={textStyle}>
                        {str(editorial[field])}
                      </p>
                    </details>
                  ) : null
                )}

                <h4>Source References</h4>

                {list(editorial.sources).map(
                  (source, sourceIndex) => {
                    if (!isObject(source)) return null;

                    return (
                      <div
                        key={sourceIndex}
                        style={panelStyle}
                      >
                        <strong>
                          {str(source.source_name)}
                        </strong>

                        <p style={textStyle}>
                          {str(source.original_headline)}
                        </p>

                        {validUrl(source.source_url) && (
                          <a
                            href={str(source.source_url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: '#5eead4' }}
                          >
                            Open Source
                          </a>
                        )}

                        <p>
                          {source.is_primary === true
                            ? 'Primary source'
                            : 'Supporting source'}
                          {' · '}Verification pending
                        </p>
                      </div>
                    );
                  }
                )}

                <h4>Prelims Practice Questions</h4>

                {list(editorial.prelims_questions).map(
                  (question, questionIndex) => {
                    if (!isObject(question)) return null;

                    return (
                      <div
                        key={questionIndex}
                        style={panelStyle}
                      >
                        <strong style={textStyle}>
                          Q{questionIndex + 1}.{' '}
                          {str(question.question)}
                        </strong>

                        {list(question.options).map(
                          (option, optionIndex) => (
                            <p
                              key={optionIndex}
                              style={{
                                ...textStyle,
                                color:
                                  showAnswers &&
                                  question.correct_index === optionIndex
                                    ? '#86efac'
                                    : undefined,
                              }}
                            >
                              {String.fromCharCode(
                                65 + optionIndex
                              )}. {str(option)}
                            </p>
                          )
                        )}

                        {showAnswers && (
                          <div style={textStyle}>
                            <strong>Explanation:</strong>

                            <p>{str(question.explanation)}</p>
                          </div>
                        )}

                        <p>
                          Difficulty:{' '}
                          {str(question.difficulty) || 'medium'}
                        </p>

                        <p style={textStyle}>
                          {str(question.relevance_note)}
                        </p>
                      </div>
                    );
                  }
                )}

                <h4>Mains Practice Questions</h4>

                {list(editorial.mains_questions).map(
                  (question, questionIndex) => {
                    if (!isObject(question)) return null;

                    return (
                      <div
                        key={questionIndex}
                        style={panelStyle}
                      >
                        <strong style={textStyle}>
                          Q{questionIndex + 1}.{' '}
                          {str(question.question)}
                        </strong>

                        <p>
                          {str(question.gs_paper)}
                          {' · '}
                          {String(question.marks)} marks
                          {' · '}
                          {String(
                            question.word_limit ??
                            (question.marks === 15 ? 250 : 150)
                          )} words
                        </p>

                        {showAnswers && (
                          <>
                            {[
                              'answer_framework',
                              'key_points',
                              'introduction_hint',
                              'conclusion_hint',
                            ].map((field) => (
                              <div key={field}>
                                <strong>{label(field)}</strong>

                                <p style={textStyle}>
                                  {str(question[field])}
                                </p>
                              </div>
                            ))}
                          </>
                        )}

                        <p style={textStyle}>
                          {str(question.relevance_note)}
                        </p>
                      </div>
                    );
                  }
                )}
              </details>
            ))}
          </div>

          <div style={panelStyle}>
            <h3>Review and Import</h3>

            <p>
              Imported editorials and questions will
              require separate review and publication.
              Sources will remain unverified.
            </p>

            <label
              style={{
                display: 'flex',
                gap: 12,
                alignItems: 'flex-start',
                lineHeight: 1.6,
              }}
            >
              <input
                type="checkbox"
                checked={reviewed}
                disabled={busy || Boolean(result)}
                onChange={(event) =>
                  setReviewed(event.target.checked)
                }
              />

              <span>
                I have reviewed the content and warnings.
                I understand that all imported records
                will be saved as drafts.
              </span>
            </label>

            <button
              type="button"
              className="primary-btn"
              style={{ marginTop: 16 }}
              disabled={
                busy ||
                !reviewed ||
                Boolean(result)
              }
              onClick={importMasterPackage}
            >
              {busy
                ? 'Importing Master Package...'
                : result
                  ? 'Package Imported'
                  : 'Import Complete Editorial Package'}
            </button>
          </div>
        </>
      )}

      {result && (
        <div style={panelStyle}>
          <h3>Server Import Report</h3>

          <p>
            Editorials:{' '}
            {String(result.editorials_imported ?? 0)}
          </p>

          <p>
            Sources:{' '}
            {String(result.sources_imported ?? 0)}
          </p>

          <p>
            Prelims questions:{' '}
            {String(result.prelims_imported ?? 0)}
          </p>

          <p>
            Mains questions:{' '}
            {String(result.mains_imported ?? 0)}
          </p>

          <p>
            Status: {str(result.status)}
          </p>

          <button
            type="button"
            className="secondary-btn"
            onClick={() =>
              downloadJson(
                'editorial-master-import-report.json',
                result
              )
            }
          >
            Download Import Report
          </button>
        </div>
      )}
    </section>
  );
}

export default EditorialMasterBulkImport;
