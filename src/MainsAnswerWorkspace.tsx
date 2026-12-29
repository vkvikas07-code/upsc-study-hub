
import { useEffect, useMemo, useState } from 'react';
import { TopBar } from './components/TopBar';
import { MathText } from './components/MathText';
import { MainsFrameworkImages } from './components/MainsFrameworkImages';
import { supabase } from './lib/supabase';
import {
  getMainsSolution,
  type MainsSolution
} from './lib/mainsSolutions';

export type MainsWorkspaceQuestion = {
  id: string;
  question: string;
  section_type: 'gs' | 'essay' | 'optional' | 'language' | 'other';
  gs_paper: string | null;
  optional_subject: string | null;
  optional_paper: string | null;
  subject: string;
  topic: string | null;
  syllabus_link: string | null;
  directive: string | null;
  marks: number | null;
  word_limit: number | null;
  answer_framework: string | null;
  key_points: string | null;
  introduction_hint: string | null;
  conclusion_hint: string | null;
  framework_image_paths: string[];
  source: string | null;
  source_url: string | null;
};

type SubmissionMode = 'text' | 'pdf' | 'both';

const MAX_PDF_SIZE = 10 * 1024 * 1024;

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : String(error || 'Something went wrong.');
}

function formatTime(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds]
    .map(value => String(value).padStart(2, '0'))
    .join(':');
}

export function MainsAnswerWorkspace({
  question,
  onBack,
}: {
  question: MainsWorkspaceQuestion;
  onBack: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(true);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfPath, setPdfPath] = useState<string | null>(null);
  const [pdfFileName, setPdfFileName] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState('');
  const [showGuidance, setShowGuidance] = useState(false);
  const [protectedSolution, setProtectedSolution] =
    useState<MainsSolution | null>(null);
  const [solutionLoading, setSolutionLoading] = useState(false);
  const [solutionError, setSolutionError] = useState('');

  // Fetch model answers from the protected table.
  // This function is invoked only after a successful submission.
  async function loadProtectedSolution() {
    setSolutionLoading(true);
    setSolutionError('');

    try {
      const result = await getMainsSolution(question.id);

      if (!result) {
        setProtectedSolution(null);
        setSolutionError(
          'Model answer unavailable. Please retry after submission.'
        );
        return;
      }

      setProtectedSolution(result);
    } catch (error) {
      setProtectedSolution(null);
      setSolutionError(errorMessage(error));
    } finally {
      setSolutionLoading(false);
    }
  }

  const wordCount = useMemo(() => {
    const clean = answerText.trim();
    return clean ? clean.split(/\s+/).length : 0;
  }, [answerText]);

  const wordLimit = question.word_limit || 0;
  const overWordLimit = wordLimit > 0 && wordCount > wordLimit;

  function getSubmissionMode(hasPdf: boolean): SubmissionMode {
    if (answerText.trim() && hasPdf) return 'both';
    return hasPdf ? 'pdf' : 'text';
  }

  useEffect(() => {
    let active = true;

    async function initialise() {
      setLoading(true);

      if (!supabase) {
        if (active) {
          setMessage('Supabase is not configured.');
          setLoading(false);
        }
        return;
      }

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!user) {
          if (active) {
            setMessage('Please sign in before starting a Mains answer.');
          }
          return;
        }

        if (!active) return;

        setUserId(user.id);

        const { data, error } = await supabase
          .from('mains_attempts')
          .select(
            'id,answer_text,word_count,elapsed_seconds,status,pdf_path,pdf_file_name,evaluation_requested'
          )
          .eq('user_id', user.id)
          .eq('question_id', question.id)
          .eq('status', 'draft')
          .maybeSingle();

        if (error) throw error;
        if (!active) return;

        if (data) {
          setAttemptId(data.id);
          setAnswerText(data.answer_text || '');
          setElapsedSeconds(data.elapsed_seconds || 0);
          setPdfPath(data.pdf_path || null);
          setPdfFileName(data.pdf_file_name || null);
          setMessage('Your saved draft has been restored.');
        }
      } catch (error) {
        if (active) setMessage(errorMessage(error));
      } finally {
        if (active) setLoading(false);
      }
    }

    void initialise();

    return () => {
      active = false;
    };
  }, [question.id]);

  useEffect(() => {
    if (loading || submitted || !userId || !timerRunning) {
      return;
    }

    const timer = window.setInterval(
      () => setElapsedSeconds(value => value + 1),
      1000
    );

    return () => window.clearInterval(timer);
  }, [loading, submitted, userId, timerRunning]);

  async function ensureDraft(): Promise<string> {
    if (!supabase || !userId) {
      throw new Error('Please sign in first.');
    }

    if (attemptId) return attemptId;

    const { data, error } = await supabase
      .from('mains_attempts')
      .insert({
        user_id: userId,
        question_id: question.id,
        answer_text: answerText,
        word_count: wordCount,
        elapsed_seconds: elapsedSeconds,
        status: 'draft',
        submission_mode: getSubmissionMode(
          Boolean(pdfFile || pdfPath)
        ),
        updated_at: new Date().toISOString(),
      })
      .select('id')
      .single();

    if (error || !data) {
      throw new Error(
        error?.message || 'Unable to create answer draft.'
      );
    }

    setAttemptId(data.id);
    return data.id;
  }

  async function uploadSelectedPdf(
    currentAttemptId: string
  ) {
    if (!supabase || !userId) {
      throw new Error('Please sign in first.');
    }

    if (!pdfFile) {
      return {
        path: pdfPath,
        fileName: pdfFileName
      };
    }

    if (pdfFile.type !== 'application/pdf') {
      throw new Error('Only PDF files are allowed.');
    }

    if (pdfFile.size > MAX_PDF_SIZE) {
      throw new Error('PDF must be smaller than 10 MB.');
    }

    setUploading(true);

    try {
      const filePath =
        `${userId}/${currentAttemptId}/answer.pdf`;

      const { error } = await supabase.storage
        .from('mains-answer-pdfs')
        .upload(filePath, pdfFile, {
          upsert: true,
          contentType: 'application/pdf',
        });

      if (error) throw error;

      setPdfPath(filePath);
      setPdfFileName(pdfFile.name);
      setPdfFile(null);

      return {
        path: filePath,
        fileName: pdfFile.name
      };
    } finally {
      setUploading(false);
    }
  }

  async function saveDraft() {
    if (!supabase || !userId) {
      setMessage('Please sign in before saving.');
      return;
    }

    try {
      setSaving(true);
      setMessage('Saving draft...');

      const currentAttemptId = await ensureDraft();
      const pdf = await uploadSelectedPdf(currentAttemptId);

      const { error } = await supabase
        .from('mains_attempts')
        .update({
          answer_text: answerText,
          word_count: wordCount,
          elapsed_seconds: elapsedSeconds,
          submission_mode: getSubmissionMode(
            Boolean(pdf.path)
          ),
          pdf_path: pdf.path,
          pdf_file_name: pdf.fileName,
          updated_at: new Date().toISOString(),
        })
        .eq('id', currentAttemptId);

      if (error) throw error;

      setMessage('Draft saved successfully.');
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setSaving(false);
      setUploading(false);
    }
  }

  async function submitAnswer() {
    if (!supabase || !userId) {
      setMessage('Please sign in before submitting.');
      return;
    }

    if (!answerText.trim() && !pdfFile && !pdfPath) {
      setMessage(
        'Write an answer or upload a PDF before submitting.'
      );
      return;
    }

    if (
      !window.confirm(
        'Submit this answer for evaluation? You cannot edit this attempt afterwards.'
      )
    ) {
      return;
    }

    try {
      setSaving(true);
      setTimerRunning(false);
      setMessage('Submitting answer...');

      const currentAttemptId = await ensureDraft();
      const pdf = await uploadSelectedPdf(currentAttemptId);
      const submittedAt = new Date().toISOString();

      const { error } = await supabase
        .from('mains_attempts')
        .update({
          answer_text: answerText,
          word_count: wordCount,
          elapsed_seconds: elapsedSeconds,
          submission_mode: getSubmissionMode(
            Boolean(pdf.path)
          ),
          pdf_path: pdf.path,
          pdf_file_name: pdf.fileName,
          status: 'submitted',
          evaluation_requested: true,
          submitted_at: submittedAt,
          updated_at: submittedAt,
        })
        .eq('id', currentAttemptId);

      if (error) throw error;

      setSubmitted(true);
      setShowGuidance(true);
      setMessage(
        'Answer submitted successfully. Evaluation status: Pending.'
      );

      // Read the protected solution only after
      // the submitted attempt is saved in Supabase.
      void loadProtectedSolution();

    } catch (error) {
      setTimerRunning(true);
      setMessage(errorMessage(error));
    } finally {
      setSaving(false);
      setUploading(false);
    }
  }

  async function openSavedPdf() {
    if (!supabase || !pdfPath) return;

    const { data, error } = await supabase.storage
      .from('mains-answer-pdfs')
      .createSignedUrl(pdfPath, 60);

    if (error || !data) {
      setMessage(
        error?.message || 'Unable to open PDF.'
      );
      return;
    }

    window.open(
      data.signedUrl,
      '_blank',
      'noopener,noreferrer'
    );
  }

  async function removePdf() {
    if (submitted || !supabase) return;

    if (pdfFile && !pdfPath) {
      setPdfFile(null);
      setPdfFileName(null);
      setMessage('Selected PDF removed.');
      return;
    }

    if (!pdfPath) return;

    if (
      !window.confirm(
        'Remove the uploaded PDF from this draft?'
      )
    ) {
      return;
    }

    const { error } = await supabase.storage
      .from('mains-answer-pdfs')
      .remove([pdfPath]);

    if (error) {
      setMessage(error.message);
      return;
    }

    if (attemptId) {
      const { error: updateError } = await supabase
        .from('mains_attempts')
        .update({
          pdf_path: null,
          pdf_file_name: null,
          submission_mode: 'text',
          updated_at: new Date().toISOString(),
        })
        .eq('id', attemptId);

      if (updateError) {
        setMessage(updateError.message);
        return;
      }
    }

    setPdfPath(null);
    setPdfFileName(null);
    setPdfFile(null);
    setMessage('PDF removed.');
  }

  if (loading) {
    return (
      <div className="page-wrap">
        <TopBar
          title="Answer Writing"
          subtitle="Loading your workspace"
        />

        <section className="panel">
          <h2>Preparing answer workspace...</h2>
        </section>
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="page-wrap">
        <TopBar
          title="Answer Writing"
          subtitle="Secure student workspace"
        />

        <section className="panel">
          <span className="eyebrow">
            SIGN IN REQUIRED
          </span>

          <h2>
            Sign in to write and save answers
          </h2>

          <p>
            Student authentication keeps drafts,
            PDFs and evaluations private to each user.
          </p>

          <button
            type="button"
            className="secondary-btn"
            onClick={onBack}
          >
            Back to questions
          </button>
        </section>
      </div>
    );
  }

  const paperLabel =
    question.section_type === 'gs'
      ? question.gs_paper || 'General Studies'
      : question.section_type === 'essay'
        ? 'Essay'
        : question.section_type === 'optional'
          ? `${question.optional_subject || 'Optional'} • ${question.optional_paper || ''}`
          : question.section_type === 'language'
            ? 'Compulsory Language'
            : 'Other Examination';

  const statStyle = {
    background: '#0e1525',
    borderRadius: 14,
    padding: 14,
  };

  const guidanceStyle = {
    whiteSpace: 'pre-wrap' as const,
    lineHeight: 1.75,
  };

  return (
    <div className="page-wrap">
      <TopBar
        title="Mains Answer Writing"
        subtitle="Write, save, submit and improve"
      />

      <button
        type="button"
        className="secondary-btn"
        onClick={onBack}
        style={{ marginBottom: 16 }}
      >
        ← Back to question bank
      </button>

      <section
        className="panel"
        style={{ marginBottom: 18 }}
      >
        <span className="eyebrow">
          {paperLabel}
        </span>

        <h2 style={{ lineHeight: 1.45 }}>
          <MathText text={question.question} />
        </h2>

        <div className="tag-row">
          {question.directive && (
            <span className="tag">
              {question.directive}
            </span>
          )}

          {question.marks != null && (
            <span className="tag">
              {question.marks} Marks
            </span>
          )}

          {question.word_limit != null && (
            <span className="tag">
              {question.word_limit} Words
            </span>
          )}

          <span className="tag">
            {question.subject}
          </span>

          {question.topic && (
            <span className="tag">
              {question.topic}
            </span>
          )}
        </div>
      </section>

      <section
        className="panel"
        style={{ marginBottom: 18 }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns:
              'repeat(3, minmax(0, 1fr))',
            gap: 10,
          }}
        >
          <div style={statStyle}>
            <span className="eyebrow">
              TIMER
            </span>
            <h3>{formatTime(elapsedSeconds)}</h3>
          </div>

          <div style={statStyle}>
            <span className="eyebrow">
              WORDS
            </span>

            <h3
              style={{
                color: overWordLimit
                  ? '#f97360'
                  : '#f8fafc',
              }}
            >
              {wordCount}
              {wordLimit
                ? ` / ${wordLimit}`
                : ''}
            </h3>
          </div>

          <div style={statStyle}>
            <span className="eyebrow">
              STATUS
            </span>

            <h3>
              {submitted
                ? 'Submitted'
                : attemptId
                  ? 'Draft'
                  : 'New'}
            </h3>
          </div>
        </div>

        {!submitted && (
          <div style={{ marginTop: 12 }}>
            <button
              type="button"
              className="secondary-btn"
              onClick={() =>
                setTimerRunning(value => !value)
              }
            >
              {timerRunning
                ? 'Pause timer'
                : 'Resume timer'}
            </button>
          </div>
        )}
      </section>

      <section
        className="panel"
        style={{ marginBottom: 18 }}
      >
        <span className="eyebrow">
          WRITE YOUR ANSWER
        </span>

        <h2>Type answer</h2>

        <textarea
          value={answerText}
          disabled={submitted}
          onChange={event =>
            setAnswerText(event.target.value)
          }
          rows={18}
          placeholder="Write your UPSC Mains answer here..."
          style={{
            width: '100%',
            marginTop: 12,
            resize: 'vertical',
            minHeight: 360,
            padding: 16,
            borderRadius: 14,
            border: '1px solid rgba(255,255,255,0.12)',
            background: '#0e1525',
            color: '#f8fafc',
            lineHeight: 1.7,
            outline: 'none',
          }}
        />

        {overWordLimit && (
          <p style={{ color: '#f97360' }}>
            You are above the suggested{' '}
            {wordLimit}-word limit.
          </p>
        )}
      </section>

      <section
        className="panel"
        style={{ marginBottom: 18 }}
      >
        <span className="eyebrow">
          HANDWRITTEN ANSWER
        </span>

        <h2>Upload PDF</h2>

        <p>
          Upload a scanned handwritten answer or
          typed PDF. Maximum size: 10 MB.
        </p>

        {!submitted && (
          <input
            type="file"
            accept="application/pdf,.pdf"
            onChange={event => {
              const file = event.target.files?.[0];

              if (!file) return;

              if (file.type !== 'application/pdf') {
                setMessage(
                  'Please choose a PDF file.'
                );
                return;
              }

              if (file.size > MAX_PDF_SIZE) {
                setMessage(
                  'PDF must be smaller than 10 MB.'
                );
                return;
              }

              setPdfFile(file);
              setPdfFileName(file.name);

              setMessage(
                'PDF selected. Save draft or submit to upload it.'
              );
            }}
            style={{
              width: '100%',
              padding: 14,
              background: '#0e1525',
              color: '#f8fafc',
              border:
                '1px solid rgba(255,255,255,0.12)',
              borderRadius: 12,
            }}
          />
        )}

        {pdfFileName && (
          <div
            style={{
              marginTop: 14,
              padding: 14,
              background:
                'rgba(20,184,166,0.08)',
              border:
                '1px solid rgba(45,212,191,0.24)',
              borderRadius: 12,
            }}
          >
            <strong>PDF:</strong>{' '}
            {pdfFileName}

            <div
              style={{
                display: 'flex',
                gap: 8,
                flexWrap: 'wrap',
                marginTop: 10,
              }}
            >
              {pdfPath && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={openSavedPdf}
                >
                  Open PDF
                </button>
              )}

              {!submitted && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={removePdf}
                >
                  Remove PDF
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {!submitted && (
        <section
          className="panel"
          style={{ marginBottom: 18 }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <button
              type="button"
              className="secondary-btn"
              disabled={saving || uploading}
              onClick={saveDraft}
            >
              {saving
                ? 'Saving...'
                : 'Save Draft'}
            </button>

            <button
              type="button"
              className="primary-btn"
              disabled={saving || uploading}
              onClick={submitAnswer}
            >
              {uploading
                ? 'Uploading PDF...'
                : saving
                  ? 'Submitting...'
                  : 'Submit for Evaluation'}
            </button>
          </div>

          <p>
            Save Draft lets you return later.
            Submit for Evaluation locks this
            attempt and sends it for review.
          </p>
        </section>
      )}

      {message && (
        <section
          className="panel"
          style={{ marginBottom: 18 }}
        >
          <strong>{message}</strong>
        </section>
      )}

      {submitted && (
        <section
          className="panel"
          style={{
            marginBottom: 18,
            border:
              '1px solid rgba(45,212,191,0.30)',
            background:
              'rgba(20,184,166,0.07)',
          }}
        >
          <span className="eyebrow">
            EVALUATION STATUS
          </span>

          <h2>Pending</h2>

          <p>
            Your answer has been submitted successfully
            and is waiting for evaluation.
          </p>
        </section>
      )}

      {submitted && (
        <section
          className="panel"
          style={{ marginBottom: 18 }}
        >
          <span className="eyebrow">
            POST-ATTEMPT REVIEW
          </span>

          <h2>
            Compare with answer guidance
          </h2>

          <button
            type="button"
            className="secondary-btn"
            onClick={() =>
              setShowGuidance(value => !value)
            }
          >
            {showGuidance
              ? 'Hide guidance'
              : 'Show guidance'}
          </button>

          {showGuidance && solutionLoading && (
            <p role="status">
              Loading protected answer guidance...
            </p>
          )}

          {showGuidance &&
            !solutionLoading &&
            solutionError && (
              <div style={{ marginTop: 12 }}>
                <p role="alert">
                  {solutionError}
                </p>

                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() =>
                    void loadProtectedSolution()
                  }
                >
                  Retry loading guidance
                </button>
              </div>
            )}

          {showGuidance &&
            !solutionLoading &&
            protectedSolution && (
              <div
                style={{
                  display: 'grid',
                  gap: 14,
                  marginTop: 18,
                }}
              >
                {question.syllabus_link && (
                  <div className="panel">
                    <span className="eyebrow">
                      SYLLABUS LINKAGE
                    </span>

                    <div style={guidanceStyle}>
                      <MathText
                        text={question.syllabus_link}
                      />
                    </div>
                  </div>
                )}

                {protectedSolution.introduction_hint && (
                  <div className="panel">
                    <span className="eyebrow">
                      INTRODUCTION HINT
                    </span>

                    <div style={guidanceStyle}>
                      <MathText
                        text={
                          protectedSolution.introduction_hint
                        }
                      />
                    </div>
                  </div>
                )}

                {protectedSolution.answer_framework && (
                  <div className="panel">
                    <span className="eyebrow">
                      ANSWER FRAMEWORK
                    </span>

                    <div style={guidanceStyle}>
                      <MathText
                        text={
                          protectedSolution.answer_framework
                        }
                      />
                    </div>
                  </div>
                )}

                <MainsFrameworkImages
                  paths={
                    protectedSolution.framework_image_paths
                  }
                  title="Visual Answer Framework"
                />

                {protectedSolution.key_points && (
                  <div className="panel">
                    <span className="eyebrow">
                      KEY POINTS
                    </span>

                    <div style={guidanceStyle}>
                      <MathText
                        text={protectedSolution.key_points}
                      />
                    </div>
                  </div>
                )}

                {protectedSolution.conclusion_hint && (
                  <div className="panel">
                    <span className="eyebrow">
                      CONCLUSION HINT
                    </span>

                    <div style={guidanceStyle}>
                      <MathText
                        text={
                          protectedSolution.conclusion_hint
                        }
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
        </section>
      )}
    </div>
  );
}
