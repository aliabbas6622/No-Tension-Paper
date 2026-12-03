import { ExamPaper } from '../types/exam';
import { CS_2026_MODEL_PAPER } from './csModelPaper2026';

export const DEFAULT_EXAM_PAPER: ExamPaper = {
  ...CS_2026_MODEL_PAPER,
  id: 'default-cs-model-2026',
  createdAt: '2026-12-03T05:00:00.000Z',
  updatedAt: '2026-12-03T05:00:00.000Z',
};
