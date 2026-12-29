import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';
import { normalizeMainsQuestionText } from '../lib/mainsQuestionDuplicate';
import {
  createMainsFrameworkImageUrls,
  removeMainsFrameworkImages,
  uploadMainsFrameworkImages
} from '../lib/mainsImages';
import { StudentNoteImagePicker } from './StudentNoteImagePicker';
import type { PendingNoteImage } from './StudentNoteImagePicker';
import { MainsStudentPreview } from './MainsStudentPreview';
import { getMainsSolution, saveMainsSolution } from '../lib/mainsSolutions';

type ExamScope = 'upsc_other' | 'state_psc';
type QuestionType = 'practice' | 'pyq';
type SectionType = 'gs' | 'essay' | 'optional' | 'language' | 'other';
type Difficulty = 'easy' | 'medium' | 'hard';
type QuestionStatus = 'draft' | 'published' | 'archived';

type StoredQuestion = {
  id: string;
  question: string;
  question_type: QuestionType;
  section_type: SectionType;
  exam_authority: string | null;
  exam_name: string | null;
  state_name: string | null;
  paper_name: string | null;
  gs_paper: string | null;
  optional_subject: string | null;
  optional_paper: string | null;
  gs_relevance_papers: string[] | null;
  subject: string;
  topic: string | null;
  syllabus_link: string | null;
  directive: string | null;
  marks: number | null;
  word_limit: number | null;
  pyq_year: number | null;
  answer_framework: string | null;
  key_points: string | null;



