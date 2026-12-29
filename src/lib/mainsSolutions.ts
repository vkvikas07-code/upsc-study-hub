
import { supabase } from './supabase';

export type MainsSolution = {
  question_id: string;
  answer_framework: string | null;
  key_points: string | null;
  introduction_hint: string | null;
  conclusion_hint: string | null;
  framework_image_paths: string[];
};

export type MainsSolutionInput = {
  question_id: string;
  answer_framework?: string | null;
  key_points?: string | null;
  introduction_hint?: string | null;
  conclusion_hint?: string | null;
  framework_image_paths?: string[];
};

function requireSupabase() {
  if (!supabase) {
    throw new Error('Supabase is not configured.');
  }

  return supabase;
}

// Editors and admins use this to save model answers.
// Supabase RLS enforces permission checks.
export async function saveMainsSolution(
  input: MainsSolutionInput
): Promise<void> {
  const client = requireSupabase();

  const { error } = await client
    .from('mains_question_solutions')
    .upsert(
      {
        question_id: input.question_id,
        answer_framework: input.answer_framework ?? null,
        key_points: input.key_points ?? null,
        introduction_hint: input.introduction_hint ?? null,
        conclusion_hint: input.conclusion_hint ?? null,
        framework_image_paths:
          input.framework_image_paths ?? []
      },
      {
        onConflict: 'question_id'
      }
    );

  if (error) {
    throw new Error(
      'Unable to save Mains solution: ' + error.message
    );
  }
}

// Students use this only after submitting an attempt.
// The database RLS policy decides whether access is allowed.
export async function getMainsSolution(
  questionId: string
): Promise<MainsSolution | null> {
  const client = requireSupabase();

  const { data, error } = await client
    .from('mains_question_solutions')
    .select(`
      question_id,
      answer_framework,
      key_points,
      introduction_hint,
      conclusion_hint,
      framework_image_paths
    `)
    .eq('question_id', questionId)
    .maybeSingle();

  if (error) {
    throw new Error(
      'Unable to load Mains solution: ' + error.message
    );
  }

  if (!data) {
    return null;
  }

  return {
    question_id: String(data.question_id),
    answer_framework: data.answer_framework ?? null,
    key_points: data.key_points ?? null,
    introduction_hint: data.introduction_hint ?? null,
    conclusion_hint: data.conclusion_hint ?? null,
    framework_image_paths:
      Array.isArray(data.framework_image_paths)
        ? data.framework_image_paths.map(String)
        : []
  };
}
