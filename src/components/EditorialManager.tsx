
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { supabase } from '../lib/supabase';
import { MathText } from './MathText';
import { EditorialQuestionManager } from './EditorialQuestionManager';

import { EditorialBulkImport } from './EditorialBulkImport';
import { EditorialMasterBulkImport } from './EditorialMasterBulkImport';

type Status = 'draft' | 'review' | 'published' | 'archived';

const groups = [
  {
    title: 'Editorial Analysis',
    fields: [
      ['why_in_news', 'Why in News?'],
      ['quick_summary', 'Editorial in 60 Seconds'],
      ['background', 'Historical Background'],
      ['basic_concepts', 'Basic Concepts'],
      ['detailed_analysis', 'Detailed Editorial Analysis'],
      ['key_arguments', 'Key Arguments'],
      ['counterarguments', 'Counterarguments'],
      ['fact_vs_opinion', 'Facts versus Opinions'],
      ['stakeholder_analysis', 'Stakeholder Analysis'],
      ['multidimensional_analysis', 'Multidimensional Analysis']
    ]
  },
  {
    title: 'Value Addition',
    fields: [
      ['constitutional_aspects', 'Constitutional Provisions'],
      ['legal_aspects', 'Acts, Rules and Judgments'],
      ['government_initiatives', 'Government Initiatives'],
      ['facts_and_statistics', 'Facts and Statistics'],
      ['reports_and_indices', 'Reports and Indices'],
      ['committees', 'Committees and Recommendations'],
      ['international_perspective', 'International Perspective'],
      ['best_practices', 'Best Practices'],
      ['case_studies', 'Case Studies'],
      ['challenges', 'Challenges'],
      ['opportunities', 'Opportunities'],
      ['way_forward', 'Way Forward'],
      ['conclusion', 'Conclusion']
    ]
  },
  {
    title: 'Exam Enrichment',
    fields: [
      ['important_terminology', 'Important Terminology'],
      ['common_misconceptions', 'Common Misconceptions'],
      ['topic_timeline', 'Topic Evolution and Timeline'],
      ['prelims_takeaways', 'Prelims Takeaways'],
      ['essay_enrichment', 'Essay Enrichment'],
      ['interview_questions', 'Interview Questions'],
      ['revision_notes', 'Quick Revision Notes']
    ]
  }
];

const checks = [
  'Original headline and source verified',
  'Publication date verified',
  'UPSC syllabus linkage verified',
  'Duplicate topic checked',
  'Facts and statistics verified',
  'Balanced and neutral analysis',
  'Static concepts explained',
  'Prelims relevance reviewed',
  'Mains relevance reviewed',
  'Practice questions and answers verified',
  'PYQs verified where applicable',
  'Copyright and attribution checked',
  'Grammar and student preview reviewed'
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

type Editorial = {
  id?: string;
  title: string;
  original_headline: string;
  topic_key: string;
  publication_date: string;
  language: string;
  subject: string;
  topic: string;
  subtopic: string;
  gs_papers: string[];
  syllabus_link: string;
  tags: string[];
  importance: string;
  prelims_relevant: boolean;
  mains_relevant: boolean;
  essay_relevant: boolean;
  interview_relevant: boolean;
  monthly_selected: boolean;
  yearly_selected: boolean;
  reading_minutes: number;
  quality_checklist: Record<string, boolean>;
  review_notes: string;
  correction_notes: string;
  status: Status;
  [key: string]: unknown;
};

type Source = {
  id?: string;
  source_name: string;
  original_headline: string;
  author: string;
  source_url: string;
  publication_date: string;
  source_type: string;
  is_primary: boolean;
  verified: boolean;
};

type Question = {
  id: string;
  question: string;
  status: string;
};

type QuestionLink = {
  id: string;
  question_id: string;
  question_role: string;
  relevance_note: string;
};

const inputStyle: CSSProperties = {
  width: '100%',
  minHeight: 42,
  padding: '10px 12px',
  boxSizing: 'border-box',
  background: '#0e1525',
  color: '#f1f5f9',
  border: '1px solid rgba(148,163,184,.3)',
  borderRadius: 8,
  colorScheme: 'dark',
  fontSize: 14
};

const panelStyle: CSSProperties = {
  padding: 16,
  marginBottom: 16,
  border: '1px solid rgba(148,163,184,.2)',
  borderRadius: 12,
  minWidth: 0,
  boxSizing: 'border-box'
};

const checkboxGroupStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'row',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'flex-start',
  gap: 10,
  width: '100%',
  marginTop: 10,
  marginBottom: 20
};

const buttonGroupStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 10,
  marginTop: 12
};

function today() {
  const date = new Date();

  return new Date(
    date.getTime() -
    date.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10);
}

function emptyEditorial(): Editorial {
  const content: Record<string, string> = {};

  groups.forEach(group => {
    group.fields.forEach(([key]) => {
      content[key] = '';
    });
  });

  return {
    ...content,
    title: '',
    original_headline: '',
    topic_key: '',
    publication_date: today(),
    language: 'en',
    subject: 'Polity',
    topic: '',
    subtopic: '',
    gs_papers: [],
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
    quality_checklist: {},
    review_notes: '',
    correction_notes: '',
    status: 'draft'
  };
}

function emptySource(): Source {
  return {
    source_name: '',
    original_headline: '',
    author: '',
    source_url: '',
    publication_date: today(),
    source_type: 'newspaper',
    is_primary: false,
    verified: false
  };
}

function messageOf(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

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
  type = 'text'
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  type?: string;
}) {
  return (
    <label
      style={{
        display: 'grid',
        gap: 6,
        marginBottom: 14,
        width: '100%',
        minWidth: 0
      }}
    >
      <strong style={{ fontSize: 13 }}>
        {label}
      </strong>

      {multiline ? (
        <textarea
          style={{
            ...inputStyle,
            minHeight: 130,
            resize: 'vertical',
            lineHeight: 1.6
          }}
          value={value}
          onChange={e => onChange(e.target.value)}
        />
      ) : (
        <input
          type={type}
          style={inputStyle}
          value={value}
          onChange={e => onChange(e.target.value)}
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
        gap: 6,
        marginBottom: 14,
        width: '100%'
      }}
    >
      <strong style={{ fontSize: 13 }}>
        {label}
      </strong>

      <select
        style={inputStyle}
        value={value}
        onChange={e => onChange(e.target.value)}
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

// ================================================
// CORRECTED CHECKBOX COMPONENT
// ================================================

function CheckField({
  label,
  checked,
  onChange,
  fullWidth = false
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  fullWidth?: boolean;
}) {
  return (
    <label
      style={{
        display: 'inline-flex',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: 10,
        padding: '10px 14px',
        margin: 0,
        width: fullWidth ? '100%' : 'fit-content',
        maxWidth: '100%',
        minHeight: 44,
        boxSizing: 'border-box',
        borderRadius: 8,
        border: checked
          ? '1px solid #2dd4bf'
          : '1px solid rgba(148,163,184,.25)',
        background: checked
          ? 'rgba(20,184,166,.12)'
          : 'rgba(148,163,184,.04)',
        cursor: 'pointer',
        color: checked ? '#5eead4' : '#e2e8f0',
        fontSize: 14,
        fontWeight: 500,
        textAlign: 'left'
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={e => onChange(e.target.checked)}
        style={{
          appearance: 'auto',
          display: 'inline-block',
          width: 17,
          height: 17,
          minWidth: 17,
          minHeight: 17,
          maxWidth: 17,
          maxHeight: 17,
          padding: 0,
          margin: 0,
          flex: '0 0 17px',
          accentColor: '#14b8a6',
          cursor: 'pointer',
          boxShadow: 'none'
        }}
      />

      <span
        style={{
          display: 'inline-block',
          flex: '0 1 auto',
          minWidth: 0,
          width: 'auto',
          lineHeight: 1.5,
          whiteSpace: fullWidth ? 'normal' : 'nowrap',
          overflowWrap: 'normal',
          wordBreak: 'normal',
          textAlign: 'left'
        }}
      >
        {label}
      </span>
    </label>
  );
}

// ================================================
// MAIN EDITORIAL MANAGER
// ================================================

export function EditorialManager() {
  const [form, setForm] =
    useState<Editorial>(emptyEditorial);

  const [library, setLibrary] =
    useState<Editorial[]>([]);

  const [sources, setSources] =
    useState<Source[]>([]);

  const [source, setSource] =
    useState<Source>(emptySource);

  const [tab, setTab] =
    useState('Basic Details');

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');

  const [statusFilter, setStatusFilter] =
    useState('all');

  const [questionSearch, setQuestionSearch] =
    useState('');

  const [questionKind, setQuestionKind] =
    useState<'prelims' | 'mains'>('prelims');

  const [questionRole, setQuestionRole] =
    useState('practice');

  const [questionResults, setQuestionResults] =
    useState<Question[]>([]);

  const [prelimsLinks, setPrelimsLinks] =
    useState<QuestionLink[]>([]);

  const [mainsLinks, setMainsLinks] =
    useState<QuestionLink[]>([]);

  const [preview, setPreview] =
    useState(false);

  function change(key: string, value: unknown) {
    setForm(previous => ({
      ...previous,
      [key]: value
    }));
  }

  function changeSource(
    key: keyof Source,
    value: string | boolean
  ) {
    setSource(previous => ({
      ...previous,
      [key]: value
    }));
  }

  async function loadLibrary() {
    if (!supabase) return;

    try {
      const { data, error: queryError } =
        await supabase
          .from('editorials')
          .select('*')
          .order('publication_date', {
            ascending: false
          })
          .limit(200);

      if (queryError) throw queryError;

      setLibrary(
        (data || []) as Editorial[]
      );
    } catch (reason) {
      setError(messageOf(reason));
    }
  }

  useEffect(() => {
    void loadLibrary();
  }, []);

  async function loadRelations(id: string) {
    if (!supabase) return;

    const [s, p, m] = await Promise.all([
      supabase
        .from('editorial_sources')
        .select('*')
        .eq('editorial_id', id),

      supabase
        .from('editorial_prelims_links')
        .select(
          'id,question_id,question_role,relevance_note'
        )
        .eq('editorial_id', id),

      supabase
        .from('editorial_mains_links')
        .select(
          'id,question_id,question_role,relevance_note'
        )
        .eq('editorial_id', id)
    ]);

    if (s.error) throw s.error;
    if (p.error) throw p.error;
    if (m.error) throw m.error;

    setSources((s.data || []) as Source[]);

    setPrelimsLinks(
      (p.data || []) as QuestionLink[]
    );

    setMainsLinks(
      (m.data || []) as QuestionLink[]
    );
  }

  function reset() {
    setForm(emptyEditorial());
    setSource(emptySource());
    setSources([]);
    setPrelimsLinks([]);
    setMainsLinks([]);
    setQuestionResults([]);
    setQuestionSearch('');
    setMessage('');
    setError('');
    setTab('Basic Details');
    setPreview(false);
  }

  async function edit(item: Editorial) {
    setBusy(true);
    setError('');
    setMessage('');
    setQuestionResults([]);
    setSource(emptySource());

    try {
      if (item.id) {
        await loadRelations(item.id);
      }

      setForm({
        ...emptyEditorial(),
        ...item,
        quality_checklist:
          item.quality_checklist || {},
        gs_papers: item.gs_papers || [],
        tags: item.tags || []
      });

      setTab('Basic Details');
      setPreview(false);

    } catch (reason) {
      setError(messageOf(reason));

    } finally {
      setBusy(false);
    }
  }

  // ==============================================
  // EDITORIAL VALIDATION
  // ==============================================

  function validate(status: Status) {
    if (!form.title.trim()) {
      return 'Enter the simplified editorial title.';
    }

    if (!form.original_headline.trim()) {
      return 'Enter the original newspaper headline.';
    }

    if (!form.topic_key.trim()) {
      return 'Enter a unique topic key.';
    }

    if (!form.publication_date) {
      return 'Select the publication date.';
    }

    if (!form.subject.trim()) {
      return 'Select a subject.';
    }

    if (status === 'published') {
      const required = [
        'syllabus_link',
        'why_in_news',
        'quick_summary',
        'basic_concepts',
        'detailed_analysis',
        'revision_notes'
      ];

      if (
        required.some(
          key => !String(form[key] || '').trim()
        )
      ) {
        return 'Complete all essential analysis and revision fields before publishing.';
      }

      if (
        form.mains_relevant &&
        form.gs_papers.length === 0
      ) {
        return 'Select the relevant GS paper.';
      }

      if (
        form.mains_relevant &&
        (
          !String(form.way_forward || '').trim() ||
          !String(form.conclusion || '').trim()
        )
      ) {
        return 'Complete the way forward and conclusion.';
      }

      if (
        !sources.some(
          item => item.verified && item.is_primary
        )
      ) {
        return 'Add a verified primary source.';
      }

      if (
        form.prelims_relevant &&
        !prelimsLinks.some(
          item => item.question_role === 'practice'
        )
      ) {
        return 'Link at least one Prelims practice question.';
      }

      if (
        form.mains_relevant &&
        !mainsLinks.some(
          item => item.question_role === 'practice'
        )
      ) {
        return 'Link at least one Mains practice question.';
      }

      if (
        !checks.every(
          check => form.quality_checklist[check]
        )
      ) {
        return 'Complete the editorial quality checklist.';
      }
    }

    return '';
  }

  // ==============================================
  // SAVE EDITORIAL
  // ==============================================

  async function save(
    status: Status,
    addNext = false
  ) {
    if (!supabase) {
      setError('Supabase is not configured.');
      return;
    }

    setError('');
    setMessage('');

    const validationError = validate(status);

    if (validationError) {
      setError(validationError);
      return;
    }

    setBusy(true);

    try {
      const payload: Record<string, unknown> = {
        title: form.title.trim(),

        original_headline:
          form.original_headline.trim(),

        topic_key:
          form.topic_key.trim().toLowerCase(),

        publication_date:
          form.publication_date,

        language: form.language,
        subject: form.subject,
        topic: form.topic,
        subtopic: form.subtopic,
        gs_papers: form.gs_papers,
        syllabus_link: form.syllabus_link,

        tags: Array.from(
          new Set(
            form.tags
              .map(tag => tag.trim())
              .filter(Boolean)
          )
        ),

        importance: form.importance,

        prelims_relevant:
          form.prelims_relevant,

        mains_relevant:
          form.mains_relevant,

        essay_relevant:
          form.essay_relevant,

        interview_relevant:
          form.interview_relevant,

        monthly_selected:
          form.monthly_selected ||
          form.yearly_selected,

        yearly_selected:
          form.yearly_selected,

        reading_minutes: Math.max(
          1,
          Math.round(
            Number(form.reading_minutes) || 10
          )
        ),

        quality_checklist:
          form.quality_checklist,

        review_notes: form.review_notes,
        correction_notes: form.correction_notes,

        status
      };

      groups.forEach(group => {
        group.fields.forEach(([key]) => {
          payload[key] = String(form[key] || '');
        });
      });

      const request = form.id
        ? supabase
            .from('editorials')
            .update(payload)
            .eq('id', form.id)
        : supabase
            .from('editorials')
            .insert(payload);

      const { data, error: saveError } =
        await request.select('*').single();

      if (saveError) throw saveError;

      setForm(data as Editorial);

      await loadLibrary();

      if (addNext) {
        reset();
      }

      setMessage(
        status === 'published'
          ? 'Editorial published successfully.'
          : 'Editorial saved successfully.'
      );

    } catch (reason) {
      setError(messageOf(reason));

    } finally {
      setBusy(false);
    }
  }

  // ==============================================
  // SOURCE MANAGEMENT
  // ==============================================

  async function saveSource() {
    if (!supabase || !form.id) {
      setError('Save the editorial as a draft first.');
      return;
    }

    if (form.status === 'published') {
      setError('Save as draft before changing sources.');
      return;
    }

    if (
      !source.source_name.trim() ||
      !/^https?:\/\/\S+$/i.test(
        source.source_url.trim()
      )
    ) {
      setError('Enter a source name and valid URL.');
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const payload = {
        editorial_id: form.id,

        source_name:
          source.source_name.trim(),

        original_headline:
          source.original_headline,

        author: source.author,

        source_url:
          source.source_url.trim(),

        publication_date:
          source.publication_date || null,

        source_type: source.source_type,
        is_primary: source.is_primary,
        verified: source.verified
      };

      const request = source.id
        ? supabase
            .from('editorial_sources')
            .update(payload)
            .eq('id', source.id)
            .eq('editorial_id', form.id)
        : supabase
            .from('editorial_sources')
            .insert(payload);

      const { error: saveError } = await request;

      if (saveError) throw saveError;

      await loadRelations(form.id);

      setSource(emptySource());
      setMessage('Source saved successfully.');

    } catch (reason) {
      setError(messageOf(reason));

    } finally {
      setBusy(false);
    }
  }

  async function removeSource(id: string) {
    if (!supabase || !form.id) return;

    if (form.status === 'published') {
      setError('Save as draft before removing sources.');
      return;
    }

    if (!window.confirm('Remove this source?')) {
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const { error: deleteError } =
        await supabase
          .from('editorial_sources')
          .delete()
          .eq('id', id)
          .eq('editorial_id', form.id);

      if (deleteError) throw deleteError;

      await loadRelations(form.id);

      setSource(emptySource());
      setMessage('Source removed.');

    } catch (reason) {
      setError(messageOf(reason));

    } finally {
      setBusy(false);
    }
  }

  // ==============================================
  // PRELIMS AND MAINS QUESTION MANAGEMENT
  // ==============================================

  async function findQuestions() {
    if (!supabase) return;

    if (!questionSearch.trim()) {
      setError('Enter a question keyword.');
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');
    setQuestionResults([]);

    try {
      const table =
        questionKind === 'prelims'
          ? 'questions'
          : 'mains_questions';

      const { data, error: queryError } =
        await supabase
          .from(table)
          .select('id,question,status')
          .eq('status', 'published')
          .ilike(
            'question',
            `%${questionSearch.trim()}%`
          )
          .limit(30);

      if (queryError) throw queryError;

      setQuestionResults(
        (data || []) as Question[]
      );

      if (!data?.length) {
        setMessage('No matching published questions.');
      }

    } catch (reason) {
      setError(messageOf(reason));

    } finally {
      setBusy(false);
    }
  }

  async function linkQuestion(questionId: string) {
    if (!supabase || !form.id) {
      setError('Save the editorial as a draft first.');
      return;
    }

    if (form.status === 'published') {
      setError(
        'Save as draft before changing question links.'
      );
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const table =
        questionKind === 'prelims'
          ? 'editorial_prelims_links'
          : 'editorial_mains_links';

      const { error: linkError } =
        await supabase.from(table).insert({
          editorial_id: form.id,
          question_id: questionId,
          question_role: questionRole
        });

      if (linkError) throw linkError;

      await loadRelations(form.id);

      setMessage('Question linked successfully.');

    } catch (reason) {
      setError(messageOf(reason));

    } finally {
      setBusy(false);
    }
  }

  async function unlinkQuestion(
    kind: 'prelims' | 'mains',
    id: string
  ) {
    if (!supabase || !form.id) return;

    if (form.status === 'published') {
      setError(
        'Save as draft before removing question links.'
      );
      return;
    }

    if (!window.confirm('Remove this question link?')) {
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const table =
        kind === 'prelims'
          ? 'editorial_prelims_links'
          : 'editorial_mains_links';

      const { error: deleteError } =
        await supabase
          .from(table)
          .delete()
          .eq('id', id)
          .eq('editorial_id', form.id);

      if (deleteError) throw deleteError;

      await loadRelations(form.id);

      setMessage('Question link removed.');

    } catch (reason) {
      setError(messageOf(reason));

    } finally {
      setBusy(false);
    }
  }

  const filteredLibrary = library.filter(item => {
    const text = [
      item.title,
      item.original_headline,
      item.subject,
      item.topic_key
    ].join(' ').toLowerCase();

    return (
      text.includes(search.toLowerCase()) &&
      (
        statusFilter === 'all' ||
        item.status === statusFilter
      )
    );
  });

  const completedChecks = checks.filter(
    check => form.quality_checklist[check]
  ).length;

  
const tabs = [
  'Basic Details',
  'Editorial Analysis',
  'Value Addition',
  'Exam Enrichment',
  'Sources & Practice',
  'Review & Publish', 
'Bulk JSON Import',
'Unified Master Import',
'Editorial Library'

];


  const activeGroup = groups.find(
    group => group.title === tab
  );

  // ==============================================
  // USER INTERFACE
  // ==============================================

  return (
    <div
      className="editorial-manager"
      style={{
        width: '100%',
        minWidth: 0,
        boxSizing: 'border-box'
      }}
    >
      <div style={panelStyle}>
        <span className="eyebrow">
          UPSC STUDY HUB
        </span>

        <h2>Editorial Intelligence Centre</h2>

        <p>
          Comprehensive editorial analysis,
          Prelims practice, Mains preparation
          and revision.
        </p>

        <div
          className="tag-row"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8
          }}
        >
          <span className="tag">
            {form.id
              ? 'Editing Editorial'
              : 'New Editorial'}
          </span>

          <span className="tag">
            Status: {form.status}
          </span>

          <span className="tag">
            Sources: {sources.length}
          </span>

          <span className="tag">
            Prelims: {prelimsLinks.length}
          </span>

          <span className="tag">
            Mains: {mainsLinks.length}
          </span>
        </div>
      </div>

      {/* EDITORIAL NAVIGATION */}

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          marginBottom: 18
        }}
      >
        {tabs.map(item => (
          <button
            key={item}
            type="button"
            disabled={busy}
            className={
              tab === item
                ? 'primary-btn'
                : 'secondary-btn'
            }
            onClick={() => setTab(item)}
            style={{
              minHeight: 42,
              whiteSpace: 'normal'
            }}
          >
            {item}
          </button>
        ))}
      </div>

      {error && (
        <p
          role="alert"
          style={{
            color: '#fca5a5',
            padding: 12,
            borderRadius: 8,
            background: 'rgba(239,68,68,.08)',
            border: '1px solid rgba(239,68,68,.25)'
          }}
        >
          {error}
        </p>
      )}

      {message && (
        <p
          role="status"
          style={{
            color: '#6ee7b7',
            padding: 12,
            borderRadius: 8,
            background: 'rgba(16,185,129,.08)',
            border: '1px solid rgba(16,185,129,.25)'
          }}
        >
          {message}
        </p>
      )}

      <fieldset
        disabled={busy}
        style={{
          border: 0,
          padding: 0,
          margin: 0,
          minWidth: 0,
          width: '100%'
        }}
      >

        {/* ======================================
            BASIC DETAILS
            ====================================== */}

        {tab === 'Basic Details' && (
          <section style={panelStyle}>

            <h3>Basic Editorial Details</h3>

            <Field
              label="Original Newspaper Headline"
              value={form.original_headline}
              onChange={v =>
                change('original_headline', v)
              }
            />

            <Field
              label="Simplified Editorial Title"
              value={form.title}
              onChange={v =>
                change('title', v)
              }
            />

            <Field
              label="Unique Topic Key"
              value={form.topic_key}
              onChange={v =>
                change('topic_key', v)
              }
            />

            <small
              style={{
                display: 'block',
                marginBottom: 16,
                color: '#94a3b8'
              }}
            >
              Use a consistent key such as
              india-energy-transition.
            </small>

            <Field
              label="Publication Date"
              type="date"
              value={form.publication_date}
              onChange={v =>
                change('publication_date', v)
              }
            />

            <SelectField
              label="Language"
              value={form.language}
              options={['en', 'hi']}
              onChange={v =>
                change('language', v)
              }
            />

            <SelectField
              label="Subject"
              value={form.subject}
              options={subjects}
              onChange={v =>
                change('subject', v)
              }
            />

            <Field
              label="Topic"
              value={form.topic || ''}
              onChange={v =>
                change('topic', v)
              }
            />

            <Field
              label="Subtopic"
              value={form.subtopic || ''}
              onChange={v =>
                change('subtopic', v)
              }
            />

            {/* CORRECTED GS PAPER ALIGNMENT */}

            <h4
              style={{
                marginTop: 20,
                marginBottom: 10
              }}
            >
              GS Paper Relevance
            </h4>

            <div style={checkboxGroupStyle}>
              {papers.map(paper => (
                <CheckField
                  key={paper}
                  label={paper}
                  checked={
                    form.gs_papers.includes(paper)
                  }
                  onChange={checked =>
                    setForm(previous => ({
                      ...previous,
                      gs_papers: checked
                        ? Array.from(
                            new Set([
                              ...previous.gs_papers,
                              paper
                            ])
                          )
                        : previous.gs_papers.filter(
                            item => item !== paper
                          )
                    }))
                  }
                />
              ))}
            </div>

            <Field
              label="UPSC Syllabus Linkage"
              multiline
              value={form.syllabus_link || ''}
              onChange={v =>
                change('syllabus_link', v)
              }
            />

            <Field
              label="Tags — comma separated"
              value={form.tags.join(',')}
              onChange={v =>
                change('tags', v.split(','))
              }
            />

            <SelectField
              label="Exam Importance"
              value={form.importance}
              options={['high', 'medium', 'low']}
              onChange={v =>
                change('importance', v)
              }
            />

            <Field
              label="Estimated Reading Minutes"
              type="number"
              value={String(form.reading_minutes)}
              onChange={v =>
                change('reading_minutes', Number(v))
              }
            />

            {/* CORRECTED EXAM RELEVANCE ALIGNMENT */}

            <h4>Exam Relevance</h4>

            <div style={checkboxGroupStyle}>
              {[
                [
                  'prelims_relevant',
                  'Prelims Relevant'
                ],
                [
                  'mains_relevant',
                  'Mains Relevant'
                ],
                [
                  'essay_relevant',
                  'Essay Relevant'
                ],
                [
                  'interview_relevant',
                  'Interview Relevant'
                ]
              ].map(([key, label]) => (
                <CheckField
                  key={key}
                  label={label}
                  checked={Boolean(form[key])}
                  onChange={v =>
                    change(key, v)
                  }
                />
              ))}
            </div>

          </section>
        )}

        {/* ======================================
            ANALYSIS AND VALUE ADDITION
            ====================================== */}

        {activeGroup && (
          <section style={panelStyle}>

            <h3>{activeGroup.title}</h3>

            {activeGroup.fields.map(
              ([key, label]) => (
                <Field
                  key={key}
                  label={label}
                  multiline
                  value={String(form[key] || '')}
                  onChange={v =>
                    change(key, v)
                  }
                />
              )
            )}

          </section>
        )}

        {/* ======================================
            SOURCES AND PRACTICE
            ====================================== */}

        {tab === 'Sources & Practice' && (
          <>
            {!form.id && (
              <p>
                Save the editorial as a draft
                before adding sources or questions.
              </p>
            )}

            <section style={panelStyle}>

              <h3>Editorial Source References</h3>

              <Field
                label="Newspaper / Source Name"
                value={source.source_name}
                onChange={v =>
                  changeSource('source_name', v)
                }
              />

              <Field
                label="Original Headline"
                value={source.original_headline || ''}
                onChange={v =>
                  changeSource('original_headline', v)
                }
              />

              <Field
                label="Author"
                value={source.author || ''}
                onChange={v =>
                  changeSource('author', v)
                }
              />

              <Field
                label="Original Article URL"
                type="url"
                value={source.source_url}
                onChange={v =>
                  changeSource('source_url', v)
                }
              />

              <Field
                label="Publication Date"
                type="date"
                value={source.publication_date || ''}
                onChange={v =>
                  changeSource('publication_date', v)
                }
              />

              <SelectField
                label="Source Type"
                value={source.source_type}
                options={sourceTypes}
                onChange={v =>
                  changeSource('source_type', v)
                }
              />

              <div style={checkboxGroupStyle}>

                <CheckField
                  label="Primary Source"
                  checked={source.is_primary}
                  onChange={v =>
                    changeSource('is_primary', v)
                  }
                />

                <CheckField
                  label="Source Verified"
                  checked={source.verified}
                  onChange={v =>
                    changeSource('verified', v)
                  }
                />

              </div>

              <div style={buttonGroupStyle}>

                <button
                  type="button"
                  className="primary-btn"
                  disabled={!form.id}
                  onClick={() =>
                    void saveSource()
                  }
                >
                  {source.id
                    ? 'Update Source'
                    : 'Add Source'}
                </button>

                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() =>
                    setSource(emptySource())
                  }
                >
                  Clear Source
                </button>

              </div>

              {sources.map(item => (
                <div
                  key={item.id}
                  style={{
                    ...panelStyle,
                    marginTop: 12
                  }}
                >
                  <strong>
                    {item.source_name}
                  </strong>

                  <p>
                    {item.original_headline}
                  </p>

                  <p>
                    {item.verified
                      ? 'Verified'
                      : 'Not verified'}

                    {item.is_primary
                      ? ' · Primary source'
                      : ''}
                  </p>

                  <p
                    style={{
                      overflowWrap: 'anywhere'
                    }}
                  >
                    {item.source_url}
                  </p>

                  <div style={buttonGroupStyle}>

                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() =>
                        setSource(item)
                      }
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => {
                        if (item.id) {
                          void removeSource(item.id);
                        }
                      }}
                    >
                      Remove
                    </button>

                  </div>
                </div>
              ))}

            </section>

           
{/* ADVANCED EDITORIAL QUESTION MANAGER */}

<section style={panelStyle}>
  {form.id && form.status === 'draft' ? (
    <EditorialQuestionManager
      key={form.id}
      editorialId={form.id}
      editorialTitle={form.title}
      subject={form.subject}
      topic={form.topic || ''}
      syllabusLink={form.syllabus_link || ''}
      gsPapers={form.gs_papers || []}
      onSaved={async () => {
        if (form.id) {
          await loadRelations(form.id);
        }
      }}
    />
  ) : (
    <div
      style={{
        padding: 16,
        borderRadius: 10,
        border: '1px solid rgba(148,163,184,.25)',
        background: 'rgba(148,163,184,.05)'
      }}
    >
      <h3>Editorial Practice Studio</h3>

      <p style={{ color: '#94a3b8' }}>
        Save this editorial as a draft to create
        original UPSC Prelims and Mains questions.
      </p>

      <button
        type="button"
        className="primary-btn"
        disabled={busy}
        onClick={() => void save('draft')}
      >
        Save Draft &amp; Enable Question Manager
      </button>
    </div>
  )}
</section>

{/* EXISTING QUESTION LINKAGE */}


            <section style={panelStyle}>

              <h3>
                UPSC Practice Question Linkage
              </h3>

              <p>
                Search existing published questions
                to avoid creating duplicate records.
              </p>

              <SelectField
                label="Question Bank"
                value={questionKind}
                options={['prelims', 'mains']}
                onChange={v => {
                  setQuestionKind(
                    v === 'mains'
                      ? 'mains'
                      : 'prelims'
                  );

                  setQuestionResults([]);
                }}
              />

              <SelectField
                label="Question Category"
                value={questionRole}
                options={[
                  'practice',
                  'related_pyq'
                ]}
                onChange={setQuestionRole}
              />

              <Field
                label="Search Question Keyword"
                value={questionSearch}
                onChange={v => {
                  setQuestionSearch(v);
                  setQuestionResults([]);
                }}
              />

              <button
                type="button"
                className="primary-btn"
                onClick={() =>
                  void findQuestions()
                }
              >
                Search Questions
              </button>

              {questionResults.map(question => (
                <div
                  key={question.id}
                  style={{
                    ...panelStyle,
                    marginTop: 12
                  }}
                >
                  <div
                    style={{
                      whiteSpace: 'pre-wrap',
                      overflowWrap: 'anywhere',
                      lineHeight: 1.7
                    }}
                  >
                    <MathText
                      text={question.question}
                    />
                  </div>

                  <div style={buttonGroupStyle}>

                    <button
                      type="button"
                      className="secondary-btn"
                      disabled={
                        !form.id ||
                        (
                          questionKind === 'prelims'
                            ? prelimsLinks
                            : mainsLinks
                        ).some(
                          link =>
                            link.question_id ===
                            question.id
                        )
                      }
                      onClick={() =>
                        void linkQuestion(
                          question.id
                        )
                      }
                    >
                      Link Question
                    </button>

                  </div>
                </div>
              ))}

              <h4>
                Linked Prelims Questions:
                {' '}{prelimsLinks.length}
              </h4>

              {prelimsLinks.map(link => (
                <div
                  key={link.id}
                  style={panelStyle}
                >
                  <p>{link.question_role}</p>

                  <small
                    style={{
                      overflowWrap: 'anywhere'
                    }}
                  >
                    {link.question_id}
                  </small>

                  <div style={buttonGroupStyle}>

                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() =>
                        void unlinkQuestion(
                          'prelims',
                          link.id
                        )
                      }
                    >
                      Remove Link
                    </button>

                  </div>
                </div>
              ))}

              <h4>
                Linked Mains Questions:
                {' '}{mainsLinks.length}
              </h4>

              {mainsLinks.map(link => (
                <div
                  key={link.id}
                  style={panelStyle}
                >
                  <p>{link.question_role}</p>

                  <small
                    style={{
                      overflowWrap: 'anywhere'
                    }}
                  >
                    {link.question_id}
                  </small>

                  <div style={buttonGroupStyle}>

                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() =>
                        void unlinkQuestion(
                          'mains',
                          link.id
                        )
                      }
                    >
                      Remove Link
                    </button>

                  </div>
                </div>
              ))}

            </section>
          </>
        )}

        {/* ======================================
            REVIEW AND PUBLISH
            ====================================== */}

        {tab === 'Review & Publish' && (
          <section style={panelStyle}>

            <h3>Editorial Quality Control</h3>

            <p>
              Completed: {completedChecks}
              {' / '}{checks.length}
            </p>

            <progress
              value={completedChecks}
              max={checks.length}
              style={{
                width: '100%',
                accentColor: '#14b8a6',
                marginBottom: 16
              }}
            />

            {/* CORRECTED QUALITY CHECKLIST */}

            <div
              style={{
                display: 'grid',
                gridTemplateColumns:
                  'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
                gap: 10,
                marginTop: 10,
                marginBottom: 24
              }}
            >
              {checks.map(check => (
                <CheckField
                  key={check}
                  label={check}
                  fullWidth
                  checked={
                    Boolean(
                      form.quality_checklist[check]
                    )
                  }
                  onChange={v =>
                    setForm(previous => ({
                      ...previous,
                      quality_checklist: {
                        ...previous.quality_checklist,
                        [check]: v
                      }
                    }))
                  }
                />
              ))}
            </div>

            <h4>Revision Selection</h4>

            <div
              style={{
                display: 'grid',
                gap: 10,
                marginBottom: 20
              }}
            >
              <CheckField
                label="Include in Monthly Revision"
                fullWidth
                checked={form.monthly_selected}
                onChange={v =>
                  setForm(previous => ({
                    ...previous,
                    monthly_selected: v,
                    yearly_selected:
                      v
                        ? previous.yearly_selected
                        : false
                  }))
                }
              />

              <CheckField
                label="Include in Yearly Revision"
                fullWidth
                checked={form.yearly_selected}
                onChange={v =>
                  setForm(previous => ({
                    ...previous,
                    yearly_selected: v,
                    monthly_selected:
                      v || previous.monthly_selected
                  }))
                }
              />
            </div>

            <Field
              label="Internal Review Notes"
              multiline
              value={form.review_notes || ''}
              onChange={v =>
                change('review_notes', v)
              }
            />

            <Field
              label="Correction / Update Notes"
              multiline
              value={form.correction_notes || ''}
              onChange={v =>
                change('correction_notes', v)
              }
            />

            <div style={buttonGroupStyle}>

              <button
                type="button"
                className="primary-btn"
                onClick={() =>
                  void save('published')
                }
              >
                Save & Publish
              </button>

              <button
                type="button"
                className="secondary-btn"
                onClick={() =>
                  void save('review')
                }
              >
                Submit for Review
              </button>

              {form.id && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    if (
                      window.confirm(
                        'Archive this editorial?'
                      )
                    ) {
                      void save('archived');
                    }
                  }}
                >
                  Archive Editorial
                </button>
              )}

            </div>
          </section>
        )}

        {/* ======================================
            EDITORIAL LIBRARY
            ====================================== */}

      

{tab === 'Editorial Library' && (
  <section style={panelStyle}>
    <span className="eyebrow">
      UPSC STUDY HUB
    </span>

    <h2>Editorial Library</h2>

    <p>
      Search, review and manage saved editorials.
    </p>

    <div
      style={{
        display: 'grid',
        gridTemplateColumns:
          'repeat(auto-fit, minmax(220px, 1fr))',
        gap: 12,
        marginBottom: 16,
      }}
    >
      <div>
        <label>Search Editorials</label>

        <input
          style={inputStyle}
          type="text"
          placeholder="Search title, subject or topic..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      <div>
        <label>Publication Status</label>

        <select
          style={inputStyle}
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
        >
          <option value="all">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="review">Under Review</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </select>
      </div>
    </div>

    <button
      type="button"
      className="secondary-btn"
      onClick={() => void loadLibrary()}
    >
      Refresh Library
    </button>

    <p style={{ marginTop: 16 }}>
      Showing {filteredLibrary.length} of {library.length}
      {' '}editorials
    </p>

    {filteredLibrary.length === 0 && (
      <div style={panelStyle}>
        <p>No matching editorials found.</p>
        <p>
          Try changing the search or publication status,
          or refresh the library.
        </p>
      </div>
    )}

    <div
      style={{
        display: 'grid',
        gap: 12,
        marginTop: 16,
      }}
    >
      {filteredLibrary.map(item => (
        <article
          key={item.id}
          style={{
            ...panelStyle,
            marginBottom: 0,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <small>{item.publication_date}</small>

            <span
              style={{
                padding: '5px 10px',
                borderRadius: 8,
                background: 'rgba(20,184,166,0.12)',
                color: '#5eead4',
                textTransform: 'capitalize',
              }}
            >
              {item.status}
            </span>
          </div>

          <h3>{item.title}</h3>

          <p>
            {item.subject}
            {' · '}
            {item.gs_papers?.join(', ')}
          </p>

          <p>
           {String(item.quick_summary || item.original_headline || '')}
          </p>

          <button
            type="button"
            className="secondary-btn"
            disabled={busy}
            onClick={() => void edit(item)}
          >
            Open / Edit Editorial
          </button>
        </article>
      ))}
    </div>
  </section>
)}

{/* BULK JSON EDITORIAL IMPORT */}

{tab === 'Bulk JSON Import' && (
  <EditorialBulkImport
    onImported={async () => {
      await loadLibrary();
    }}
  />
)}

{/* UNIFIED MASTER EDITORIAL IMPORT */}

{tab === 'Unified Master Import' && (
  <EditorialMasterBulkImport
    onImported={async () => {
      await loadLibrary();
    }}
  />
)}


        {/* ======================================
            LIVE STUDENT PREVIEW
            ====================================== */}

       

{tab !== 'Editorial Library' &&
 tab !== 'Bulk JSON Import' &&
 tab !== 'Unified Master Import' && (


          <>
            <div style={panelStyle}>

              <button
                type="button"
                className="secondary-btn"
                onClick={() =>
                  setPreview(!preview)
                }
              >
                {preview
                  ? 'Hide Student Preview'
                  : 'Live Student Preview'}
              </button>

              {preview && (
                <article
                  style={{
                    marginTop: 20,
                    lineHeight: 1.7,
                    overflowWrap: 'anywhere'
                  }}
                >
                  <small>
                    {form.publication_date}
                    {' · '}{form.subject}
                    {' · '}{form.gs_papers.join(', ')}
                  </small>

                  <h2>
                    {form.title || 'Editorial Title'}
                  </h2>

                  <p>{form.original_headline}</p>

                  <h4>UPSC Syllabus Linkage</h4>

                  <MathText
                    text={form.syllabus_link || ''}
                  />

                  {groups.map(group => (
                    <div key={group.title}>

                      {group.fields.map(
                        ([key, label]) => {

                          const content =
                            String(
                              form[key] || ''
                            ).trim();

                          if (!content) return null;

                          return (
                            <section
                              key={key}
                              style={{
                                marginTop: 20,
                                lineHeight: 1.7,
                                overflowWrap: 'anywhere'
                              }}
                            >
                              <h3>{label}</h3>

                              <div
                                style={{
                                  whiteSpace: 'pre-wrap'
                                }}
                              >
                                <MathText
                                  text={content}
                                />
                              </div>
                            </section>
                          );
                        }
                      )}

                    </div>
                  ))}

                  <h3>Source References</h3>

                  {sources.map(item => (
                    <p key={item.id}>
                      {item.source_name}
                      {' — '}
                      {item.original_headline}
                    </p>
                  ))}

                  <h3>Practice Questions</h3>

                  <p>
                    Prelims: {prelimsLinks.length}
                    {' · '}
                    Mains: {mainsLinks.length}
                  </p>

                </article>
              )}

            </div>

            {/* ==================================
                SAVE AND ACTION BUTTONS
                ================================== */}

            <div
              style={{
                ...buttonGroupStyle,
                marginTop: 16,
                marginBottom: 24
              }}
            >
              <button
                type="button"
                className="primary-btn"
                onClick={() =>
                  void save('draft')
                }
              >
                {busy
                  ? 'Saving...'
                  : 'Save Draft'}
              </button>

              <button
                type="button"
                className="secondary-btn"
                onClick={() =>
                  void save('draft', true)
                }
              >
                Save & Add Next
              </button>

              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  if (
                    window.confirm(
                      'Start a new editorial? Unsaved changes will be lost.'
                    )
                  ) {
                    reset();
                  }
                }}
              >
                New Editorial
              </button>

            </div>
          </>
        )}

      </fieldset>
    </div>
  );
}

export default EditorialManager;
