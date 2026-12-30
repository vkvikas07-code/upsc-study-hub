
import { useState } from 'react';
import type { CSSProperties } from 'react';
import { supabase } from '../lib/supabase';

type Props = {
  onImported?: () => void | Promise<void>;
};

type DataRow = Record<string, unknown>;

type ImportItem = {
  editorial: DataRow;
  sources: DataRow[];
};

type ImportResult = {
  title: string;
  status: 'imported' | 'duplicate' | 'failed' | 'partial';
  message: string;
};

const textFields = [
  'topic',
  'subtopic',
  'syllabus_link',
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
  'revision_notes'
];

const papers = [
  'GS-I',
  'GS-II',
  'GS-III',
  'GS-IV',
  'Essay'
];

const sourceTypes = [
  'newspaper',
  'government',
  'report',
  'journal',
  'magazine',
  'international_body',
  'expert_discussion',
  'other'
];

const subjects = [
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
  'Other'
];

const panelStyle: CSSProperties = {
  padding: 16,
  marginBottom: 16,
  border: '1px solid rgba(148,163,184,.25)',
  borderRadius: 12,
  boxSizing: 'border-box',
  minWidth: 0
};

const inputStyle: CSSProperties = {
  width: '100%',
  padding: 12,
  background: '#0e1525',
  color: '#e2e8f0',
  border: '1px solid rgba(148,163,184,.3)',
  borderRadius: 8,
  boxSizing: 'border-box'
};

const rowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 10,
  marginTop: 12,
  marginBottom: 12
};

function today() {
  const date = new Date();

  return new Date(
    date.getTime() -
    date.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10);
}

function isObject(value: unknown): value is DataRow {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  );
}

function stringValue(value: unknown) {
  return typeof value === 'string'
    ? value.trim()
    : '';
}

function requiredText(
  value: unknown,
  field: string
) {
  const result = stringValue(value);

  if (!result) {
    throw new Error(`${field} is required.`);
  }

  return result;
}

function booleanValue(
  value: unknown,
  fallback: boolean
) {
  if (value === undefined) return fallback;

  if (typeof value !== 'boolean') {
    throw new Error(
      'Boolean fields must contain true or false.'
    );
  }

  return value;
}

function stringArray(
  value: unknown,
  field: string
): string[] {
  if (value === undefined) return [];

  if (
    !Array.isArray(value) ||
    value.some(item => typeof item !== 'string')
  ) {
    throw new Error(
      `${field} must be an array of strings.`
    );
  }

  return Array.from(
    new Set(
      value.map(item => item.trim()).filter(Boolean)
    )
  );
}

function validDate(
  value: unknown,
  field: string
) {
  const date = requiredText(value, field);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(
      `${field} must use YYYY-MM-DD format.`
    );
  }

  const parsed = new Date(`${date}T00:00:00Z`);

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== date
  ) {
    throw new Error(`${field} is invalid.`);
  }

  return date;
}

function validUrl(value: unknown) {
  const text = requiredText(value, 'source_url');

  let url: URL;

  try {
    url = new URL(text);
  } catch {
    throw new Error(`Invalid source URL: ${text}`);
  }

  if (
    !['https:', 'http:'].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    throw new Error(
      'Source URL must be a valid HTTP or HTTPS URL.'
    );
  }

  return text;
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

function errorCode(error: unknown) {
  if (
    error &&
    typeof error === 'object' &&
    'code' in error
  ) {
    return String(error.code);
  }

  return '';
}

function normalized(value: unknown) {
  return stringValue(value).toLowerCase();
}

function identityKeys(row: DataRow) {
  const suffix = [
    row.publication_date,
    row.language
  ].join('|');

  return [
    `topic|${normalized(row.topic_key)}|${suffix}`,
    `title|${normalized(row.title)}|${suffix}`
  ];
}

// ================================================
// JSON TEMPLATE
// ================================================

function createTemplate() {
  const content: DataRow = {};

  textFields.forEach(field => {
    content[field] = '';
  });

  return {
    schema_version: 1,

    editorials: [
      {
        ...content,

        title: 'Enter simplified editorial title',

        original_headline:
          'Enter original article headline',

        topic_key: 'enter-unique-topic-key',

        publication_date: today(),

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

        monthly_selected: false,

        yearly_selected: false,

        reading_minutes: 10,

        sources: [
          {
            source_name: 'Enter source name',

            original_headline:
              'Enter original article headline',

            author: '',

            source_url: '',

            publication_date: today(),

            source_type: 'newspaper',

            is_primary: true
          }
        ]
      }
    ]
  };
}

// ================================================
// VALIDATE EDITORIAL
// ================================================

function validateEditorial(
  item: unknown,
  index: number
): ImportItem {
  if (!isObject(item)) {
    throw new Error(
      `Editorial ${index + 1} must be an object.`
    );
  }

  const language =
    stringValue(item.language) || 'en';

  if (!['en', 'hi'].includes(language)) {
    throw new Error(
      'Language must be en or hi.'
    );
  }

  const subject = requiredText(
    item.subject,
    'subject'
  );

  if (!subjects.includes(subject)) {
    throw new Error(
      `Unsupported subject: ${subject}`
    );
  }

  const importance =
    stringValue(item.importance) || 'high';

  if (
    !['low', 'medium', 'high'].includes(importance)
  ) {
    throw new Error(
      'Importance must be low, medium or high.'
    );
  }

  const gsPapers = stringArray(
    item.gs_papers,
    'gs_papers'
  );

  if (
    gsPapers.some(paper => !papers.includes(paper))
  ) {
    throw new Error(
      'Invalid GS paper. Use GS-I, GS-II, GS-III, GS-IV or Essay.'
    );
  }

  const readingMinutes =
    item.reading_minutes === undefined
      ? 10
      : item.reading_minutes;

  if (
    typeof readingMinutes !== 'number' ||
    !Number.isInteger(readingMinutes) ||
    readingMinutes < 1 ||
    readingMinutes > 180
  ) {
    throw new Error(
      'reading_minutes must be an integer from 1 to 180.'
    );
  }

  const yearly = booleanValue(
    item.yearly_selected,
    false
  );

  const monthly = booleanValue(
    item.monthly_selected,
    false
  );

  const editorial: DataRow = {
    title: requiredText(item.title, 'title'),

    original_headline: requiredText(
      item.original_headline,
      'original_headline'
    ),

    topic_key: requiredText(
      item.topic_key,
      'topic_key'
    ).toLowerCase(),

    publication_date: validDate(
      item.publication_date,
      'publication_date'
    ),

    language,

    subject,

    gs_papers: gsPapers,

    tags: stringArray(item.tags, 'tags'),

    importance,

    prelims_relevant: booleanValue(
      item.prelims_relevant,
      true
    ),

    mains_relevant: booleanValue(
      item.mains_relevant,
      true
    ),

    essay_relevant: booleanValue(
      item.essay_relevant,
      false
    ),

    interview_relevant: booleanValue(
      item.interview_relevant,
      false
    ),

    monthly_selected: monthly || yearly,

    yearly_selected: yearly,

    reading_minutes: readingMinutes,

    quality_checklist: {},

    status: 'draft'
  };

  for (const field of textFields) {
    const value = item[field];

    if (
      value !== undefined &&
      value !== null &&
      typeof value !== 'string'
    ) {
      throw new Error(
        `${field} must contain text.`
      );
    }

    editorial[field] = stringValue(value);
  }

  if (
    editorial.mains_relevant === true &&
    gsPapers.length === 0
  ) {
    throw new Error(
      'Select at least one GS paper for a Mains-relevant editorial.'
    );
  }

  // Question import is intentionally deferred.
  // Never silently discard question data.

  const deferredFields = [
    'prelims_questions',
    'mains_questions',
    'questions',
    'related_pyqs',
    'visual_resources',
    'review_notes',
    'correction_notes'
  ];

  for (const field of deferredFields) {
    const value = item[field];

    if (
      value !== undefined &&
      value !== null &&
      value !== '' &&
      !(Array.isArray(value) && value.length === 0)
    ) {
      throw new Error(
        `${field} is not supported by this import version. Remove it from this package and retain it separately.`
      );
    }
  }

  if (
    !Array.isArray(item.sources) ||
    item.sources.length === 0
  ) {
    throw new Error(
      'At least one source reference is required.'
    );
  }

  if (item.sources.length > 30) {
    throw new Error(
      'Maximum 30 sources per editorial.'
    );
  }

  const urls = new Set<string>();

  const sources: DataRow[] =
    item.sources.map((source, sourceIndex) => {
      if (!isObject(source)) {
        throw new Error(
          `Source ${sourceIndex + 1} must be an object.`
        );
      }

      const url = validUrl(source.source_url);

      if (urls.has(url)) {
        throw new Error(
          `Duplicate source URL: ${url}`
        );
      }

      urls.add(url);

      const sourceType =
        stringValue(source.source_type) ||
        'newspaper';

      if (!sourceTypes.includes(sourceType)) {
        throw new Error(
          `Invalid source type: ${sourceType}`
        );
      }

      return {
        source_name: requiredText(
          source.source_name,
          'source_name'
        ),

        original_headline: stringValue(
          source.original_headline
        ),

        author: stringValue(source.author),

        source_url: url,

        publication_date:
          source.publication_date
            ? validDate(
                source.publication_date,
                'source publication_date'
              )
            : editorial.publication_date,

        source_type: sourceType,

        is_primary: booleanValue(
          source.is_primary,
          sourceIndex === 0
        ),

        // Verification requires human review.
        verified: false
      };
    });

  if (
    !sources.some(source => source.is_primary)
  ) {
    throw new Error(
      'Select at least one primary source.'
    );
  }

  return {
    editorial,
    sources
  };
}

// ================================================
// VALIDATE COMPLETE JSON PACKAGE
// ================================================

function parsePackage(raw: string) {
  if (!raw.trim()) {
    throw new Error('Paste or upload JSON first.');
  }

  if (raw.length > 2_000_000) {
    throw new Error(
      'JSON exceeds the 2 million character limit.'
    );
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(
      'Invalid JSON. Check commas, quotation marks and brackets.'
    );
  }

  let rows: unknown[];

  if (Array.isArray(parsed)) {
    rows = parsed;
  } else if (
    isObject(parsed) &&
    Array.isArray(parsed.editorials)
  ) {
    if (
      parsed.schema_version !== undefined &&
      parsed.schema_version !== 1
    ) {
      throw new Error(
        'Unsupported JSON schema version.'
      );
    }

    rows = parsed.editorials;
  } else if (isObject(parsed)) {
    rows = [parsed];
  } else {
    throw new Error(
      'JSON must contain an editorial object or an editorials array.'
    );
  }

  if (rows.length === 0) {
    throw new Error('No editorials found.');
  }

  if (rows.length > 50) {
    throw new Error(
      'Maximum 50 editorials per import.'
    );
  }

  const keys = new Set<string>();
  const items: ImportItem[] = [];
  const errors: string[] = [];

  rows.forEach((row, index) => {
    try {
      const item = validateEditorial(row, index);

      const identities = identityKeys(
        item.editorial
      );

      if (
        identities.some(key => keys.has(key))
      ) {
        throw new Error(
          'Duplicate topic key or title in this JSON package.'
        );
      }

      identities.forEach(key => keys.add(key));

      items.push(item);

    } catch (error) {
      errors.push(
        `Editorial ${index + 1}: ${errorMessage(error)}`
      );
    }
  });

  if (errors.length) {
    throw new Error(errors.join('\n'));
  }

  return items;
}

// ================================================
// MAIN BULK IMPORT COMPONENT
// ================================================

export function EditorialBulkImport({
  onImported
}: Props) {
  const [raw, setRaw] = useState('');

  const [items, setItems] =
    useState<ImportItem[]>([]);

  const [duplicates, setDuplicates] =
    useState<number[]>([]);

  const [results, setResults] =
    useState<ImportResult[]>([]);

  const [validated, setValidated] =
    useState(false);

  const [duplicateChecked, setDuplicateChecked] =
    useState(false);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState('');

  const [message, setMessage] = useState('');

  const [progress, setProgress] = useState(0);

  const [previewIndex, setPreviewIndex] =
    useState<number | null>(null);

  function updateRaw(value: string) {
    setRaw(value);
    setItems([]);
    setDuplicates([]);
    setResults([]);
    setValidated(false);
    setDuplicateChecked(false);
    setPreviewIndex(null);
    setProgress(0);
    setError('');
    setMessage('');
  }

  function loadTemplate() {
    if (
      raw.trim() &&
      !window.confirm(
        'Replace the current JSON with a blank template?'
      )
    ) {
      return;
    }

    updateRaw(
      JSON.stringify(createTemplate(), null, 2)
    );
  }

  function downloadTemplate() {
    const blob = new Blob(
      [
        JSON.stringify(
          createTemplate(),
          null,
          2
        )
      ],
      {
        type: 'application/json'
      }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;

    link.download =
      'upsc-editorial-import-template.json';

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

    setError('');

    if (!file.name.toLowerCase().endsWith('.json')) {
      setError('Select a JSON file.');
      return;
    }

    if (file.size > 5_000_000) {
      setError('Maximum file size is 5 MB.');
      return;
    }

    try {
      const content = await file.text();

      updateRaw(content);

      setMessage(
        `Loaded ${file.name}. Validate before importing.`
      );

    } catch (reason) {
      setError(errorMessage(reason));
    }
  }

  function validateJson() {
    setError('');
    setMessage('');
    setResults([]);
    setDuplicates([]);
    setDuplicateChecked(false);
    setValidated(false);
    setItems([]);

    try {
      const parsed = parsePackage(raw);

      setItems(parsed);
      setValidated(true);

      setMessage(
        `${parsed.length} editorial(s) passed JSON validation.`
      );

    } catch (reason) {
      setError(errorMessage(reason));
    }
  }

  // ==============================================
  // DATABASE DUPLICATE CHECK
  // ==============================================

  async function findDuplicates(
    parsed: ImportItem[]
  ) {
    const client = supabase;

    if (!client) {
      throw new Error(
        'Supabase is not configured.'
      );
    }

    const found: number[] = [];

    for (
      let index = 0;
      index < parsed.length;
      index++
    ) {
      const item = parsed[index].editorial;

      const keys = identityKeys(item);

      let offset = 0;
      let matched = false;

      while (!matched) {
        const {
          data,
          error: queryError
        } = await client
          .from('editorials')
          .select(
            'id,title,topic_key,publication_date,language'
          )
          .eq(
            'publication_date',
            String(item.publication_date)
          )
          .eq('language', String(item.language))
          .order('id', { ascending: true })
          .range(offset, offset + 499);

        if (queryError) throw queryError;

        const records = (data || []) as DataRow[];

        matched = records.some(record =>
          identityKeys(record).some(key =>
            keys.includes(key)
          )
        );

        if (matched || records.length < 500) {
          break;
        }

        offset += 500;
      }

      if (matched) {
        found.push(index);
      }
    }

    return found;
  }

  async function checkDuplicates() {
    setBusy(true);
    setError('');
    setMessage('');
    setDuplicateChecked(false);

    try {
      const parsed = parsePackage(raw);

      const found = await findDuplicates(parsed);

      setItems(parsed);
      setDuplicates(found);
      setValidated(true);
      setDuplicateChecked(true);

      setMessage(
        found.length
          ? `${found.length} existing editorial(s) found. They will be skipped.`
          : 'No matching editorial titles or topic keys found.'
      );

    } catch (reason) {
      setError(errorMessage(reason));

    } finally {
      setBusy(false);
    }
  }

  // ==============================================
  // IMPORT EDITORIALS AS DRAFTS
  // ==============================================

  async function importDrafts() {
    const client = supabase;

    if (!client) {
      setError('Supabase is not configured.');
      return;
    }

    if (!validated || !duplicateChecked) {
      setError(
        'Validate JSON and check duplicates first.'
      );
      return;
    }

    if (
      !window.confirm(
        'Import new editorials as drafts? Existing editorials will not be overwritten.'
      )
    ) {
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');
    setResults([]);
    setProgress(0);

    const report: ImportResult[] = [];

    try {
      const parsed = parsePackage(raw);

      const {
        data: authData,
        error: authError
      } = await client.auth.getUser();

      if (authError) throw authError;

      if (!authData.user) {
        throw new Error('Please log in again.');
      }

      const found = await findDuplicates(parsed);

      setDuplicates(found);

      for (
        let index = 0;
        index < parsed.length;
        index++
      ) {
        const item = parsed[index];

        const title = String(
          item.editorial.title
        );

        let editorialId: string | null = null;

        try {
          if (found.includes(index)) {
            report.push({
              title,
              status: 'duplicate',
              message:
                'Existing editorial retained unchanged.'
            });

            continue;
          }

          const payload: DataRow = {
            ...item.editorial,

            status: 'draft',

            quality_checklist: {},

            created_by: authData.user.id
          };

          const {
            data,
            error: insertError
          } = await client
            .from('editorials')
            .insert(payload)
            .select('id')
            .single();

          if (insertError) throw insertError;

          if (!data?.id) {
            throw new Error(
              'Editorial ID was not returned.'
            );
          }

          editorialId = String(data.id);

          const sourcePayload: DataRow[] =
            item.sources.map(source => ({
              ...source,

              editorial_id: editorialId,

              verified: false
            }));

          const {
            error: sourceError
          } = await client
            .from('editorial_sources')
            .insert(sourcePayload);

          if (sourceError) throw sourceError;

          report.push({
            title,

            status: 'imported',

            message:
              `Draft created with ${item.sources.length} source(s).`
          });

        } catch (reason) {
          if (editorialId) {
            report.push({
              title,

              status: 'partial',

              message:
                `Draft ${editorialId} was created, but source import could not be confirmed. Review it in Editorial Library. ${errorMessage(reason)}`
            });

          } else if (
            errorCode(reason) === '23505'
          ) {
            report.push({
              title,

              status: 'duplicate',

              message:
                'Database rejected a duplicate record.'
            });

          } else {
            report.push({
              title,

              status: 'failed',

              message: errorMessage(reason)
            });
          }

        } finally {
          setResults([...report]);

          setProgress(
            Math.round(
              ((index + 1) / parsed.length) * 100
            )
          );
        }
      }

      const imported = report.filter(
        item => item.status === 'imported'
      ).length;

      const skipped = report.filter(
        item => item.status === 'duplicate'
      ).length;

      const partial = report.filter(
        item => item.status === 'partial'
      ).length;

      const failed = report.filter(
        item => item.status === 'failed'
      ).length;

      setMessage(
        `Import finished: ${imported} imported, ${skipped} skipped, ${partial} partial, ${failed} failed.`
      );

      setDuplicateChecked(false);

      if (onImported) {
        try {
          await onImported();
        } catch {
          setError(
            'Import finished, but the library could not refresh. Refresh it manually.'
          );
        }
      }

    } catch (reason) {
      setError(errorMessage(reason));

    } finally {
      setBusy(false);
    }
  }

  const sourceCount = items.reduce(
    (total, item) => total + item.sources.length,
    0
  );

  const newCount =
    items.length - duplicates.length;

  const selected =
    previewIndex === null
      ? null
      : items[previewIndex];

  // ==============================================
  // USER INTERFACE
  // ==============================================

  return (
    <section style={panelStyle}>

      <span className="eyebrow">
        UPSC STUDY HUB
      </span>

      <h2>Editorial Bulk Import Studio</h2>

      <p>
        Import multiple editorial analyses
        and source references using structured JSON.
        All new editorials are saved as drafts.
      </p>

      <div
        style={{
          ...panelStyle,
          background: 'rgba(20,184,166,.06)'
        }}
      >
        <strong>Safe Import Mode</strong>

        <p>
          Existing editorials are never overwritten.
          Sources require manual verification.
          Practice questions are imported separately.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            ...panelStyle,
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
            ...panelStyle,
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

        <div style={rowStyle}>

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

        <div style={panelStyle}>

          <h3>Upload JSON File</h3>

          <input
            type="file"
            accept=".json,application/json"
            aria-label="Upload editorial JSON"
            onChange={event => {
              const file = event.target.files?.[0];

              void uploadFile(file);

              event.target.value = '';
            }}
            style={{
              ...inputStyle,
              background: '#0e1525',
              color: '#e2e8f0'
            }}
          />

          <p style={{ color: '#94a3b8' }}>
            Maximum 50 editorials per batch.
          </p>

        </div>

        <div style={panelStyle}>

         
<h3>Paste Editorial JSON</h3>

<div
  style={{
    display: 'flex',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12
  }}
>
  <button
    type="button"
    className="primary-btn"
    onClick={async () => {
      try {
        const content =
          await navigator.clipboard.readText();

        if (!content.trim()) {
          setError('Clipboard is empty.');
          return;
        }

        if (
          raw.trim() &&
          !window.confirm(
            'Replace existing JSON?'
          )
        ) {
          return;
        }

        updateRaw(content);

        setMessage(
          'JSON pasted successfully. Click Validate JSON.'
        );

      } catch {
        setError(
          'Clipboard access unavailable. Click the JSON text area and press Ctrl + V.'
        );
      }
    }}
  >
    Paste JSON from Clipboard
  </button>

  <button
    type="button"
    className="secondary-btn"
    disabled={!raw.trim()}
    onClick={async () => {
      try {
        await navigator.clipboard.writeText(raw);

        setMessage(
          'JSON copied successfully.'
        );

        setError('');

      } catch {
        setError(
          'Copy unavailable. Select the JSON text and press Ctrl + C.'
        );
      }
    }}
  >
    Copy JSON
  </button>

  <button
    type="button"
    className="secondary-btn"
    disabled={!raw.trim()}
    onClick={() => {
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
          'Invalid JSON. Please check the content.'
        );
      }
    }}
  >
    Format JSON
  </button>
</div>


          <textarea
            aria-label="Editorial JSON data"
            value={raw}
            onChange={event =>
              updateRaw(event.target.value)
            }
            placeholder="Paste the complete editorial JSON package here..."
            spellCheck={false}
            style={{
              ...inputStyle,
              minHeight: 340,
              resize: 'vertical',
              fontFamily: 'monospace',
              fontSize: 13,
              lineHeight: 1.6,
              tabSize: 2
            }}
          />

          <small>
            Characters: {raw.length.toLocaleString()}
          </small>

          <div style={rowStyle}>

            <button
              type="button"
              className="primary-btn"
              onClick={validateJson}
            >
              Validate JSON
            </button>

            <button
              type="button"
              className="secondary-btn"
              disabled={!validated}
              onClick={() =>
                void checkDuplicates()
              }
            >
              Check Duplicates
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                if (
                  window.confirm(
                    'Clear the current JSON package?'
                  )
                ) {
                  updateRaw('');
                }
              }}
            >
              Clear JSON
            </button>

          </div>

        </div>

        {validated && (
          <div style={panelStyle}>

            <h3>Import Summary</h3>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns:
                  'repeat(auto-fit, minmax(130px, 1fr))',
                gap: 10
              }}
            >
              {[
                ['Editorials', items.length],
                ['Sources', sourceCount],
                ['Duplicates', duplicates.length],
                ['New Drafts', newCount]
              ].map(([label, count]) => (
                <div
                  key={label}
                  style={{
                    ...panelStyle,
                    marginBottom: 0
                  }}
                >
                  <small>{label}</small>

                  <h2
                    style={{
                      margin: '8px 0 0',
                      color: '#5eead4'
                    }}
                  >
                    {count}
                  </h2>
                </div>
              ))}
            </div>

            <p>
              {duplicateChecked
                ? 'Database duplicate check completed.'
                : 'Database duplicate check pending.'}
            </p>

          </div>
        )}

        {items.length > 0 && (
          <div style={panelStyle}>

            <h3>Editorial Import Preview</h3>

            {items.map((item, index) => (
              <article
                key={index}
                style={panelStyle}
              >
                <small>
                  {String(
                    item.editorial.publication_date
                  )}
                  {' · '}
                  {String(item.editorial.subject)}
                </small>

                <h3>
                  {index + 1}.
                  {' '}
                  {String(item.editorial.title)}
                </h3>

                <p>
                  {String(
                    item.editorial.original_headline
                  )}
                </p>

                <p>
                  Sources: {item.sources.length}
                  {' · '}
                  Language: {
                    item.editorial.language === 'hi'
                      ? 'Hindi'
                      : 'English'
                  }
                </p>

                <p
                  style={{
                    color: duplicates.includes(index)
                      ? '#fbbf24'
                      : '#6ee7b7'
                  }}
                >
                  {duplicates.includes(index)
                    ? 'Duplicate — will be skipped'
                    : duplicateChecked
                      ? 'Ready for draft import'
                      : 'Validated — duplicate check pending'}
                </p>

                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() =>
                    setPreviewIndex(
                      previewIndex === index
                        ? null
                        : index
                    )
                  }
                >
                  {previewIndex === index
                    ? 'Hide Preview'
                    : 'View Complete Editorial'}
                </button>

              </article>
            ))}

          </div>
        )}

        {selected && (
          <article
            style={{
              ...panelStyle,
              overflowWrap: 'anywhere',
              lineHeight: 1.7
            }}
          >

            <h2>
              {String(selected.editorial.title)}
            </h2>

            <p>
              {String(
                selected.editorial.original_headline
              )}
            </p>

            {textFields.map(field => {
              const content = stringValue(
                selected.editorial[field]
              );

              if (!content) return null;

              const heading = field
                .replace(/_/g, ' ')
                .replace(
                  /\b\w/g,
                  letter => letter.toUpperCase()
                );

              return (
                <section
                  key={field}
                  style={{ marginBottom: 20 }}
                >
                  <h3>{heading}</h3>

                  <div
                    style={{
                      whiteSpace: 'pre-wrap'
                    }}
                  >
                    {content}
                  </div>
                </section>
              );
            })}

            <h3>Source References</h3>

            {selected.sources.map((source, index) => (
              <div
                key={index}
                style={panelStyle}
              >
                <strong>
                  {String(source.source_name)}
                </strong>

                <p>
                  {String(source.original_headline)}
                </p>

                <p>
                  {String(source.source_url)}
                </p>

                <small>
                  Pending manual verification
                </small>
              </div>
            ))}

          </article>
        )}

        <div style={rowStyle}>

          <button
            type="button"
            className="primary-btn"
            disabled={
              !validated ||
              !duplicateChecked ||
              newCount === 0
            }
            onClick={() => void importDrafts()}
          >
            Import All as Drafts
          </button>

        </div>

      </fieldset>

      {(busy || progress > 0) && (
        <div style={panelStyle}>

          <h3>Import Progress</h3>

          <progress
            value={progress}
            max={100}
            style={{
              width: '100%',
              accentColor: '#14b8a6'
            }}
          />

          <p>{progress}% completed</p>

        </div>
      )}

      {results.length > 0 && (
        <div style={panelStyle}>

          <h3>Import Results</h3>

          {results.map((result, index) => (
            <article
              key={index}
              style={panelStyle}
            >
              <strong>{result.title}</strong>

              <p
                style={{
                  color:
                    result.status === 'imported'
                      ? '#6ee7b7'
                      : result.status === 'duplicate'
                        ? '#fbbf24'
                        : '#fca5a5',
                  textTransform: 'uppercase',
                  fontSize: 13,
                  fontWeight: 600
                }}
              >
                {result.status}
              </p>

              <p
                style={{
                  overflowWrap: 'anywhere'
                }}
              >
                {result.message}
              </p>

            </article>
          ))}

        </div>
      )}

    </section>
  );
}

export default EditorialBulkImport;
