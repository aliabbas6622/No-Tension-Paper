import { ExamPaper } from '../types/exam';

export const MAX_PAPER_HISTORY_STEPS = 60;
export const TYPING_COALESCE_WINDOW_MS = 550;

export interface PaperHistoryState {
  past: ExamPaper[];
  present: ExamPaper;
  future: ExamPaper[];
  lastCommitAt: number;
}

export type PaperHistoryAction =
  | {
      type: 'UPDATE';
      nextPaper: ExamPaper | ((prev: ExamPaper) => ExamPaper);
      now?: number;
      forceSnapshot?: boolean;
    }
  | {
      type: 'RESET_DOCUMENT';
      paper: ExamPaper;
    }
  | {
      type: 'UNDO';
    }
  | {
      type: 'REDO';
    };

export function createInitialPaperHistory(initialPaper: ExamPaper): PaperHistoryState {
  return {
    past: [],
    present: initialPaper,
    future: [],
    lastCommitAt: 0,
  };
}

function getSectionStructureSignature(paper: ExamPaper): string {
  return paper.sections
    .map((sec) => {
      const qSig = sec.questions
        .map(
          (q) =>
            `${q.id}:${q.type}:${q.subsection || ''}:${q.options?.length ?? 0}:${JSON.stringify(
              q.style || null
            )}:${JSON.stringify(q.optionsStyle || null)}`
        )
        .join(',');
      return `${sec.id}:${Boolean(sec.startOnNewPage)}:${JSON.stringify(sec.styles || null)}[${qSig}]`;
    })
    .join('|');
}

function shouldForceSnapshot(prev: ExamPaper, next: ExamPaper): boolean {
  if (prev.id !== next.id) return true;
  if (prev.sections.length !== next.sections.length) return true;
  if (getSectionStructureSignature(prev) !== getSectionStructureSignature(next)) return true;
  if (
    (prev.header.generalInstructions?.length ?? 0) !==
    (next.header.generalInstructions?.length ?? 0)
  ) {
    return true;
  }
  if (JSON.stringify(prev.header.styles || null) !== JSON.stringify(next.header.styles || null)) {
    return true;
  }
  if (JSON.stringify(prev.settings) !== JSON.stringify(next.settings)) return true;
  return false;
}

export function paperHistoryReducer(
  state: PaperHistoryState,
  action: PaperHistoryAction
): PaperHistoryState {
  switch (action.type) {
    case 'RESET_DOCUMENT': {
      return {
        past: [],
        present: action.paper,
        future: [],
        lastCommitAt: 0,
      };
    }

    case 'UPDATE': {
      const resolvedNext =
        typeof action.nextPaper === 'function'
          ? action.nextPaper(state.present)
          : action.nextPaper;

      if (resolvedNext === state.present) {
        return state;
      }

      const now = action.now ?? Date.now();
      const force = Boolean(action.forceSnapshot) || shouldForceSnapshot(state.present, resolvedNext);
      const withinCoalesceWindow =
        state.lastCommitAt > 0 && now - state.lastCommitAt <= TYPING_COALESCE_WINDOW_MS;

      if (!force && withinCoalesceWindow && state.past.length > 0) {
        return {
          past: state.past,
          present: resolvedNext,
          future: [],
          lastCommitAt: now,
        };
      }

      const nextPast = [...state.past, state.present].slice(-MAX_PAPER_HISTORY_STEPS);
      return {
        past: nextPast,
        present: resolvedNext,
        future: [],
        lastCommitAt: now,
      };
    }

    case 'UNDO': {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      const nextPast = state.past.slice(0, -1);
      return {
        past: nextPast,
        present: previous,
        future: [state.present, ...state.future].slice(0, MAX_PAPER_HISTORY_STEPS),
        lastCommitAt: 0,
      };
    }

    case 'REDO': {
      if (state.future.length === 0) return state;
      const [next, ...restFuture] = state.future;
      return {
        past: [...state.past, state.present].slice(-MAX_PAPER_HISTORY_STEPS),
        present: next,
        future: restFuture,
        lastCommitAt: 0,
      };
    }

    default:
      return state;
  }
}
