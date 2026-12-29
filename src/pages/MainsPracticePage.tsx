
import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties
} from 'react';

import { MathText } from '../components/MathText';
import { TopBar } from '../components/TopBar';
import { MainsPyqArchive } from '../components/MainsPyqArchive';
import type { MainsPyqArchiveQuestion } from '../components/MainsPyqArchive';
import { MainsAnswerWorkspace } from '../MainsAnswerWorkspace';
import type { MainsWorkspaceQuestion } from '../MainsAnswerWorkspace';
import { MyMainsEvaluations } from '../components/MyMainsEvaluations';
import { dedupeMainsQuestions } from '../lib/mainsQuestionDuplicate';
import { supabase } from '../lib/supabase';

type Section =
  | 'gs'
  | 'essay'
  | 'optional'
  | 'language'
  | 'other';

type Source =
  | 'all'
  | 'cse'
  | 'other_upsc'
  | 'state_psc';

type Tab =
  | 'practice'
  | 'pyq'
  | 'evaluations';

type Item = MainsWorkspaceQuestion & {
  question_type: 'practice' | 'pyq';
  original_section: Section;
  exam_authority: string | null;
  exam_name: string | null;
  state_name: string | null;
  paper_name: string | null;
  gs_relevance_papers: string[];
  tags: string[];
  difficulty: string;
  pyq_year: number | null;
  created_at: string;
};

type Choice = {
  value: string;
  label: string;
};

const PAGE_SIZE = 500;

const inputStyle: CSSProperties = {
  width: '100%',
  minHeight: 44,
  padding: '8px 12px',
  borderRadius: 10,
  border: '1px solid rgba(255,255,255,.15)',
  background: '#0e1525',
  color: '#f8fafc',
  colorScheme: 'dark'
};

const fieldStyle: CSSProperties = {
  display: 'grid',
  gap: 6,
  marginBottom: 12
};

function nullableString(
  value: unknown
): string | null {
  return value == null
    ? null
    : String(value);
}

function nullableNumber(
  value: unknown
): number | null {
  if (value == null || value === '') {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number)
    ? number
    : null;
}

function normalizeSection(
  value: unknown
): Section {
  switch (value) {
    case 'gs':
    case 'essay':
    case 'optional':
    case 'language':
    case 'other':
      return value;

    default:
      return 'gs';
  }
}

function stringArray(
  value: unknown
): string[] {
  return Array.isArray(value)
    ? value.map(String)
    : [];
}

function errorMessage(
  error: unknown
): string {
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

  return String(
    error || 'Something went wrong.'
  );
}

function normalizeQuestion(
  row: Record<string, unknown>
): Item {
  const original = normalizeSection(
    row.section_type
  );

  const special =
    original === 'language' ||
    original === 'other';

  return {
    id: String(row.id || ''),
    question: String(row.question || ''),

    question_type:
      row.question_type === 'pyq'
        ? 'pyq'
        : 'practice',

    original_section: original,

    section_type:
      special ? 'optional' : original,

    gs_paper:
      nullableString(row.gs_paper),

    optional_subject: special
      ? String(
          row.optional_subject ||
          row.paper_name ||
          row.subject ||
          'Specialised Paper'
        )
      : nullableString(
          row.optional_subject
        ),

    optional_paper:
      nullableString(row.optional_paper),

    subject:
      String(row.subject || ''),

    topic:
      nullableString(row.topic),

    syllabus_link:
      nullableString(row.syllabus_link),

    directive:
      nullableString(row.directive),

    marks:
      nullableNumber(row.marks),

    word_limit:
      nullableNumber(row.word_limit),

    pyq_year:
      nullableNumber(row.pyq_year),

    exam_authority:
      nullableString(row.exam_authority),

    exam_name:
      nullableString(row.exam_name),

    state_name:
      nullableString(row.state_name),

    paper_name:
      nullableString(row.paper_name),

    source:
      nullableString(row.source),

    source_url:
      nullableString(row.source_url),

    gs_relevance_papers:
      stringArray(row.gs_relevance_papers),

    tags:
      stringArray(row.tags),

    difficulty:
      String(row.difficulty || 'medium'),

    created_at:
      String(row.created_at || ''),

    // Model answers are not loaded
    // with the student question bank.
    // Protected solutions are retrieved
    // after successful answer submission.

    answer_framework: null,
    key_points: null,
    introduction_hint: null,
    conclusion_hint: null,
    framework_image_paths: []
  };
}

function choices(
  values: Array<
    string | number | null | undefined
  >
): Choice[] {
  return [
    ...new Set(
      values.filter(
        (value): value is string | number =>
          value !== null &&
          value !== undefined &&
          String(value).trim() !== ''
      )
    )
  ]
    .map(value => ({
      value: String(value),
      label: String(value)
    }))
    .sort((a, b) =>
      a.label.localeCompare(
        b.label,
        undefined,
        { numeric: true }
      )
    );
}

function allOption(
  label: string,
  values: Choice[]
): Choice[] {
  return [
    { value: 'all', label },
    ...values
  ];
}

function sourceOf(
  item: Item
): Exclude<Source, 'all'> {
  const authority = (
    item.exam_authority || ''
  )
    .trim()
    .toUpperCase();

  const exam = (
    item.exam_name || ''
  )
    .trim()
    .toLowerCase();

  if (
    item.state_name ||
    (authority && authority !== 'UPSC')
  ) {
    return 'state_psc';
  }

  if (
    !exam ||
    exam === 'cse' ||
    exam.includes('civil services')
  ) {
    return 'cse';
  }

  return 'other_upsc';
}

function paperOf(
  item: Item
): string {
  if (
    item.original_section === 'essay'
  ) {
    return 'Essay';
  }

  if (
    item.original_section === 'optional'
  ) {
    return [
      item.optional_subject,
      item.optional_paper
    ]
      .filter(Boolean)
      .join(' / ') || 'Optional';
  }

  return (
    item.paper_name ||
    item.gs_paper ||
    item.original_section.toUpperCase()
  );
}

function SelectField({
  label,
  value,
  onChange,
  options
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Choice[];
}) {
  return (
    <label style={fieldStyle}>
      {label}

      <select
        style={inputStyle}
        value={value}
        onChange={event =>
          onChange(event.target.value)
        }
      >
        {options.map(option => (
          <option
            key={option.value}
            value={option.value}
          >
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function MainsPracticePage() {
  const [tab, setTab] =
    useState<Tab>('practice');

  const [items, setItems] =
    useState<Item[]>([]);

  const [selected, setSelected] =
    useState<MainsWorkspaceQuestion | null>(
      null
    );

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState('');

  const [scope, setScope] =
    useState<Source>('all');

  const [exam, setExam] =
    useState('all');

  const [state, setState] =
    useState('all');

  const [paper, setPaper] =
    useState('all');

  const [section, setSection] =
    useState('all');

  const [kind, setKind] =
    useState('all');

  const [gs, setGs] =
    useState('all');

  const [optional, setOptional] =
    useState('all');

  const [optionalPaper, setOptionalPaper] =
    useState('all');

  const [marks, setMarks] =
    useState('all');

  const [year, setYear] =
    useState('all');

  const [search, setSearch] =
    useState('');

  const [expanded, setExpanded] =
    useState<string | null>(null);

  async function load() {
    if (!supabase) {
      setError(
        'Supabase is not configured.'
      );

      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const raw: Array<
        Record<string, unknown>
      > = [];

      for (
        let offset = 0;
        ;
        offset += PAGE_SIZE
      ) {
        // Student-safe query.
        // Do not select protected
        // model-answer columns here.

        const {
          data,
          error: queryError
        } = await supabase
          .from('mains_questions')
          .select(`
            id,
            question,
            question_type,
            section_type,
            exam_authority,
            exam_name,
            state_name,
            paper_name,
            gs_paper,
            optional_subject,
            optional_paper,
            gs_relevance_papers,
            subject,
            topic,
            syllabus_link,
            directive,
            marks,
            word_limit,
            pyq_year,
            source,
            source_url,
            tags,
            difficulty,
            created_at
          `)
          .eq('status', 'published')
          .in('section_type', [
            'gs',
            'essay',
            'optional',
            'language',
            'other'
          ])
          .order('created_at', {
            ascending: false
          })
          .order('id', {
            ascending: true
          })
          .range(
            offset,
            offset + PAGE_SIZE - 1
          );

        if (queryError) {
          throw queryError;
        }

        const page =
          (data || []) as Array<
            Record<string, unknown>
          >;

        raw.push(...page);

        if (page.length < PAGE_SIZE) {
          break;
        }
      }

      // Explicitly convert every property
      // into its required TypeScript type.
      // No unsafe "as Item" conversion.

      const prepared: Item[] =
        raw.map(normalizeQuestion);

      const cse = dedupeMainsQuestions(
        prepared.filter(
          question =>
            sourceOf(question) === 'cse'
        )
      );

      const other = prepared.filter(
        question =>
          sourceOf(question) !== 'cse'
      );

      setItems(
        [...cse, ...other].sort(
          (a, b) =>
            (b.created_at || '')
              .localeCompare(
                a.created_at || ''
              )
        )
      );

    } catch (reason) {
      setError(
        errorMessage(reason)
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const scoped = useMemo(
    () =>
      items.filter(
        question =>
          scope === 'all' ||
          sourceOf(question) === scope
      ),
    [items, scope]
  );

  const examNames = useMemo(
    () =>
      choices(
        scoped.map(
          question =>
            question.exam_name ||
            (
              sourceOf(question) === 'cse'
                ? 'Civil Services Examination'
                : null
            )
        )
      ),
    [scoped]
  );

  const states = useMemo(
    () =>
      choices(
        scoped.map(
          question =>
            question.state_name
        )
      ),
    [scoped]
  );

  const narrowed = useMemo(
    () =>
      scoped.filter(question => {
        const name =
          question.exam_name ||
          (
            sourceOf(question) === 'cse'
              ? 'Civil Services Examination'
              : ''
          );

        return (
          (
            exam === 'all' ||
            name === exam
          ) &&
          (
            state === 'all' ||
            question.state_name === state
          )
        );
      }),
    [scoped, exam, state]
  );

  const papers = useMemo(
    () =>
      choices(
        narrowed.map(
          question =>
            question.paper_name
        )
      ),
    [narrowed]
  );

  const optionalSubjects = useMemo(
    () =>
      choices(
        narrowed
          .filter(
            question =>
              question.original_section ===
              'optional'
          )
          .map(
            question =>
              question.optional_subject
          )
      ),
    [narrowed]
  );

  const optionalPapers = useMemo(
    () =>
      choices(
        narrowed
          .filter(
            question =>
              question.original_section ===
              'optional'
          )
          .map(
            question =>
              question.optional_paper
          )
      ),
    [narrowed]
  );

  const gsPapers = useMemo(
    () =>
      choices([
        'GS-I',
        'GS-II',
        'GS-III',
        'GS-IV',

        ...narrowed.map(
          question =>
            question.gs_paper
        ),

        ...narrowed.flatMap(
          question =>
            question.gs_relevance_papers
        )
      ]),
    [narrowed]
  );

  const marksChoices = useMemo(
    () =>
      choices(
        narrowed.map(
          question =>
            question.marks
        )
      ),
    [narrowed]
  );

  const yearChoices = useMemo(
    () =>
      choices(
        narrowed.map(
          question =>
            question.pyq_year
        )
      ),
    [narrowed]
  );

  const results = useMemo(
    () =>
      narrowed.filter(question => {
        if (
          paper !== 'all' &&
          question.paper_name !== paper
        ) {
          return false;
        }

        if (section === 'gs') {
          if (
            question.original_section !==
              'gs' &&
            !(
              question.original_section ===
                'optional' &&
              question.gs_relevance_papers
                .length
            )
          ) {
            return false;
          }
        } else if (
          section !== 'all' &&
          question.original_section !==
            section
        ) {
          return false;
        }

        if (
          kind !== 'all' &&
          question.question_type !== kind
        ) {
          return false;
        }

        if (
          gs !== 'all' &&
          section !== 'essay' &&
          section !== 'optional' &&
          question.gs_paper !== gs &&
          !question.gs_relevance_papers
            .includes(gs)
        ) {
          return false;
        }

        if (
          optional !== 'all' &&
          question.original_section ===
            'optional' &&
          question.optional_subject !==
            optional
        ) {
          return false;
        }

        if (
          optionalPaper !== 'all' &&
          question.original_section ===
            'optional' &&
          question.optional_paper !==
            optionalPaper
        ) {
          return false;
        }

        if (
          marks !== 'all' &&
          String(question.marks) !== marks
        ) {
          return false;
        }

        if (
          year !== 'all' &&
          String(question.pyq_year) !== year
        ) {
          return false;
        }

        const haystack = [
          question.question,
          question.subject,
          question.topic,
          question.directive,
          question.exam_authority,
          question.exam_name,
          question.state_name,
          question.paper_name,
          question.gs_paper,
          question.optional_subject,
          question.optional_paper,
          ...question.tags
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        return haystack.includes(
          search.trim().toLowerCase()
        );
      }),
    [
      narrowed,
      paper,
      section,
      kind,
      gs,
      optional,
      optionalPaper,
      marks,
      year,
      search
    ]
  );

  function reset() {
    setScope('all');
    setExam('all');
    setState('all');
    setPaper('all');
    setSection('all');
    setKind('all');
    setGs('all');
    setOptional('all');
    setOptionalPaper('all');
    setMarks('all');
    setYear('all');
    setSearch('');
    setExpanded(null);
  }

  function goTop() {
    document
      .querySelector('.main-area')
      ?.scrollTo({
        top: 0,
        behavior: 'smooth'
      });

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  }

  function answerPyq(
    question: MainsPyqArchiveQuestion
  ) {
    setSelected({
      id: question.id,
      question: question.question,

      section_type:
        normalizeSection(
          question.section_type
        ),

      gs_paper:
        nullableString(
          question.gs_paper
        ),

      optional_subject:
        nullableString(
          question.optional_subject
        ),

      optional_paper:
        nullableString(
          question.optional_paper
        ),

      subject:
        String(question.subject || ''),

      topic:
        nullableString(
          question.topic
        ),

      syllabus_link:
        nullableString(
          question.syllabus_link
        ),

      directive:
        nullableString(
          question.directive
        ),

      marks:
        nullableNumber(
          question.marks
        ),

      word_limit:
        nullableNumber(
          question.word_limit
        ),

      source:
        nullableString(
          question.source
        ),

      source_url:
        nullableString(
          question.source_url
        ),

      // No protected model-answer
      // content is passed from PYQ.

      answer_framework: null,
      key_points: null,
      introduction_hint: null,
      conclusion_hint: null,
      framework_image_paths: []
    });

    goTop();
  }

  if (selected) {
    return (
      <MainsAnswerWorkspace
        key={selected.id}
        question={selected}
        onBack={() => {
          setSelected(null);
          goTop();
        }}
      />
    );
  }

  return (
    <div className="page-wrap mains-practice-page">
      <TopBar
        title="Mains Practice"
        subtitle="UPSC CSE, Other UPSC and State PSC preparation"
      />

      <section
        className="panel"
        style={{
          marginBottom: 16,
          padding: 12
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(3,minmax(0,1fr))',
            gap: 8
          }}
        >
          {(
            [
              [
                'practice',
                'Answer Practice'
              ],
              [
                'pyq',
                'Previous Year Papers'
              ],
              [
                'evaluations',
                'My Evaluations'
              ]
            ] as Array<[Tab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={
                tab === id
                  ? 'filter active'
                  : 'filter'
              }
              onClick={() =>
                setTab(id)
              }
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {tab === 'evaluations' ? (
        <MyMainsEvaluations />

      ) : tab === 'pyq' ? (
        <MainsPyqArchive
          onStartAnswerWriting={
            answerPyq
          }
        />

      ) : (
        <>
          <section
            className="panel"
            style={{
              marginBottom: 20
            }}
          >
            <span className="eyebrow">
              MAINS QUESTION BANK
            </span>

            <h2>
              Find questions for your examination
            </h2>

            <p>
              Choose a question to write your
              answer or upload a handwritten PDF.
            </p>

            <label style={fieldStyle}>
              Search

              <input
                style={inputStyle}
                value={search}
                onChange={event =>
                  setSearch(
                    event.target.value
                  )
                }
                placeholder="Search exam, question, topic, subject..."
              />
            </label>

            <div className="form-two">

              <SelectField
                label="Examination Category"
                value={scope}
                onChange={value => {
                  setScope(value as Source);
                  setExam('all');
                  setState('all');
                  setPaper('all');
                }}
                options={[
                  {
                    value: 'all',
                    label: 'All Examinations'
                  },
                  {
                    value: 'cse',
                    label:
                      'UPSC Civil Services (CSE)'
                  },
                  {
                    value: 'other_upsc',
                    label:
                      'Other UPSC Examinations'
                  },
                  {
                    value: 'state_psc',
                    label:
                      'State PSC Examinations'
                  }
                ]}
              />

              <SelectField
                label="Examination Name"
                value={exam}
                onChange={value => {
                  setExam(value);
                  setPaper('all');
                }}
                options={allOption(
                  'All Examination Names',
                  examNames
                )}
              />

              {(
                scope === 'all' ||
                scope === 'state_psc'
              ) && (
                <SelectField
                  label="State / UT"
                  value={state}
                  onChange={value => {
                    setState(value);
                    setPaper('all');
                  }}
                  options={allOption(
                    'All States / UTs',
                    states
                  )}
                />
              )}

              <SelectField
                label="Paper Name"
                value={paper}
                onChange={setPaper}
                options={allOption(
                  'All Papers',
                  papers
                )}
              />

              <SelectField
                label="Section"
                value={section}
                onChange={setSection}
                options={[
                  {
                    value: 'all',
                    label: 'All Sections'
                  },
                  {
                    value: 'gs',
                    label: 'General Studies'
                  },
                  {
                    value: 'essay',
                    label: 'Essay'
                  },
                  {
                    value: 'optional',
                    label: 'Optional Subject'
                  },
                  {
                    value: 'language',
                    label:
                      'Language / Compulsory Paper'
                  },
                  {
                    value: 'other',
                    label: 'Other Paper'
                  }
                ]}
              />

              <SelectField
                label="Question Type"
                value={kind}
                onChange={setKind}
                options={[
                  {
                    value: 'all',
                    label: 'All Questions'
                  },
                  {
                    value: 'practice',
                    label: 'Practice'
                  },
                  {
                    value: 'pyq',
                    label:
                      'Previous Year Question'
                  }
                ]}
              />

              <SelectField
                label="GS Paper"
                value={gs}
                onChange={setGs}
                options={allOption(
                  'All GS Papers',
                  gsPapers
                )}
              />

              <SelectField
                label="Optional Subject"
                value={optional}
                onChange={setOptional}
                options={allOption(
                  'All Optional Subjects',
                  optionalSubjects
                )}
              />

              <SelectField
                label="Optional Paper"
                value={optionalPaper}
                onChange={setOptionalPaper}
                options={allOption(
                  'Both Papers',
                  optionalPapers
                )}
              />

              <SelectField
                label="Marks"
                value={marks}
                onChange={setMarks}
                options={allOption(
                  'All Marks',
                  marksChoices
                )}
              />

              <SelectField
                label="PYQ Year"
                value={year}
                onChange={setYear}
                options={allOption(
                  'All Years',
                  yearChoices
                )}
              />

              <button
                type="button"
                className="secondary-btn"
                onClick={reset}
              >
                Clear filters
              </button>
            </div>
          </section>

          {loading ? (
            <section className="panel">
              Loading Mains questions...
            </section>

          ) : error ? (
            <section className="panel">
              <h3>
                Unable to load questions
              </h3>

              <p>{error}</p>

              <button
                type="button"
                className="primary-btn"
                onClick={() =>
                  void load()
                }
              >
                Try again
              </button>
            </section>

          ) : (
            <section
              style={{
                display: 'grid',
                gap: 16
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent:
                    'space-between',
                  flexWrap: 'wrap',
                  gap: 12
                }}
              >
                <h2>
                  {results.length}{' '}

                  {results.length === 1
                    ? 'question'
                    : 'questions'}
                </h2>

                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() =>
                    void load()
                  }
                >
                  Refresh
                </button>
              </div>

              {results.length === 0 && (
                <div className="panel">
                  No published questions
                  match the filters.
                </div>
              )}

              {results.map(question => (
                <article
                  key={question.id}
                  className="panel"
                >
                  <span className="eyebrow">
                    {paperOf(question)}
                  </span>

                  <div
                    className="tag-row"
                    style={{
                      marginTop: 12
                    }}
                  >
                    <span className="tag">
                      {sourceOf(question) ===
                      'cse'
                        ? 'UPSC CSE'
                        : sourceOf(question) ===
                          'other_upsc'
                          ? 'Other UPSC'
                          : 'State PSC'}
                    </span>

                    {[
                      question.exam_name,
                      question.state_name,
                      question.paper_name,

                      question.question_type ===
                      'pyq'
                        ? `PYQ ${question.pyq_year || ''}`
                        : 'Practice',

                      question.marks != null
                        ? `${question.marks} marks`
                        : '',

                      question.word_limit != null
                        ? `${question.word_limit} words`
                        : '',

                      question.difficulty
                    ]
                      .filter(Boolean)
                      .map((value, index) => (
                        <span
                          key={index}
                          className="tag"
                        >
                          {value}
                        </span>
                      ))}
                  </div>

                  {question.original_section ===
                    'optional' &&
                    question.gs_relevance_papers
                      .length > 0 && (
                      <span className="tag">
                        Also relevant to:{' '}

                        {question.gs_relevance_papers
                          .join(', ')}
                      </span>
                    )}

                  <h3
                    style={{
                      whiteSpace: 'pre-wrap',
                      overflowWrap: 'anywhere',
                      lineHeight: 1.5
                    }}
                  >
                    <MathText
                      text={question.question}
                    />
                  </h3>

                  <p>
                    <strong>
                      Subject:
                    </strong>{' '}

                    {question.subject}

                    {question.topic
                      ? ` / ${question.topic}`
                      : ''}
                  </p>

                  {question.tags.length > 0 && (
                    <div className="tag-row">
                      {question.tags.map(tag => (
                        <span
                          key={tag}
                          className="tag"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 10,
                      marginTop: 16
                    }}
                  >
                    <button
                      type="button"
                      className="primary-btn"
                      onClick={() => {
                        setSelected(question);
                        goTop();
                      }}
                    >
                      Start Answer Writing
                    </button>

                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() =>
                        setExpanded(
                          expanded === question.id
                            ? null
                            : question.id
                        )
                      }
                    >
                      {expanded === question.id
                        ? 'Hide syllabus'
                        : 'View syllabus linkage'}
                    </button>
                  </div>

                  {expanded === question.id && (
                    <div
                      className="panel"
                      style={{
                        marginTop: 16
                      }}
                    >
                      <h4>
                        UPSC Syllabus Linkage
                      </h4>

                      {question.syllabus_link ? (
                        <p
                          style={{
                            whiteSpace: 'pre-wrap'
                          }}
                        >
                          <MathText
                            text={
                              question.syllabus_link
                            }
                          />
                        </p>
                      ) : (
                        <p>
                          No syllabus linkage
                          has been provided.
                        </p>
                      )}

                      <p
                        style={{
                          opacity: 0.75,
                          marginTop: 12
                        }}
                      >
                        Complete and submit your
                        answer to view the suggested
                        introduction, answer framework,
                        key points, conclusion
                        and diagrams.
                      </p>
                    </div>
                  )}
                </article>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  );
}
