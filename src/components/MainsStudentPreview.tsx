
import { MathText } from './MathText';

type Props = {
  question: string;
  syllabus: string;
  directive: string;
  marks: string;
  wordLimit: string;
  framework: string;
  keyPoints: string;
  introduction: string;
  conclusion: string;
};

function PreviewSection({
  label,
  value
}: {
  label: string;
  value: string;
}) {
  if (!value.trim()) return null;

  return (
    <div
      style={{
        padding: 12,
        borderRadius: 10,
        border: '1px solid rgba(148,163,184,0.22)'
      }}
    >
      <strong
        style={{
          display: 'block',
          marginBottom: 8
        }}
      >
        {label}
      </strong>

      <div
        style={{
          lineHeight: 1.7,
          overflowWrap: 'anywhere'
        }}
      >
        <MathText text={value} />
      </div>
    </div>
  );
}

export function MainsStudentPreview({
  question,
  syllabus,
  directive,
  marks,
  wordLimit,
  framework,
  keyPoints,
  introduction,
  conclusion
}: Props) {
  return (
    <section
      className="panel"
      style={{ marginBottom: 18 }}
    >
      <span className="eyebrow">
        LIVE STUDENT PREVIEW
      </span>

      <h3>How the question and formulas will appear</h3>

      <p style={{ opacity: 0.8 }}>
        This preview updates as you type.
        It does not save or publish anything.
      </p>

      <h4>Before the student attempts the question</h4>

      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          marginBottom: 12
        }}
      >
        {directive.trim() && (
          <span className="tag">{directive}</span>
        )}

        {marks.trim() && (
          <span className="tag">{marks} Marks</span>
        )}

        {wordLimit.trim() && (
          <span className="tag">{wordLimit} Words</span>
        )}
      </div>

      {question.trim() ? (
        <PreviewSection
          label="Question"
          value={question}
        />
      ) : (
        <p style={{ opacity: 0.7 }}>
          Type a question to see its preview here.
        </p>
      )}

      <h4 style={{ marginTop: 18 }}>
        Answer guidance (shown after submission)
      </h4>

      <div
        style={{
          display: 'grid',
          gap: 10
        }}
      >
        <PreviewSection
          label="Syllabus Linkage"
          value={syllabus}
        />

        <PreviewSection
          label="Introduction Hint"
          value={introduction}
        />

        <PreviewSection
          label="Answer Framework"
          value={framework}
        />

        <PreviewSection
          label="Key Points"
          value={keyPoints}
        />

        <PreviewSection
          label="Conclusion Hint"
          value={conclusion}
        />
      </div>
    </section>
  );
}
