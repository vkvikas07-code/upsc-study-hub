import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode, Dispatch, SetStateAction } from 'react';
import { supabase } from '../lib/supabase';
import { MathText } from './MathText';

const PAGE_SIZE = 20;
const SUBJECTS = [
'History', 'Art and Culture', 'Geography', 'Indian Society', 'Polity',
'Governance', 'Social Justice', 'International Relations', 'Economy',
'Agriculture', 'Environment', 'Science and Technology', 'Internal Security',
'Defence', 'Disaster Management', 'Ethics', 'Essay', 'Current Affairs', 'Other'
];
const PAPERS = ['GS-I', 'GS-II', 'GS-III', 'GS-IV', 'Essay'];
const ANALYSIS = [
['why_in_news', 'Why in news?'],
['quick_summary', 'Editorial in 60 seconds'],
['background', 'Historical background'],
['basic_concepts', 'Basic concepts'],
['detailed_analysis', 'Detailed editorial analysis'],
['key_arguments', 'Key arguments'],
['counterarguments', 'Counterarguments'],
['fact_vs_opinion', 'Facts versus opinions'],
['stakeholder_analysis', 'Stakeholder analysis'],
['multidimensional_analysis', 'Multidimensional analysis']
] as const;
const VALUE = [
['constitutional_aspects', 'Constitutional provisions'],
['legal_aspects', 'Acts, rules and judgments'],
['government_initiatives', 'Government initiatives'],
['facts_and_statistics', 'Facts and statistics'],
['reports_and_indices', 'Reports and indices'],
['committees', 'Committees and recommendations'],
['international_perspective', 'International perspective'],
['best_practices', 'Best practices'],
['case_studies', 'Case studies'],
['challenges', 'Challenges'],
['opportunities', 'Opportunities'],
['way_forward', 'Way forward'],
['conclusion', 'Conclusion']
] as const;
const REVISION = [
['important_terminology', 'Important terminology'],
['common_misconceptions', 'Common misconceptions'],
['topic_timeline', 'Topic evolution and timeline'],
['prelims_takeaways', 'Prelims takeaways'],
['essay_enrichment', 'Essay enrichment'],
['interview_questions', 'Interview questions'],
['revision_notes', 'Quick revision notes']
] as const;

type SectionKey = (typeof ANALYSIS | typeof VALUE | typeof REVISION)[number][0];
type Field = readonly [SectionKey, string];
type Period = 'latest' | 'daily' | 'monthly' | 'yearly';
type Tab = 'analysis' | 'value' | 'revision' | 'prelims' | 'mains' | 'sources';
type Summary = {
id: string;
title: string;
publication_date: string;
language: string | null;
subject: string | null;
topic: string | null;
gs_papers: string[] | null;
importance: string | null;
reading_minutes: number | null;
prelims_relevant: boolean;
mains_relevant: boolean;
essay_relevant: boolean;
interview_relevant: boolean;
quick_summary: string | null;
syllabus_link: string | null;
};
type Editorial = Summary & Partial<Record<SectionKey, string | null>>;
type Link = {
id: string; question_id: string; question_role: string; relevance_note: string | null;
};
type PrelimsQuestion = {
id: string; question: string; options: string[]; correct_index: number;
explanation: string | null; is_pyq: boolean;
};
type MainsQuestion = {
id: string; question: string; gs_paper: string | null;
marks: number | null; word_limit: number | null; directive: string | null;
};
type MainsSolution = {
question_id: string; answer_framework: string | null; key_points: string | null;
introduction_hint: string | null; conclusion_hint: string | null;
};
type Source = {
id: string; source_name: string; original_headline: string | null;
author: string | null; source_url: string | null; publication_date: string | null;
source_type: string | null; is_primary: boolean;
};
type Linked<Q> = { link: Link; question: Q };
type Load<T> =
| { status: 'loading' }
| { status: 'error'; message: string }
| { status: 'ready'; data: T };

const LIST_COLUMNS = 'id,title,publication_date,language,subject,topic,gs_papers,importance,reading_minutes,prelims_relevant,mains_relevant,essay_relevant,interview_relevant,quick_summary,syllabus_link';
const DETAIL_COLUMNS = [
LIST_COLUMNS,
...[...ANALYSIS, ...VALUE, ...REVISION].map(([key]) => key).filter(key => key !== 'quick_summary')
].join(',');

const stack: CSSProperties = { display: 'grid', gap: 14, minWidth: 0 };
const panel: CSSProperties = { padding: 16, minWidth: 0, overflowWrap: 'anywhere' };
const row: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' };
const field: CSSProperties = {
width: '100%', minWidth: 0, boxSizing: 'border-box', minHeight: 44,
padding: '10px 12px', borderRadius: 8, border: '1px solid var(--line)',
background: '#0e1525', color: '#f1f5f9', colorScheme: 'dark'
};
const readable: CSSProperties = { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', lineHeight: 1.75 };
const button: CSSProperties = { minHeight: 44, whiteSpace: 'normal' };

function client() {
if (!supabase) throw new Error('The database connection is not configured.');
return supabase;
}

function localDate(date = new Date()) {
return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function dateLabel(value: string | null) {
if (!value) return '';
const date = new Date(value.slice(0, 10) + 'T00:00:00');
return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('en-IN', {
day: 'numeric', month: 'short', year: 'numeric'
});
}

function dateRange(period: Period, day: string, month: string, year: string) {
if (period === 'latest') return null;
if (period === 'daily') {
if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
const next = new Date(day + 'T00:00:00Z');
next.setUTCDate(next.getUTCDate() + 1);
if (Number.isNaN(next.getTime())) return null;
return { from: day, to: next.toISOString().slice(0, 10) };
}
if (period === 'monthly') {
if (!/^\d{4}-\d{2}$/.test(month)) return null;
const next = new Date(month + '-01T00:00:00Z');
next.setUTCMonth(next.getUTCMonth() + 1);
if (Number.isNaN(next.getTime())) return null;
return { from: month + '-01', to: next.toISOString().slice(0, 10) };
}
if (!/^\d{4}$/.test(year)) return null;
return { from: year + '-01-01', to: String(Number(year) + 1) + '-01-01' };
}

function safeUrl(value: string | null) {
if (!value) return null;
try {
const url = new URL(value);
return ['https:', 'http:'].includes(url.protocol) ? url.href : null;
} catch {
return null;
}
}

function ErrorPanel({ message, retry }: { message: string; retry: () => void }) {
return <section className="panel" style={panel} role="alert">
<p style={{ marginTop: 0 }}>{message}</p>
<button type="button" className="secondary-btn" onClick={retry}>Try again</button>

  </section>;
}

function Loading({ children = 'Loading…' }: { children?: ReactNode }) {
return <div className="panel" style={panel} role="status" aria-live="polite">{children}</div>;
}

function Empty({ children }: { children: ReactNode }) {
return <div className="panel" style={panel}><p style={{ margin: 0 }}>{children}</p></div>;
}

function TextSection({ title, content }: { title: string; content?: string | null }) {
if (!content?.trim()) return null;
return <section className="panel" style={panel}>
<h3 style={{ margin: '0 0 12px' }}>{title}</h3>
<MathText text={content} style={readable} />

  </section>;
}

function Sections({ editorial, fields }: { editorial: Editorial; fields: readonly Field[] }) {
const visible = fields.filter(([key]) => editorial[key]?.trim());
if (!visible.length) return <Empty>No content has been published in this section yet.</Empty>;
return <div style={stack}>
{visible.map(([key, label]) => <TextSection key={key} title={label} content={editorial[key]} />)}

  </div>;
}

function Tags({ item }: { item: Summary }) {
const tags = [
item.subject, ...(item.gs_papers || []),
item.prelims_relevant ? 'Prelims' : null,
item.mains_relevant ? 'Mains' : null,
item.essay_relevant ? 'Essay' : null,
item.interview_relevant ? 'Interview' : null
].filter((value): value is string => Boolean(value));
return <div className="tag-row" style={{ margin: '12px 0' }}>
{[...new Set(tags)].map(tag => <span className="tag" key={tag}>{tag}</span>)}

  </div>;
}

async function loadLinks(table: 'editorial_prelims_links' | 'editorial_mains_links', editorialId: string) {
const links: Link[] = [];
for (let start = 0; ; start += 100) {
const { data, error } = await client().from(table)
.select('id,question_id,question_role,relevance_note')
.eq('editorial_id', editorialId).order('display_order').order('id')
.range(start, start + 99);
if (error) throw error;
const batch = (data || []) as Link[];
links.push(...batch);
if (batch.length < 100) break;
}
return links;
}

function linkedRows<Q extends { id: string }>(links: Link[], questions: Q[]): Linked<Q>[] {
const map = new Map(questions.map(question => [question.id, question]));
const seen = new Set<string>();
const result: Linked<Q>[] = [];
for (const link of links) {
const question = map.get(link.question_id);
if (question && !seen.has(question.id)) {
seen.add(question.id);
result.push({ link, question });
}
}
return result;
}

async function loadPrelims(id: string) {
const links = await loadLinks('editorial_prelims_links', id);
const ids = [...new Set(links.map(link => link.question_id))];
const questions: PrelimsQuestion[] = [];
for (let start = 0; start < ids.length; start += 100) {
const { data, error } = await client().from('questions')
.select('id,question,options,correct_index,explanation,is_pyq')
.eq('status', 'published').in('id', ids.slice(start, start + 100));
if (error) throw error;
questions.push(...((data || []) as PrelimsQuestion[]));
}
// Skip invalid items instead of exposing an unusable question.
return linkedRows(links, questions.filter(q =>
Array.isArray(q.options) && q.options.length === 4 &&
q.options.every(o => typeof o === 'string' && o.trim()) &&
Number.isInteger(q.correct_index) && q.correct_index >= 0 && q.correct_index < 4
));
}

async function loadMains(id: string) {
const links = await loadLinks('editorial_mains_links', id);
const ids = [...new Set(links.map(link => link.question_id))];
const questions: MainsQuestion[] = [];
for (let start = 0; start < ids.length; start += 100) {
const { data, error } = await client().from('mains_questions')
.select('id,question,gs_paper,marks,word_limit,directive')
.eq('status', 'published').in('id', ids.slice(start, start + 100));
if (error) throw error;
questions.push(...((data || []) as MainsQuestion[]));
}
return linkedRows(links, questions);
}

function useEditorialData<T>(id: string, fetcher: (id: string) => Promise<T>) {
const [state, setState] = useState<Load<T>>({ status: 'loading' });
const [attempt, setAttempt] = useState(0);
useEffect(() => {
let cancelled = false;
setState({ status: 'loading' });
fetcher(id).then(data => {
if (!cancelled) setState({ status: 'ready', data });
}).catch(error => {
if (!cancelled) {
console.warn('Editorial reader request failed', error);
setState({ status: 'error', message: 'Unable to load this section. Please check your connection and try again.' });
}
});
return () => { cancelled = true; };
}, [id, fetcher, attempt]);
return { state, retry: () => setAttempt(current => current + 1) };
}

function PrelimsPractice({ editorialId, answers, setAnswers }: {
editorialId: string; answers: Record<string, number>;
setAnswers: Dispatch<SetStateAction<Record<string, number>>>;
}) {
const { state, retry } = useEditorialData(editorialId, loadPrelims);
if (state.status === 'loading') return <Loading>Loading linked Prelims questions…</Loading>;
if (state.status === 'error') return <ErrorPanel message={state.message} retry={retry} />;
const items = state.data;
if (!items.length) return <Empty>No published Prelims questions are linked to this editorial yet.</Empty>;
const answered = items.filter(({ question: q }) => answers[q.id] !== undefined);
const correct = answered.filter(({ question: q }) => answers[q.id] === q.correct_index).length;
return <div style={stack}>
<section className="panel" style={panel}>
<div style={{ ...row, justifyContent: 'space-between' }}>
<strong>{answered.length} / {items.length} answered · {correct} correct</strong>
<button type="button" className="secondary-btn" style={button} onClick={() => setAnswers({})}>Reset practice</button>
</div>
<progress max={items.length} value={answered.length} style={{ width: '100%', marginTop: 12 }} aria-label="Questions answered" />
</section>
{items.map(({ question: q, link }, index) => {
const answer = answers[q.id];
const done = answer !== undefined;
return <section className="panel" key={q.id} style={panel}>
<div className="tag-row"><span className="tag">Question {index + 1}</span><span className="tag">{q.is_pyq ? 'PYQ' : 'Practice'}</span></div>
<MathText text={q.question} style={{ ...readable, fontWeight: 650 }} />
<div style={{ ...stack, gap: 8, marginTop: 14 }}>
{q.options.map((option, i) => <button key={i} type="button"
className="secondary-btn" disabled={done} aria-pressed={answer === i}
aria-label={String.fromCharCode(65 + i) + '. ' + option}
style={{ ...button, textAlign: 'left', color: 'var(--text)', borderColor: done && i === q.correct_index ? '#5eead4' : done && answer === i ? '#fb7185' : 'var(--line)', background: done && i === q.correct_index ? 'rgba(20,184,166,.14)' : done && answer === i ? 'rgba(251,113,133,.1)' : 'transparent', opacity: 1 }}
onClick={() => setAnswers(previous => previous[q.id] !== undefined ? previous : { ...previous, [q.id]: i })}>
<span style={{ marginRight: 5 }}>{String.fromCharCode(65 + i)}.</span><MathText text={option} style={readable} />
</button>)}
</div>
{done && <div role="status" style={{ marginTop: 15 }}>
<strong style={{ color: answer === q.correct_index ? '#5eead4' : '#fda4af' }}>
{answer === q.correct_index ? 'Correct!' : 'Incorrect.'} Correct answer: {String.fromCharCode(65 + q.correct_index)}
</strong>
{q.explanation && <div style={{ marginTop: 10 }}><MathText text={q.explanation} style={readable} /></div>}
</div>}
{link.relevance_note && <p style={{ marginBottom: 0 }}>Relevance: {link.relevance_note}</p>}
</section>;
})}

  </div>;
}

function MainsFramework({ questionId }: { questionId: string }) {
const { state, retry } = useEditorialData(questionId, loadFramework);
if (state.status === 'loading') return <Loading>Loading answer framework…</Loading>;
if (state.status === 'error') return <ErrorPanel message={state.message} retry={retry} />;
const s = state.data;
if (!s) return <Empty>No answer framework has been published for this question yet.</Empty>;
const fields = [
['Introduction', s.introduction_hint], ['Answer framework', s.answer_framework],
['Key points', s.key_points], ['Conclusion', s.conclusion_hint]
];
if (!fields.some(([, value]) => value?.trim())) return <Empty>No answer framework is available yet.</Empty>;
return <div style={{ ...stack, marginTop: 12 }}>{fields.map(([title, value]) =>
value?.trim() && <div key={title}><strong>{title}</strong><div style={{ marginTop: 6 }}><MathText text={value} style={readable} /></div></div>
)}</div>;
}

async function loadFramework(questionId: string) {
// Fetch only for a question that is still published.
const check = await client().from('mains_questions').select('id').eq('id', questionId)
.eq('status', 'published').maybeSingle();
if (check.error) throw check.error;
if (!check.data) return null;
const { data, error } = await client().from('mains_question_solutions')
.select('question_id,answer_framework,key_points,introduction_hint,conclusion_hint')
.eq('question_id', questionId).maybeSingle();
if (error) throw error;
return data as MainsSolution | null;
}

function MainsPractice({ editorialId }: { editorialId: string }) {
const { state, retry } = useEditorialData(editorialId, loadMains);
const [opened, setOpened] = useState<Record<string, boolean>>({});
if (state.status === 'loading') return <Loading>Loading linked Mains questions…</Loading>;
if (state.status === 'error') return <ErrorPanel message={state.message} retry={retry} />;
if (!state.data.length) return <Empty>No published Mains questions are linked to this editorial yet.</Empty>;
return <div style={stack}>{state.data.map(({ question: q, link }, index) =>
<section className="panel" style={panel} key={q.id}>
<div className="tag-row">
<span className="tag">Question {index + 1}</span>
{q.gs_paper && <span className="tag">{q.gs_paper}</span>}
{q.marks != null && <span className="tag">{q.marks} marks</span>}
{q.word_limit != null && <span className="tag">{q.word_limit} words</span>}
{q.directive && <span className="tag">{q.directive}</span>}
</div>
<MathText text={q.question} style={{ ...readable, fontWeight: 650 }} />
{link.relevance_note && <p>Relevance: {link.relevance_note}</p>}
<button type="button" className="secondary-btn" style={{ ...button, marginTop: 12 }}
aria-expanded={Boolean(opened[q.id])} onClick={() => setOpened(previous => ({ ...previous, [q.id]: !previous[q.id] }))}>
{opened[q.id] ? 'Hide answer framework' : 'Show answer framework'}
</button>
{opened[q.id] && <MainsFramework questionId={q.id} />}
</section>
)}</div>;
}

async function loadSources(id: string) {
const { data, error } = await client().from('editorial_sources')
.select('id,source_name,original_headline,author,source_url,publication_date,source_type,is_primary')
.eq('editorial_id', id).eq('verified', true).order('is_primary', { ascending: false }).order('id');
if (error) throw error;
return (data || []) as Source[];
}

function Sources({ editorialId }: { editorialId: string }) {
const { state, retry } = useEditorialData(editorialId, loadSources);
if (state.status === 'loading') return <Loading>Loading source references…</Loading>;
if (state.status === 'error') return <ErrorPanel message={state.message} retry={retry} />;
if (!state.data.length) return <Empty>No verified source references are available yet.</Empty>;
return <div style={stack}>{state.data.map(source => {
const href = safeUrl(source.source_url);
return <section className="panel" style={panel} key={source.id}>
<div className="tag-row">{source.is_primary && <span className="tag">Primary source</span>}<span className="tag">Verified</span></div>
<h3>{source.source_name}</h3>
{source.original_headline && <div style={readable}>{source.original_headline}</div>}
<p>{[source.author, dateLabel(source.publication_date)].filter(Boolean).join(' · ')}</p>
{href && <a className="secondary-btn" style={{ display: 'inline-block', textDecoration: 'none' }}
href={href} target="_blank" rel="noopener noreferrer">Open original source ↗</a>}
</section>;
})}</div>;
}

async function loadEditorial(id: string) {
const { data, error } = await client().from('editorials').select(DETAIL_COLUMNS)
.eq('id', id).eq('status', 'published').maybeSingle();
if (error) throw error;
return data as unknown as Editorial | null;
}

const TABS: [Tab, string][] = [
['analysis', 'Analysis'], ['value', 'Value addition'], ['revision', 'Revision'],
['prelims', 'Prelims MCQs'], ['mains', 'Mains questions'], ['sources', 'Sources']
];

function EditorialDetail({ id, onBack }: { id: string; onBack: () => void }) {
const { state, retry } = useEditorialData(id, loadEditorial);
const [tab, setTab] = useState<Tab>('analysis');
const [answers, setAnswers] = useState<Record<string, number>>({});
const back = <button type="button" className="secondary-btn" style={{ ...button, justifySelf: 'start' }} onClick={onBack}>← Editorial Library</button>;
if (state.status === 'loading') return <div style={stack}>{back}<Loading>Loading editorial…</Loading></div>;
if (state.status === 'error') return <div style={stack}>{back}<ErrorPanel message={state.message} retry={retry} /></div>;
if (!state.data) return <div style={stack}>{back}<Empty>This editorial is no longer available.</Empty></div>;
const item = state.data;
return <div style={stack}>
{back}
<header className="panel" style={panel}>
<span className="eyebrow">{dateLabel(item.publication_date)}{item.reading_minutes ? ' · ' + item.reading_minutes + ' min read' : ''}</span>
<h2 style={{ margin: '8px 0', lineHeight: 1.3 }}>{item.title}</h2>
<Tags item={item} />
{item.syllabus_link && <div style={readable}><strong>Syllabus: </strong>{item.syllabus_link}</div>}
</header>
<nav className="panel" style={{ ...panel, ...row }} aria-label="Editorial sections">
{TABS.map(([value, label]) => <button key={value} type="button"
className={tab === value ? 'filter active' : 'filter'} style={button}
aria-pressed={tab === value} onClick={() => setTab(value)}>{label}</button>)}
</nav>
{tab === 'analysis' && <Sections editorial={item} fields={ANALYSIS} />}
{tab === 'value' && <Sections editorial={item} fields={VALUE} />}
{tab === 'revision' && <Sections editorial={item} fields={REVISION} />}
{tab === 'prelims' && <PrelimsPractice editorialId={id} answers={answers} setAnswers={setAnswers} />}
{tab === 'mains' && <MainsPractice editorialId={id} />}
{tab === 'sources' && <Sources editorialId={id} />}

  </div>;
}

export function EditorialStudyHub() {
const [period, setPeriod] = useState<Period>('latest');
const [day, setDay] = useState(() => localDate());
const [month, setMonth] = useState(() => localDate().slice(0, 7));
const [year, setYear] = useState(() => localDate().slice(0, 4));
const [subject, setSubject] = useState('');
const [paper, setPaper] = useState('');
const [search, setSearch] = useState('');
const [activeSearch, setActiveSearch] = useState('');
const [page, setPage] = useState(0);
const [attempt, setAttempt] = useState(0);
const [state, setState] = useState<Load<{ items: Summary[]; count: number }>>({ status: 'loading' });
const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<{
  total: number;
  completed: number;
  bookmarked: number;
} | null>(null);

const [lastRead, setLastRead] = useState<{
  id: string;
  title: string;
} | null>(() => {
  try {
    const saved = localStorage.getItem(
      'upsc-editorial-last-read'
    );

    if (!saved) return null;

    const parsed = JSON.parse(saved);

    return parsed &&
      typeof parsed.id === 'string' &&
      typeof parsed.title === 'string'
      ? parsed
      : null;
  } catch {
    return null;
  }
});

function openEditorial(id: string, title: string) {
  const recent = { id, title };

  setLastRead(recent);

  try {
    localStorage.setItem(
      'upsc-editorial-last-read',
      JSON.stringify(recent)
    );
  } catch {
    // Storage unavailable.
  }

  setSelectedId(id);
}

const [bookmarks, setBookmarks] = useState<string[]>(() => {
  try {
    const saved = localStorage.getItem(
      'upsc-editorial-bookmarks'
    );

    const parsed = saved ? JSON.parse(saved) : [];

    return Array.isArray(parsed)
      ? parsed.filter(
          (id: unknown) => typeof id === 'string'
        )
      : [];
  } catch {
    return [];
  }
});

const [savedOnly, setSavedOnly] = useState(false);

const [completedIds, setCompletedIds] = useState<string[]>(() => {
  try {
    const saved = localStorage.getItem(
      'upsc-editorial-completed'
    );

    const parsed = saved ? JSON.parse(saved) : [];

    return Array.isArray(parsed)
      ? parsed.filter(
          (id: unknown) => typeof id === 'string'
        )
      : [];
  } catch {
    return [];
  }
});

const [readingFilter, setReadingFilter] =
  useState<'all' | 'read' | 'unread'>('all');

useEffect(() => {
  try {
    localStorage.setItem(
      'upsc-editorial-completed',
      JSON.stringify(completedIds)
    );
  } catch {
    // Storage unavailable.
  }
}, [completedIds]);

function toggleCompleted(id: string) {
  setCompletedIds(previous =>
    previous.includes(id)
      ? previous.filter(value => value !== id)
      : [...previous, id]
  );

  setPage(0);
}

useEffect(() => {
  try {
    localStorage.setItem(
      'upsc-editorial-bookmarks',
      JSON.stringify(bookmarks)
    );
  } catch {
    // Storage unavailable.
  }
}, [bookmarks]);

function toggleBookmark(id: string) {
  setBookmarks(previous =>
    previous.includes(id)
      ? previous.filter(value => value !== id)
      : [...previous, id]
  );
}

useEffect(() => {
let cancelled = false;
setState({ status: 'loading' });
async function load() {
try {
const range = dateRange(period, day, month, year);
if (period !== 'latest' && !range) {
if (!cancelled) setState({ status: 'ready', data: { items: [], count: 0 } });
return;
}
let query = client().from('editorials').select(LIST_COLUMNS, { count: 'exact' })
.eq('status', 'published');
  if (savedOnly) {
  if (bookmarks.length === 0) {
    if (!cancelled) {
      setState({
        status: 'ready',
        data: {
          items: [],
          count: 0
        }
      });
    }
    return;
  }

  query = query.in('id', bookmarks);
}
  if (readingFilter === 'read') {
  if (completedIds.length === 0) {
    if (!cancelled) {
      setState({
        status: 'ready',
        data: {
          items: [],
          count: 0
        }
      });
    }
    return;
  }

  query = query.in('id', completedIds);
}

if (
  readingFilter === 'unread' &&
  completedIds.length > 0
) {
  query = query.not(
    'id',
    'in',
    '(' + completedIds.join(',') + ')'
  );
}
if (subject) query = query.eq('subject', subject);
if (paper) query = query.contains('gs_papers', [paper]);
if (activeSearch) query = query.ilike('title', '%' + activeSearch + '%');
if (range) query = query.gte('publication_date', range.from).lt('publication_date', range.to);
if (period === 'monthly') query = query.eq('monthly_selected', true);
if (period === 'yearly') query = query.eq('yearly_selected', true);
const { data, count, error } = await query.order('publication_date', { ascending: false })
.order('id').range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
if (error) throw error;
if (!cancelled) setState({ status: 'ready', data: { items: (data || []) as unknown as Summary[], count: count ?? 0 } });
} catch (error) {
if (!cancelled) {
console.warn('Editorial reader request failed', error);
setState({ status: 'error', message: 'Unable to load editorials. Please check your connection and try again.' });
}
}
}
void load();
return () => { cancelled = true; };
}, [
  period,
  day,
  month,
  year,
  subject,
  paper,
  activeSearch,
  page,
  attempt,
   savedOnly,
  bookmarks,
  readingFilter,
  completedIds
]);

  useEffect(() => {
  let cancelled = false;

  async function loadDashboard() {
    try {
      const totalRequest = client()
        .from('editorials')
        .select('id', {
          count: 'exact',
          head: true
        })
        .eq('status', 'published');

      const completedRequest = completedIds.length
        ? client()
            .from('editorials')
            .select('id', {
              count: 'exact',
              head: true
            })
            .eq('status', 'published')
            .in('id', completedIds)
        : Promise.resolve({
            count: 0,
            error: null
          });

      const bookmarkedRequest = bookmarks.length
        ? client()
            .from('editorials')
            .select('id', {
              count: 'exact',
              head: true
            })
            .eq('status', 'published')
            .in('id', bookmarks)
        : Promise.resolve({
            count: 0,
            error: null
          });

      const [total, completed, bookmarked] =
        await Promise.all([
          totalRequest,
          completedRequest,
          bookmarkedRequest
        ]);

      if (
        total.error ||
        completed.error ||
        bookmarked.error
      ) {
        throw new Error(
          'Unable to load dashboard statistics'
        );
      }

      if (!cancelled) {
        setDashboard({
          total: total.count ?? 0,
          completed: completed.count ?? 0,
          bookmarked: bookmarked.count ?? 0
        });
      }
    } catch {
      if (!cancelled) {
        setDashboard(null);
      }
    }
  }

  void loadDashboard();

  return () => {
    cancelled = true;
  };
}, [completedIds, bookmarks, attempt]);

const pendingCount = dashboard
  ? Math.max(
      0,
      dashboard.total - dashboard.completed
    )
  : 0;

const completionPercentage =
  dashboard && dashboard.total > 0
    ? Math.min(
        100,
        Math.round(
          dashboard.completed /
          dashboard.total * 100
        )
      )
    : 0;
if (selectedId) return <EditorialDetail key={selectedId} id={selectedId} onBack={() => setSelectedId(null)} />;

const periods: [Period, string][] = [['latest', 'All published'], ['daily', 'Daily'], ['monthly', 'Monthly revision'], ['yearly', 'Yearly revision']];
const result = state.status === 'ready' ? state.data : null;
const pageCount = result ? Math.max(1, Math.ceil(result.count / PAGE_SIZE)) : 1;

return <div style={stack}>
<section className="panel" style={panel}>
<h2 style={{ margin: '0 0 6px' }}>Editorial Library</h2>
<p style={{ margin: '0 0 14px' }}>Study published UPSC analysis, revision notes, linked exam questions and original references.</p>
  <div style={{
  ...row,
  marginBottom: 16
}}>
  <button
    type="button"
    className={
      savedOnly
        ? 'filter active'
        : 'secondary-btn'
    }
    style={button}
    aria-pressed={savedOnly}
    onClick={() => {
      setSavedOnly(value => !value);
      setPage(0);
      setPeriod('latest');
      setSubject('');
      setPaper('');
      setSearch('');
      setActiveSearch('');
    }}
  >
    {savedOnly
      ? 'Show All Editorials'
      : 'My Bookmarks (' + bookmarks.length + ')'}
  </button>
</div>
  <section
  style={{
    ...panel,
    marginBottom: 16
  }}
>
  <h3 style={{
  marginTop: 0,
  marginBottom: 16
}}>
  My Editorial Performance
</h3>

<div style={{
  display: 'grid',
  gridTemplateColumns:
    'repeat(auto-fit, minmax(130px, 1fr))',
  gap: 12,
  marginBottom: 20
}}>
  {[
    {
      label: 'Total Editorials',
      value: dashboard?.total,
      color: '#5eead4'
    },
    {
      label: 'Completed',
      value: dashboard?.completed,
      color: '#4ade80'
    },
    {
      label: 'Pending',
      value: dashboard
        ? pendingCount
        : undefined,
      color: '#fbbf24'
    },
    {
      label: 'Bookmarked',
      value: dashboard?.bookmarked,
      color: '#a78bfa'
    }
  ].map(stat => (
    <div
      key={stat.label}
      style={{
        padding: 16,
        borderRadius: 14,
        border:
          '1px solid rgba(148,163,184,0.18)',
        background: 'rgba(148,163,184,0.04)'
      }}
    >
      <div style={{
        fontSize: 13,
        opacity: 0.8
      }}>
        {stat.label}
      </div>

      <div style={{
        fontSize: 30,
        fontWeight: 700,
        color: stat.color,
        marginTop: 8
      }}>
        {stat.value ?? '—'}
      </div>
    </div>
  ))}
</div>

<div style={{
  marginBottom: 20
}}>
  <div style={{
    display: 'flex',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10
  }}>
    <strong>Reading Completion</strong>

    <strong style={{
      color: '#5eead4'
    }}>
      {dashboard
        ? completionPercentage + '%'
        : '—'}
    </strong>
  </div>

  <div
    role="progressbar"
    aria-label="Reading completion"
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={
      dashboard
        ? completionPercentage
        : undefined
    }
    style={{
      height: 10,
      background: 'rgba(148,163,184,0.15)',
      borderRadius: 20,
      overflow: 'hidden'
    }}
  >
    <div style={{
      height: '100%',
      width: completionPercentage + '%',
      background:
        'linear-gradient(90deg,#14b8a6,#4ade80)',
      borderRadius: 20,
      transition: 'width 0.3s ease'
    }} />
  </div>

  <p style={{
    fontSize: 13,
    opacity: 0.8,
    marginTop: 10
  }}>
    {dashboard
      ? dashboard.completed +
        ' of ' +
        dashboard.total +
        ' published editorials completed'
      : 'Dashboard statistics unavailable.'}
  </p>
</div>

{lastRead && (
  <div style={{
    padding: 16,
    marginBottom: 20,
    borderRadius: 14,
    border:
      '1px solid rgba(20,184,166,0.3)',
    background: 'rgba(20,184,166,0.05)'
  }}>
    <div style={{
      color: '#5eead4',
      fontWeight: 700,
      marginBottom: 8
    }}>
      Continue Reading
    </div>

    <div style={{
      fontWeight: 600,
      marginBottom: 12
    }}>
      {lastRead.title}
    </div>

    <button
      type="button"
      className="primary-btn"
      style={button}
      onClick={() =>
        openEditorial(
          lastRead.id,
          lastRead.title
        )
      }
    >
      Resume Editorial
    </button>
  </div>
)}
  </p>

  <div style={row}>
    <button
      type="button"
      className={
        readingFilter === 'all'
          ? 'filter active'
          : 'filter'
      }
      style={button}
      onClick={() => {
        setReadingFilter('all');
        setPage(0);
      }}
    >
      All
    </button>

    <button
      type="button"
      className={
        readingFilter === 'read'
          ? 'filter active'
          : 'filter'
      }
      style={button}
      onClick={() => {
        setReadingFilter('read');
        setPage(0);
      }}
    >
      Completed
    </button>

    <button
      type="button"
      className={
        readingFilter === 'unread'
          ? 'filter active'
          : 'filter'
      }
      style={button}
      onClick={() => {
        setReadingFilter('unread');
        setPage(0);
      }}
    >
      Unread
    </button>
  </div>
</section>
<nav style={row} aria-label="Editorial period">
{periods.map(([value, label]) => <button key={value} type="button"
className={period === value ? 'filter active' : 'filter'} style={button}
aria-pressed={period === value} onClick={() => { setPeriod(value); setPage(0); }}>{label}</button>)}
</nav>
{period !== 'latest' && <label style={{ display: 'grid', gap: 6, marginTop: 14 }}>
{period === 'daily' ? 'Publication date' : period === 'monthly' ? 'Revision month' : 'Revision year'}
{period === 'daily' ? <input type="date" value={day} style={field} onChange={e => { setDay(e.target.value); setPage(0); }} /> :
period === 'monthly' ? <input type="month" value={month} style={field} onChange={e => { setMonth(e.target.value); setPage(0); }} /> :
<input type="number" min="1900" max="2100" value={year} style={field} onChange={e => { setYear(e.target.value); setPage(0); }} />}
</label>}
<form style={{ ...row, marginTop: 14 }} onSubmit={event => {
event.preventDefault(); setPage(0); setActiveSearch(search.trim());
}}>
<input type="search" aria-label="Search editorial titles" placeholder="Search editorial titles…" style={{ ...field, flex: '1 1 200px' }}
value={search} onChange={event => setSearch(event.target.value)} />
<button type="submit" className="secondary-btn" style={button}>Search</button>
</form>
<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))', gap: 10, marginTop: 12 }}>
<label style={{ display: 'grid', gap: 6 }}>Subject
<select style={field} value={subject} onChange={e => { setSubject(e.target.value); setPage(0); }}>
<option value="">All subjects</option>{SUBJECTS.map(value => <option key={value}>{value}</option>)}
</select>
</label>
<label style={{ display: 'grid', gap: 6 }}>Paper
<select style={field} value={paper} onChange={e => { setPaper(e.target.value); setPage(0); }}>
<option value="">All GS papers</option>{PAPERS.map(value => <option key={value}>{value}</option>)}
</select>
</label>
</div>
</section>
{state.status === 'loading' && <Loading>Loading published editorials…</Loading>}
{state.status === 'error' && <ErrorPanel message={state.message} retry={() => setAttempt(value => value + 1)} />}
{result && <>
<div style={{ ...row, justifyContent: 'space-between' }}>
<span aria-live="polite">{result.count} {result.count === 1 ? 'editorial' : 'editorials'}</span>
<button type="button" className="text-btn" onClick={() => setAttempt(value => value + 1)}>Refresh</button>
</div>
{!result.items.length && <Empty>No published editorials match this selection. Try All published or change the filters.</Empty>}
{result.items.map(item => <article className="article-card" key={item.id} style={panel}>
<div className="article-meta" style={{ flexWrap: 'wrap' }}>
<span>{dateLabel(item.publication_date)}</span>
{item.reading_minutes ? <span>{item.reading_minutes} min read</span> : null}
</div>
<h2>{item.title}</h2>
<Tags item={item} />
{item.quick_summary && <div style={{ ...readable, display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 3, overflow: 'hidden' }}>
{item.quick_summary}
</div>}
<div style={{
  ...row,
  marginTop: 12
}}>
  <button
    type="button"
    className="primary-btn"
    style={button}
   onClick={() =>
  openEditorial(item.id, item.title)
}
  >
    Read editorial
  </button>

  <button
    type="button"
    className={
      bookmarks.includes(item.id)
        ? 'filter active'
        : 'secondary-btn'
    }
    style={button}
    aria-pressed={bookmarks.includes(item.id)}
    onClick={() => toggleBookmark(item.id)}
  >
       {bookmarks.includes(item.id)
      ? '★ Saved — Remove'
      : '☆ Save for Later'}
  </button>

  <button
    type="button"
    className={
      completedIds.includes(item.id)
        ? 'filter active'
        : 'secondary-btn'
    }
    style={button}
    aria-pressed={completedIds.includes(item.id)}
    onClick={() => toggleCompleted(item.id)}
  >
    {completedIds.includes(item.id)
      ? '✓ Completed — Undo'
      : 'Mark as Read'}
  </button>
</div>
</article>)}
{pageCount > 1 && <nav aria-label="Editorial pages" style={{ ...row, justifyContent: 'center' }}>
<button type="button" className="secondary-btn" disabled={page === 0} onClick={() => setPage(value => Math.max(0, value - 1))}>Previous</button>
<span>Page {page + 1} of {pageCount}</span>
<button type="button" className="secondary-btn" disabled={page + 1 >= pageCount} onClick={() => setPage(value => value + 1)}>Next</button>
</nav>}
</>}

  </div>;
}
