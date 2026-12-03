import React, { useState, useEffect, useRef, useCallback, useReducer } from 'react';
import {
  AddSectionOptions,
  ENGLISH_SECTION_B_SUBSECTIONS,
  ExamPaper,
  ExamHeader,
  ExamSection,
  Question,
  QuestionType,
  PaperSettings,
  PastPaperRecord,
  PastPaperPatternSeed,
} from './types/exam';
import { DEFAULT_EXAM_PAPER } from './data/defaultPaper';
import { XI_ENGLISH_MODEL_PAPER } from './data/xiEnglishModelPaper';
import {
  getAllSavedPapers,
  savePaperToLibrary,
  mergeCustomTemplatesToStorage,
  clonePaperForEditing,
} from './data/subjectTemplates';
import {
  saveExamPaperToFirestore,
  loadExamPapersFromFirestore,
  loadTemplatesFromFirestore,
  initAuth,
} from './services/firebase';
import { HeaderNav } from './components/HeaderNav';
import { EditorPanel } from './components/EditorPanel';
import { PaperPreview } from './components/PaperPreview';
import { TemplateModal } from './components/TemplateModal';
import { SettingsModal } from './components/SettingsModal';
import { GoogleDocsModal } from './components/GoogleDocsModal';
import { GoogleDriveModal, DriveSaveFormat } from './components/GoogleDriveModal';
import { GmailModal } from './components/GmailModal';
import { ExportModal } from './components/ExportModal';
import { MassJsonModal } from './components/MassJsonModal';
import { UniversalBulkJsonModal } from './components/UniversalBulkJsonModal';
import { PaperShareModal } from './components/PaperShareModal';
import { Dashboard } from './components/Dashboard';
import { BuilderMode } from './components/BuilderMode';
import { AutoBlueprintMode } from './components/AutoBlueprintMode';
import { PastPapersView } from './components/PastPapersView';
import { PastPaperViewerModal } from './components/PastPaperViewerModal';
import { PastPaperPatternModal } from './components/PastPaperPatternModal';
import { AIPaperRefinerModal } from './components/AIPaperRefinerModal';
import {
  CopySectionApplyPayload,
  CopySectionContentModal,
} from './components/CopySectionContentModal';
import { AppMode } from './components/ModeSwitcher';
import { AppTheme } from './components/ThemeToggleButton';
import {
  mergeQuestionsIntoPaper,
  nextQuestionNumber,
  refreshSectionMarksBadge,
  replaceQuestionsInPaper,
} from './services/paperComposer';
import {
  createInitialPaperHistory,
  paperHistoryReducer,
} from './services/paperHistory';
import {
  seedBiekClass11EnglishToFirestore,
  syncBundledQuestionBanks,
} from './services/questionBank';
import { exportPaperToWord } from './services/wordExport';
import { downloadPaperAsPDF, printPaperDirect } from './services/pdfExport';
import {
  getScheduledEmails,
  syncScheduledEmailsFromFirestore,
  deliverScheduledEmailJob,
} from './services/scheduledEmailService';
import { Edit3, Eye, Check, AlertCircle, Loader2, Share2, X } from 'lucide-react';

interface BannerNotification {
  text: string;
  type: 'success' | 'loading' | 'error';
  actionLabel?: string;
  onAction?: () => void;
}

function createLocalId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

const XI_MODEL_PAPER_SEED_FLAG = 'exam_maker_xi_eng_model_2026_v1';

export default function App() {
  const initialPaperBootRef = useRef<{
    paper: ExamPaper;
    openWorkspaceOnBoot: boolean;
  } | null>(null);

  if (!initialPaperBootRef.current) {
    let initial = DEFAULT_EXAM_PAPER;
    let openWorkspaceOnBoot = false;
    try {
      const existingSaved = getAllSavedPapers();
      if (!existingSaved.some((p) => p.id === XI_ENGLISH_MODEL_PAPER.id)) {
        savePaperToLibrary(XI_ENGLISH_MODEL_PAPER);
      }

      const savedDraftRaw = localStorage.getItem('exam_paper_active_draft');
      let parsedDraft: ExamPaper | null = null;
      if (savedDraftRaw) {
        try {
          parsedDraft = JSON.parse(savedDraftRaw) as ExamPaper;
        } catch {
          parsedDraft = null;
        }
      }

      if (!localStorage.getItem(XI_MODEL_PAPER_SEED_FLAG)) {
        if (
          parsedDraft &&
          parsedDraft.id &&
          parsedDraft.id !== DEFAULT_EXAM_PAPER.id &&
          parsedDraft.id !== XI_ENGLISH_MODEL_PAPER.id
        ) {
          savePaperToLibrary(parsedDraft);
        }
        initial = JSON.parse(JSON.stringify(XI_ENGLISH_MODEL_PAPER)) as ExamPaper;
        openWorkspaceOnBoot = true;
        localStorage.setItem(XI_MODEL_PAPER_SEED_FLAG, '1');
      } else if (parsedDraft) {
        initial = parsedDraft;
      }
    } catch {
      initial = XI_ENGLISH_MODEL_PAPER;
    }

    initialPaperBootRef.current = { paper: initial, openWorkspaceOnBoot };
  }

  const [viewMode, setViewMode] = useState<'dashboard' | 'past-papers' | 'builder' | 'auto' | 'workspace'>(() =>
    initialPaperBootRef.current?.openWorkspaceOnBoot ? 'workspace' : 'dashboard'
  );
  const [theme, setTheme] = useState<AppTheme>(() => {
    try {
      const saved = localStorage.getItem('exam_maker_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
    try {
      localStorage.setItem('exam_maker_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const [paperHistory, dispatchPaperHistory] = useReducer(
    paperHistoryReducer,
    undefined,
    () => createInitialPaperHistory(initialPaperBootRef.current?.paper || XI_ENGLISH_MODEL_PAPER)
  );
  const paper = paperHistory.present;
  const canUndo = paperHistory.past.length > 0;
  const canRedo = paperHistory.future.length > 0;

  useEffect(() => {
    try {
      localStorage.setItem('exam_paper_active_draft', JSON.stringify(paper));
    } catch {
      // ignore
    }
  }, [paper]);

  const [activeSectionId, setActiveSectionId] = useState<string>(
    () => paper.sections[0]?.id || 'header'
  );

  useEffect(() => {
    if (
      activeSectionId !== 'header' &&
      !paper.sections.some((sec) => sec.id === activeSectionId)
    ) {
      setActiveSectionId(paper.sections[0]?.id || 'header');
    }
  }, [paper.sections, activeSectionId]);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState<boolean>(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState<boolean>(false);
  const [isGoogleDocsModalOpen, setIsGoogleDocsModalOpen] = useState<boolean>(false);
  const [isGoogleDriveModalOpen, setIsGoogleDriveModalOpen] = useState<boolean>(false);
  const [isGmailModalOpen, setIsGmailModalOpen] = useState<boolean>(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [isMassJsonModalOpen, setIsMassJsonModalOpen] = useState<boolean>(false);
  const [isUniversalBulkJsonOpen, setIsUniversalBulkJsonOpen] = useState<boolean>(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);
  const [shareTargetPaper, setShareTargetPaper] = useState<ExamPaper | null>(null);
  const [viewerPastPaper, setViewerPastPaper] = useState<PastPaperRecord | null>(null);
  const [patternModalPastPaper, setPatternModalPastPaper] = useState<PastPaperRecord | null>(null);
  const [activePatternSeed, setActivePatternSeed] = useState<PastPaperPatternSeed | null>(null);
  const [isAIRefinerOpen, setIsAIRefinerOpen] = useState<boolean>(false);
  const [builderCameFromPreview, setBuilderCameFromPreview] = useState<boolean>(false);
  const [isAddSectionModalOpen, setIsAddSectionModalOpen] = useState<boolean>(false);
  const [addSecName, setAddSecName] = useState<string>('');
  const [addSecSubtitle, setAddSecSubtitle] = useState<string>('');
  const [addSecInstruction, setAddSecInstruction] = useState<string>('');
  const [addSecSplitEnglish, setAddSecSplitEnglish] = useState<boolean>(false);
  const [addSecSubsections, setAddSecSubsections] = useState<string[]>([]);
  const [addSecNewSubInput, setAddSecNewSubInput] = useState<string>('');
  const [copySectionModalConfig, setCopySectionModalConfig] = useState<{
    isOpen: boolean;
    targetSectionId?: string;
    sourceSectionId?: string;
    sourceSubsection?: string;
  }>({ isOpen: false });

  const [driveModalConfig, setDriveModalConfig] = useState<{
    targetPaper?: ExamPaper;
    initialFormat?: DriveSaveFormat;
    autoOpenShareAfterSave?: boolean;
  }>({});

  const [gmailModalConfig, setGmailModalConfig] = useState<{
    targetPaper?: ExamPaper;
    initialTo?: string;
    initialDriveShareLink?: string;
    initialTab?: 'compose' | 'scheduled';
    initialDeliveryMode?: 'now' | 'schedule';
  }>({});

  const [pendingScheduledCount, setPendingScheduledCount] = useState<number>(
    () => getScheduledEmails().filter((j) => j.status === 'pending').length
  );
  const [mobileViewTab, setMobileViewTab] = useState<'editor' | 'preview'>('editor');

  // Notification banners
  const [bannerMessage, setBannerMessage] = useState<BannerNotification | null>(null);
  const [isSavingDb, setIsSavingDb] = useState(false);

  const notificationTimerRef = useRef<number | null>(null);
  const isProcessingScheduledRef = useRef(false);
  const authWarningShownRef = useRef(false);

  const refreshPendingScheduledCount = useCallback(() => {
    setPendingScheduledCount(getScheduledEmails().filter((j) => j.status === 'pending').length);
  }, []);

  const showNotification = useCallback(
    (
      text: string,
      type: 'success' | 'loading' | 'error' = 'success',
      timeout = 4000,
      action?: { label: string; onClick: () => void }
    ) => {
      if (notificationTimerRef.current !== null) {
        window.clearTimeout(notificationTimerRef.current);
        notificationTimerRef.current = null;
      }
      setBannerMessage({
        text,
        type,
        actionLabel: action?.label,
        onAction: action?.onClick,
      });
      if (timeout > 0) {
        notificationTimerRef.current = window.setTimeout(() => {
          setBannerMessage(null);
          notificationTimerRef.current = null;
        }, timeout);
      }
    },
    []
  );

  const openShareHub = useCallback((target: ExamPaper) => {
    setShareTargetPaper(target);
    setIsShareModalOpen(true);
  }, []);

  const openGmailForPaper = useCallback(
    (
      target: ExamPaper,
      options?: {
        initialTo?: string;
        initialDriveShareLink?: string;
        initialTab?: 'compose' | 'scheduled';
        initialDeliveryMode?: 'now' | 'schedule';
      }
    ) => {
      setGmailModalConfig({
        targetPaper: target,
        initialTo: options?.initialTo,
        initialDriveShareLink: options?.initialDriveShareLink,
        initialTab: options?.initialTab || 'compose',
        initialDeliveryMode: options?.initialDeliveryMode || 'now',
      });
      setIsGmailModalOpen(true);
    },
    []
  );

  const openDriveForPaper = useCallback(
    (
      target: ExamPaper,
      options?: {
        initialFormat?: DriveSaveFormat;
        autoOpenShareAfterSave?: boolean;
      }
    ) => {
      setDriveModalConfig({
        targetPaper: target,
        initialFormat: options?.initialFormat,
        autoOpenShareAfterSave: options?.autoOpenShareAfterSave,
      });
      setIsGoogleDriveModalOpen(true);
    },
    []
  );

  // Sync papers, templates, and scheduled emails with Firestore
  useEffect(() => {
    const syncWithFirestore = async () => {
      try {
        const [remotePapers, remoteTemplates] = await Promise.all([
          loadExamPapersFromFirestore(),
          loadTemplatesFromFirestore(),
        ]);

        if (remotePapers && remotePapers.length > 0) {
          remotePapers.forEach((p) => savePaperToLibrary(p));
        }

        const hasRemoteXiModel = remotePapers?.some(
          (p) => p.id === XI_ENGLISH_MODEL_PAPER.id
        );
        if (!hasRemoteXiModel) {
          savePaperToLibrary(XI_ENGLISH_MODEL_PAPER);
          await saveExamPaperToFirestore(XI_ENGLISH_MODEL_PAPER).catch(() => {});
        }

        if (remoteTemplates && remoteTemplates.length > 0) {
          mergeCustomTemplatesToStorage(remoteTemplates);
        }

        await syncScheduledEmailsFromFirestore();
        refreshPendingScheduledCount();
      } catch (e) {
        console.warn('Initial Firestore sync notice:', e);
      }
    };

    const seedQuestionBank = () => {
      syncBundledQuestionBanks()
        .then((result) => {
          if (result.seeded.length > 0) {
            console.info('Seeded question banks to Firestore:', result.seeded.join(', '));
          }
        })
        .catch((err) => console.warn('Question bank seed notice:', err));

      seedBiekClass11EnglishToFirestore()
        .then((res) => {
          if (res.seededCurriculum || res.seededTemplate) {
            console.info(
              'Seeded BIEK Class 11 English structure to Firestore:',
              res.categories.join(', ')
            );
          }
        })
        .catch((err) => console.warn('BIEK English Firestore seed notice:', err));
    };

    syncWithFirestore();
    seedQuestionBank();

    const unsubscribe = initAuth(
      async () => {
        authWarningShownRef.current = false;
        await syncWithFirestore();
        seedQuestionBank();
      },
      () => {}
    );

    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [refreshPendingScheduledCount]);

  // Background Scheduled Gmail dispatcher loop (polls every 5 seconds while app is open)
  useEffect(() => {
    const checkDueEmails = async () => {
      if (isProcessingScheduledRef.current) return;
      const now = Date.now();
      const dueJob = getScheduledEmails().find(
        (j) => j.status === 'pending' && new Date(j.scheduledFor).getTime() <= now
      );
      if (!dueJob) return;

      isProcessingScheduledRef.current = true;
      try {
        const result = await deliverScheduledEmailJob(dueJob);
        refreshPendingScheduledCount();

        if (result.needsAuth) {
          if (!authWarningShownRef.current) {
            authWarningShownRef.current = true;
            showNotification(
              `Scheduled email to ${dueJob.to} is due. Sign in to Gmail to send.`,
              'error',
              8000,
              {
                label: 'Open Queue',
                onClick: () =>
                  openGmailForPaper(dueJob.paperSnapshot, {
                    initialTab: 'scheduled',
                  }),
              }
            );
          }
        } else if (result.job.status === 'sent') {
          showNotification(`Sent scheduled email to ${result.job.to}!`, 'success', 5000);
        } else if (result.job.status === 'failed') {
          showNotification(
            `Scheduled email to ${result.job.to} failed: ${
              result.job.errorMessage || 'Unknown error'
            }`,
            'error',
            6000,
            {
              label: 'View Queue',
              onClick: () =>
                openGmailForPaper(dueJob.paperSnapshot, {
                  initialTab: 'scheduled',
                }),
            }
          );
        }
      } finally {
        isProcessingScheduledRef.current = false;
      }
    };

    const timer = window.setInterval(checkDueEmails, 5000);
    return () => window.clearInterval(timer);
  }, [openGmailForPaper, refreshPendingScheduledCount, showNotification]);

  const updatePaper = useCallback(
    (newPaper: ExamPaper, options?: { forceSnapshot?: boolean }) => {
      dispatchPaperHistory({
        type: 'UPDATE',
        nextPaper: newPaper,
        now: Date.now(),
        forceSnapshot: options?.forceSnapshot,
      });
    },
    []
  );

  const resetDocument = useCallback((nextPaper: ExamPaper) => {
    dispatchPaperHistory({
      type: 'RESET_DOCUMENT',
      paper: nextPaper,
    });
  }, []);

  const handleUndo = useCallback(() => {
    if (!canUndo) return;
    dispatchPaperHistory({ type: 'UNDO' });
  }, [canUndo]);

  const handleRedo = useCallback(() => {
    if (!canRedo) return;
    dispatchPaperHistory({ type: 'REDO' });
  }, [canRedo]);

  const isAnyModalOpen =
    isTemplateModalOpen ||
    isSettingsModalOpen ||
    isGoogleDocsModalOpen ||
    isGoogleDriveModalOpen ||
    isGmailModalOpen ||
    isExportModalOpen ||
    isMassJsonModalOpen ||
    isUniversalBulkJsonOpen ||
    isShareModalOpen ||
    Boolean(viewerPastPaper) ||
    Boolean(patternModalPastPaper) ||
    isAIRefinerOpen ||
    isAddSectionModalOpen ||
    copySectionModalConfig.isOpen;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (viewMode !== 'workspace' || isAnyModalOpen) return;

      const mod = e.ctrlKey || e.metaKey;
      if (!mod || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;

      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl?.closest('[data-native-undo="true"], .fixed.inset-0')) {
        return;
      }

      const isRedoShortcut = (key === 'z' && e.shiftKey) || (key === 'y' && !e.shiftKey);
      const isUndoShortcut = key === 'z' && !e.shiftKey;

      if (isUndoShortcut) {
        e.preventDefault();
        if (canUndo) {
          dispatchPaperHistory({ type: 'UNDO' });
        }
      } else if (isRedoShortcut) {
        e.preventDefault();
        if (canRedo) {
          dispatchPaperHistory({ type: 'REDO' });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [viewMode, isAnyModalOpen, canUndo, canRedo]);

  // Header update
  const handleUpdateHeader = (updates: Partial<ExamHeader>) => {
    updatePaper({
      ...paper,
      header: { ...paper.header, ...updates },
      updatedAt: new Date().toISOString(),
    });
  };

  // Settings update
  const handleUpdateSettings = (updates: Partial<PaperSettings>) => {
    updatePaper({
      ...paper,
      settings: { ...paper.settings, ...updates },
      updatedAt: new Date().toISOString(),
    });
  };

  // Section update
  const handleUpdateSection = (sectionId: string, updates: Partial<ExamSection>) => {
    const updatedSections = paper.sections.map((sec) =>
      sec.id === sectionId ? { ...sec, ...updates } : sec
    );
    updatePaper({
      ...paper,
      sections: updatedSections,
      updatedAt: new Date().toISOString(),
    });
  };

  // Delete Section
  const handleDeleteSection = (sectionId: string) => {
    if (paper.sections.length <= 1) {
      showNotification('Examination paper must have at least one section.', 'error');
      return;
    }
    const target = paper.sections.find((s) => s.id === sectionId);
    const updatedSections = paper.sections.filter((s) => s.id !== sectionId);
    updatePaper(
      {
        ...paper,
        sections: updatedSections,
        updatedAt: new Date().toISOString(),
      },
      { forceSnapshot: true }
    );
    if (activeSectionId === sectionId) {
      setActiveSectionId(updatedSections[0]?.id || 'header');
    }
    if (target) {
      showNotification(`Deleted ${target.name} (Ctrl+Z to undo).`);
    }
  };

  const cloneQuestionsFresh = (sourceQuestions: Question[]): Question[] => {
    const batchId = createLocalId('copy');
    return sourceQuestions.map((q, qIdx) => {
      const cloned = JSON.parse(JSON.stringify(q)) as Question;
      return {
        ...cloned,
        id: `${batchId}-${qIdx}`,
        ...(cloned.options
          ? {
              options: cloned.options.map((opt, optIdx) => ({
                ...opt,
                id: `${batchId}-${qIdx}-opt-${optIdx}`,
              })),
            }
          : {}),
      };
    });
  };

  // Duplicate entire section right after the source section
  const handleDuplicateSection = (sectionId: string) => {
    const idx = paper.sections.findIndex((s) => s.id === sectionId);
    if (idx < 0) return;
    const source = paper.sections[idx];
    const clonedQuestions = cloneQuestionsFresh(source.questions);
    const clonedSection: ExamSection = {
      ...(JSON.parse(JSON.stringify(source)) as ExamSection),
      id: createLocalId('section'),
      name: `${source.name} (Copy)`,
      questions: clonedQuestions,
    };
    const nextSections = [...paper.sections];
    nextSections.splice(idx + 1, 0, clonedSection);
    updatePaper(
      {
        ...paper,
        sections: nextSections,
        updatedAt: new Date().toISOString(),
      },
      { forceSnapshot: true }
    );
    setActiveSectionId(clonedSection.id);
    showNotification(`Duplicated ${source.name} (${clonedQuestions.length} Qs).`);
  };

  // Reorder section earlier/later
  const handleMoveSection = (sectionId: string, direction: 'prev' | 'next') => {
    const idx = paper.sections.findIndex((s) => s.id === sectionId);
    if (idx < 0) return;
    const targetIdx = direction === 'prev' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= paper.sections.length) return;
    const nextSections = [...paper.sections];
    const [moved] = nextSections.splice(idx, 1);
    nextSections.splice(targetIdx, 0, moved);
    updatePaper(
      {
        ...paper,
        sections: nextSections,
        updatedAt: new Date().toISOString(),
      },
      { forceSnapshot: true }
    );
  };

  // Clear all questions inside a section without deleting the section shell
  const handleClearSectionQuestions = (sectionId: string) => {
    const target = paper.sections.find((s) => s.id === sectionId);
    if (!target) return;
    const nextSections = paper.sections.map((sec) =>
      sec.id === sectionId
        ? refreshSectionMarksBadge({ ...sec, questions: [] })
        : sec
    );
    updatePaper(
      {
        ...paper,
        sections: nextSections,
        updatedAt: new Date().toISOString(),
      },
      { forceSnapshot: true }
    );
    showNotification(`Cleared all questions in ${target.name} (Ctrl+Z to undo).`);
  };

  // Delete an entire sub-section container (e.g. Prose / Poem / Grammar) and its questions
  const handleDeleteSubsectionWithQuestions = (sectionId: string, subsection: string) => {
    const cleanSub = subsection.trim();
    const nextSections = paper.sections.map((sec) => {
      if (sec.id !== sectionId) return sec;
      const nextSubsections = (sec.subsections || []).filter(
        (s) => s.trim() !== cleanSub
      );
      const remainingQuestions = sec.questions.filter(
        (q) => (q.subsection || '').trim() !== cleanSub
      );
      return refreshSectionMarksBadge({
        ...sec,
        subsections: nextSubsections.length > 0 ? nextSubsections : undefined,
        questions: remainingQuestions,
      });
    });
    updatePaper(
      {
        ...paper,
        sections: nextSections,
        updatedAt: new Date().toISOString(),
      },
      { forceSnapshot: true }
    );
    showNotification(`Removed ${subsection} (Ctrl+Z to undo).`);
  };

  // Copy or move a single question from one section to another
  const handleCopyOrMoveQuestionToSection = (
    fromSectionId: string,
    questionId: string,
    toSectionId: string,
    mode: 'copy' | 'move'
  ) => {
    if (!toSectionId || fromSectionId === toSectionId) return;
    const fromSec = paper.sections.find((s) => s.id === fromSectionId);
    const toSec = paper.sections.find((s) => s.id === toSectionId);
    const sourceQ = fromSec?.questions.find((q) => q.id === questionId);
    if (!fromSec || !toSec || !sourceQ) return;

    const [clonedQ] = cloneQuestionsFresh([sourceQ]);
    clonedQ.number = nextQuestionNumber(toSec.questions);

    const nextSections = paper.sections.map((sec) => {
      if (sec.id === toSectionId) {
        const sub = (clonedQ.subsection || '').trim();
        const nextSubs =
          sub && sec.subsections && !sec.subsections.includes(sub)
            ? [...sec.subsections, sub]
            : sec.subsections;
        return refreshSectionMarksBadge({
          ...sec,
          ...(nextSubs ? { subsections: nextSubs } : {}),
          questions: [...sec.questions, clonedQ],
        });
      }
      if (mode === 'move' && sec.id === fromSectionId) {
        return refreshSectionMarksBadge({
          ...sec,
          questions: sec.questions.filter((q) => q.id !== questionId),
        });
      }
      return sec;
    });

    updatePaper(
      {
        ...paper,
        sections: nextSections,
        updatedAt: new Date().toISOString(),
      },
      { forceSnapshot: true }
    );
    showNotification(
      `${mode === 'move' ? 'Moved' : 'Copied'} question to ${toSec.name}.`
    );
  };

  const handleOpenCopySectionModal = (options?: {
    targetSectionId?: string;
    sourceSectionId?: string;
    sourceSubsection?: string;
  }) => {
    setCopySectionModalConfig({
      isOpen: true,
      targetSectionId: options?.targetSectionId,
      sourceSectionId: options?.sourceSectionId,
      sourceSubsection: options?.sourceSubsection,
    });
  };

  const handleApplyCopySectionContent = (payload: CopySectionApplyPayload) => {
    const clonedQuestions: Question[] = cloneQuestionsFresh(payload.selectedQuestions).map(
      (q): Question => {
        if (payload.keepOriginalSubsections) return q;
        if (payload.targetSubsection) {
          return { ...q, subsection: payload.targetSubsection };
        }
        const { subsection: _dropped, ...rest } = q;
        return rest;
      }
    );

    if (payload.destination === 'new-section') {
      const derivedSubsections = Array.from(
        new Set(clonedQuestions.map((q) => (q.subsection || '').trim()).filter(Boolean))
      );
      const newSec = refreshSectionMarksBadge({
        ...(JSON.parse(JSON.stringify(payload.sourceSection)) as ExamSection),
        id: createLocalId('section'),
        name: payload.newSectionName || `SECTION "${getNextUnusedSectionLetter()}"`,
        ...(derivedSubsections.length > 0 ? { subsections: derivedSubsections } : {}),
        questions: clonedQuestions,
      });
      updatePaper(
        {
          ...paper,
          sections: [...paper.sections, newSec],
          updatedAt: new Date().toISOString(),
        },
        { forceSnapshot: true }
      );
      setActiveSectionId(newSec.id);
      showNotification(`Created ${newSec.name} with ${clonedQuestions.length} copied question(s).`);
      return;
    }

    const targetId = payload.targetSectionId || paper.sections[0]?.id;
    if (!targetId) return;

    const nextSections = paper.sections.map((sec) => {
      if (sec.id !== targetId) return sec;
      const baseList = payload.mode === 'replace' ? [] : [...sec.questions];
      const renumberedIncoming = clonedQuestions.map((q, idx) => ({
        ...q,
        number:
          payload.mode === 'append'
            ? nextQuestionNumber(baseList, idx)
            : q.number || nextQuestionNumber([], idx),
      }));
      const combined = [...baseList, ...renumberedIncoming];
      const collectedSubs = Array.from(
        new Set([
          ...(payload.mode === 'replace' ? [] : sec.subsections || []),
          ...combined.map((q) => (q.subsection || '').trim()).filter(Boolean),
        ])
      );
      return refreshSectionMarksBadge({
        ...sec,
        ...(payload.copySectionMetadata
          ? {
              subtitle: payload.sourceSection.subtitle,
              instruction: payload.sourceSection.instruction,
            }
          : {}),
        subsections: collectedSubs.length > 0 ? collectedSubs : undefined,
        questions: combined,
      });
    });

    updatePaper(
      {
        ...paper,
        sections: nextSections,
        updatedAt: new Date().toISOString(),
      },
      { forceSnapshot: true }
    );
    setActiveSectionId(targetId);
    const targetName = paper.sections.find((s) => s.id === targetId)?.name || 'section';
    showNotification(
      `${payload.mode === 'replace' ? 'Replaced' : 'Copied'} ${clonedQuestions.length} question(s) into ${targetName}.`
    );
  };

  const getNextUnusedSectionLetter = useCallback(() => {
    const sectionLetters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
    const usedLetters = new Set(
      paper.sections
        .map((s) => {
          const match = s.name.match(/["']([A-Z])["']|\b([A-Z])$/i);
          return (match?.[1] || match?.[2] || '').toUpperCase();
        })
        .filter(Boolean)
    );
    return (
      sectionLetters.find((letter) => !usedLetters.has(letter)) ||
      `${paper.sections.length + 1}`
    );
  }, [paper.sections]);

  const isCurrentPaperEnglish =
    paper.subjectCategory === 'English' ||
    /english/i.test(paper.header.subjectTitle || paper.title || '');

  const handleOpenAddSectionModal = () => {
    const nextLetter = getNextUnusedSectionLetter();
    const shouldDefaultSplit = isCurrentPaperEnglish && nextLetter === 'B';
    setAddSecName(`SECTION "${nextLetter}"`);
    setAddSecSubtitle(
      shouldDefaultSplit ? '(SHORT ANSWER QUESTIONS)' : '(ADDITIONAL QUESTIONS)'
    );
    setAddSecInstruction(
      shouldDefaultSplit
        ? 'Q2. Attempt TEN part-questions in all from Sub-Section I (Prose), Sub-Section II (Poem), and Sub-Section III (Grammar).'
        : 'Note: Attempt all questions from this section.'
    );
    setAddSecSplitEnglish(shouldDefaultSplit);
    setAddSecSubsections(shouldDefaultSplit ? [...ENGLISH_SECTION_B_SUBSECTIONS] : []);
    setAddSecNewSubInput('');
    setIsAddSectionModalOpen(true);
  };

  // Add Section (picks first unused letter and supports defining English Prose/Poem/Grammar sub-sections)
  const handleAddSection = (options?: AddSectionOptions) => {
    const nextLetter = getNextUnusedSectionLetter();
    const resolvedName = options?.name?.trim() || `SECTION "${nextLetter}"`;
    const isTargetSectionB = /["']?B["']?$/i.test(resolvedName.trim()) || nextLetter === 'B';

    const shouldSplitEnglishB =
      Boolean(options?.splitIntoEnglishSectionB) ||
      (!options && isCurrentPaperEnglish && isTargetSectionB);

    const customSubsections = Array.isArray(options?.subsections)
      ? Array.from(new Set(options.subsections.map((s) => s.trim()).filter(Boolean)))
      : [];

    const resolvedSubsections =
      customSubsections.length > 0
        ? customSubsections
        : shouldSplitEnglishB
        ? [...ENGLISH_SECTION_B_SUBSECTIONS]
        : [];

    const roman = ['i.', 'ii.', 'iii.', 'iv.', 'v.', 'vi.', 'vii.', 'viii.', 'ix.', 'x.'];
    const starterHintForSub = (subTitle: string): string => {
      const lower = subTitle.toLowerCase();
      if (lower.includes('prose')) {
        return 'Answer the following Prose short question with relevant textual context:';
      }
      if (lower.includes('poem') || lower.includes('poetry') || lower.includes('play')) {
        return 'Answer the following Poem / Play question based on central idea or poetic lines:';
      }
      if (lower.includes('grammar')) {
        return 'Solve the following Grammar item (voice, narration, preposition, or idiom):';
      }
      return `Answer the following question for ${subTitle}:`;
    };

    const now = Date.now();
    const starterQuestions: Question[] =
      resolvedSubsections.length > 0
        ? resolvedSubsections.map((subTitle, idx) => ({
            id: `q-${now}-${idx}`,
            number: roman[idx] || `${idx + 1}.`,
            type: 'short',
            subsection: subTitle,
            text: starterHintForSub(subTitle),
            marks: 4,
          }))
        : [
            {
              id: 'q-' + now,
              number: 'i.',
              type: 'short',
              text: 'Answer the following question with relevant details:',
              marks: 5,
            },
          ];

    const computedMarksTotal = starterQuestions.reduce((sum, q) => sum + (q.marks || 0), 0);
    const newSection: ExamSection = {
      id: 'section-' + now,
      name: resolvedName,
      subtitle:
        options?.subtitle?.trim() ||
        (resolvedSubsections.length > 0
          ? '(SHORT ANSWER QUESTIONS)'
          : '(ADDITIONAL QUESTIONS)'),
      marksBadge: options?.marksBadge?.trim() || `${computedMarksTotal} Marks`,
      instruction:
        options?.instruction?.trim() ||
        (resolvedSubsections.length > 0
          ? `Note: Attempt questions across ${resolvedSubsections.join(', ')}.`
          : 'Note: Attempt all questions from this section.'),
      ...(resolvedSubsections.length > 0 ? { subsections: resolvedSubsections } : {}),
      questions: starterQuestions,
    };

    updatePaper({
      ...paper,
      sections: [...paper.sections, newSection],
      updatedAt: new Date().toISOString(),
    });
    setActiveSectionId(newSection.id);
    if (resolvedSubsections.length > 0) {
      showNotification(
        `Added ${newSection.name} with ${resolvedSubsections.length} sub-section containers.`
      );
    }
  };

  // Drag and drop reordering
  const handleReorderQuestions = (
    sectionId: string,
    fromIndex: number,
    toIndex: number
  ) => {
    const updatedSections = paper.sections.map((sec) => {
      if (sec.id !== sectionId) return sec;
      const questions = [...sec.questions];
      const [movedQuestion] = questions.splice(fromIndex, 1);
      questions.splice(toIndex, 0, movedQuestion);
      return { ...sec, questions };
    });

    updatePaper(
      {
        ...paper,
        sections: updatedSections,
        updatedAt: new Date().toISOString(),
      },
      { forceSnapshot: true }
    );
  };

  // Add question (supports targeting a specific Prose / Poem / Grammar container)
  const handleAddQuestion = (
    sectionId: string,
    type: QuestionType,
    targetSubsection?: string
  ) => {
    const targetSection = paper.sections.find((s) => s.id === sectionId);
    if (!targetSection) return;

    const nextNumber = nextQuestionNumber(targetSection.questions);
    const resolvedSubsection =
      targetSubsection !== undefined
        ? targetSubsection.trim() || undefined
        : targetSection.questions[targetSection.questions.length - 1]?.subsection;

    const ts = createLocalId('q');
    const newQuestion: Question = {
      id: ts,
      number: nextNumber,
      type,
      text:
        type === 'mcq'
          ? 'Enter your new multiple choice question here:'
          : type === 'short'
          ? resolvedSubsection
            ? `Enter ${resolvedSubsection} short question here:`
            : 'Explain the following concept with brief examples:'
          : 'Discuss the following topic in detail with analytical proofs:',
      marks: type === 'mcq' ? 1 : type === 'short' ? 4 : 8,
      ...(resolvedSubsection ? { subsection: resolvedSubsection } : {}),
      optionColumns: 2,
      ...(type === 'mcq'
        ? {
            options: [
              { id: `opt-a-${ts}`, label: '(a)', text: 'Option A' },
              { id: `opt-b-${ts}`, label: '(b)', text: 'Option B' },
              { id: `opt-c-${ts}`, label: '(c)', text: 'Option C' },
              { id: `opt-d-${ts}`, label: '(d)', text: 'Option D' },
            ],
          }
        : {}),
    };

    const updatedSections = paper.sections.map((sec) => {
      if (sec.id !== sectionId) return sec;
      const nextQuestions = [...sec.questions];
      if (resolvedSubsection) {
        // Insert right after the last question belonging to the same sub-section container
        let lastMatchIdx = -1;
        nextQuestions.forEach((q, idx) => {
          if ((q.subsection || '').trim() === resolvedSubsection) {
            lastMatchIdx = idx;
          }
        });
        if (lastMatchIdx >= 0) {
          nextQuestions.splice(lastMatchIdx + 1, 0, newQuestion);
        } else {
          nextQuestions.push(newQuestion);
        }
      } else {
        nextQuestions.push(newQuestion);
      }

      const nextSubsections =
        resolvedSubsection && sec.subsections && !sec.subsections.includes(resolvedSubsection)
          ? [...sec.subsections, resolvedSubsection]
          : sec.subsections;

      return refreshSectionMarksBadge({
        ...sec,
        ...(nextSubsections ? { subsections: nextSubsections } : {}),
        questions: nextQuestions,
      });
    });

    updatePaper({
      ...paper,
      sections: updatedSections,
      updatedAt: new Date().toISOString(),
    });
  };

  // Mass Import Questions via JSON
  const handleImportMassQuestions = (
    importedQuestions: Question[],
    mode: 'append' | 'replace'
  ) => {
    const currentSectionId =
      activeSectionId === 'header'
        ? paper.sections[0]?.id || 'section-a'
        : activeSectionId;

    const targetSection = paper.sections.find((s) => s.id === currentSectionId);
    if (!targetSection) return;
    const importBatchId = createLocalId('import');
    const uniqueImportedQuestions = importedQuestions.map((question, index) => ({
      ...question,
      id: `${importBatchId}-${index}`,
      ...(mode === 'append'
        ? { number: nextQuestionNumber(targetSection.questions, index) }
        : {}),
      ...(question.options
        ? {
            options: question.options.map((option, optionIndex) => ({
              ...option,
              id: `${importBatchId}-${index}-option-${optionIndex}`,
            })),
          }
        : {}),
    }));

    const updatedSections = paper.sections.map((sec) => {
      if (sec.id !== currentSectionId) return sec;
      const combined =
        mode === 'append' ? [...sec.questions, ...uniqueImportedQuestions] : uniqueImportedQuestions;
      return refreshSectionMarksBadge({
        ...sec,
        questions: combined,
      });
    });

    updatePaper({
      ...paper,
      sections: updatedSections,
      updatedAt: new Date().toISOString(),
    });

    showNotification(
      `Imported ${importedQuestions.length} questions into ${targetSection.name}!`
    );
  };

  // Universal Bulk Import All Sections & Questions
  const handleApplyUniversalBulkPaper = (updatedPaper: ExamPaper) => {
    updatePaper(updatedPaper);
    if (
      updatedPaper.sections.length > 0 &&
      !updatedPaper.sections.some((s) => s.id === activeSectionId)
    ) {
      setActiveSectionId(updatedPaper.sections[0].id);
    }
    const totalQ = updatedPaper.sections.reduce((acc, s) => acc + s.questions.length, 0);
    showNotification(
      `Successfully imported ${updatedPaper.sections.length} sections (${totalQ} questions) into active paper!`
    );
  };

  // Update question
  const handleUpdateQuestion = (
    sectionId: string,
    questionId: string,
    updates: Partial<Question>
  ) => {
    const updatedSections = paper.sections.map((sec) => {
      if (sec.id !== sectionId) return sec;
      const questions = sec.questions.map((q) =>
        q.id === questionId ? { ...q, ...updates } : q
      );
      return refreshSectionMarksBadge({ ...sec, questions });
    });

    updatePaper({
      ...paper,
      sections: updatedSections,
      updatedAt: new Date().toISOString(),
    });
  };

  // Delete question
  const handleDeleteQuestion = (sectionId: string, questionId: string) => {
    const updatedSections = paper.sections.map((sec) => {
      if (sec.id !== sectionId) return sec;
      return refreshSectionMarksBadge({
        ...sec,
        questions: sec.questions.filter((q) => q.id !== questionId),
      });
    });

    updatePaper({
      ...paper,
      sections: updatedSections,
      updatedAt: new Date().toISOString(),
    });
  };

  // Duplicate question (assigns clean numbering & fresh unique MCQ option IDs)
  const handleDuplicateQuestion = (sectionId: string, questionId: string) => {
    const targetSection = paper.sections.find((s) => s.id === sectionId);
    if (!targetSection) return;

    const qIndex = targetSection.questions.findIndex((q) => q.id === questionId);
    if (qIndex < 0) return;
    const source = targetSection.questions[qIndex];

    const ts = createLocalId('duplicate');
    const cloned = JSON.parse(JSON.stringify(source)) as Question;
    const isLast = qIndex === targetSection.questions.length - 1;
    const cleanNum = isLast
      ? `${qIndex + 2}.`
      : `${source.number.replace(/\.$/, '')}a.`;

    const duplicate: Question = {
      ...cloned,
      id: ts,
      number: cleanNum,
      ...(cloned.options
        ? {
            options: cloned.options.map((opt, idx) => ({
              ...opt,
              id: `opt-dup-${ts}-${idx}`,
            })),
          }
        : {}),
    };

    const newQuestions = [...targetSection.questions];
    newQuestions.splice(qIndex + 1, 0, duplicate);

    const updatedSections = paper.sections.map((sec) =>
      sec.id === sectionId
        ? refreshSectionMarksBadge({ ...sec, questions: newQuestions })
        : sec
    );

    updatePaper({
      ...paper,
      sections: updatedSections,
      updatedAt: new Date().toISOString(),
    });
  };

  // Renumber questions
  const handleRenumberQuestions = (
    sectionId: string,
    style: 'roman' | 'decimal' | 'alpha'
  ) => {
    const roman = [
      'i.',
      'ii.',
      'iii.',
      'iv.',
      'v.',
      'vi.',
      'vii.',
      'viii.',
      'ix.',
      'x.',
      'xi.',
      'xii.',
      'xiii.',
      'xiv.',
      'xv.',
      'xvi.',
    ];
    const alpha = ['a.', 'b.', 'c.', 'd.', 'e.', 'f.', 'g.', 'h.', 'i.', 'j.', 'k.', 'l.'];

    const updatedSections = paper.sections.map((sec) => {
      if (sec.id !== sectionId) return sec;
      const questions = sec.questions.map((q, idx) => {
        let newNum = `${idx + 1}.`;
        if (style === 'roman') {
          newNum = roman[idx] || `${idx + 1}.`;
        } else if (style === 'alpha') {
          newNum = alpha[idx] || `${idx + 1}.`;
        }
        return { ...q, number: newNum };
      });
      return { ...sec, questions };
    });

    updatePaper(
      {
        ...paper,
        sections: updatedSections,
        updatedAt: new Date().toISOString(),
      },
      { forceSnapshot: true }
    );
  };

  // Reset to default
  const handleResetDefault = () => {
    if (window.confirm('Reset exam paper to the default intermediate template?')) {
      const freshDefault = clonePaperForEditing(DEFAULT_EXAM_PAPER);
      freshDefault.id = DEFAULT_EXAM_PAPER.id;
      updatePaper(freshDefault, { forceSnapshot: true });
      setActiveSectionId(freshDefault.sections[0]?.id || 'header');
      showNotification('Reset to original default template!');
    }
  };

  // Select Subject Template
  const handleSelectTemplate = (templatePaper: ExamPaper) => {
    const cloned = clonePaperForEditing(templatePaper);
    setActivePatternSeed(null);
    updatePaper(cloned, { forceSnapshot: true });
    setActiveSectionId(cloned.sections[0]?.id || 'header');
    setViewMode('workspace');
    showNotification(
      `Loaded template: ${cloned.header.subjectTitle || cloned.title}`,
      'success',
      4500,
      {
        label: 'Deliver / Share',
        onClick: () => openShareHub(cloned),
      }
    );
  };

  // New Blank Paper
  const handleNewBlankPaper = () => {
    setActivePatternSeed(null);
    const now = Date.now();
    const newPaper: ExamPaper = {
      id: 'paper-' + now,
      title: 'New Examination Paper',
      header: {
        examinationTitle: 'ANNUAL EXAMINATION 2026',
        examinationMonth: 'EXAMINATION MONTH: DEC-26',
        groupName: 'GENERAL GROUP',
        subjectTitle: 'SUBJECT: NEW SUBJECT',
        date: new Date().toISOString().split('T')[0],
        duration: '3 Hours',
        maxMarks: '100',
        showDividerLine: true,
        generalInstructions: ['Read all questions carefully before attempting.'],
      },
      settings: {
        paperSize: 'a4',
        fontFamily: 'times',
        fontSize: 'base',
        showMarksBadges: true,
        mcqColumns: 2,
        showGeneralInstructions: true,
        showSectionInstructions: true,
        showEndOfPaper: true,
        showQuestionMarks: true,
        showDividerMarker: true,
      },
      sections: [
        {
          id: 'sec-a-' + now,
          name: 'SECTION "A"',
          subtitle: '(OBJECTIVE / MCQs)',
          marksBadge: '20 Marks',
          instruction: 'Choose the correct option:',
          questions: [
            {
              id: 'q-mcq-init-' + now,
              number: 'i.',
              type: 'mcq',
              text: 'Sample question statement:',
              marks: 1,
              optionColumns: 2,
              options: [
                { id: `opt-1-${now}`, label: '(a)', text: 'Option A' },
                { id: `opt-2-${now}`, label: '(b)', text: 'Option B' },
                { id: `opt-3-${now}`, label: '(c)', text: 'Option C' },
                { id: `opt-4-${now}`, label: '(d)', text: 'Option D' },
              ],
            },
          ],
        },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    resetDocument(newPaper);
    setActiveSectionId(newPaper.sections[0].id);
    setViewMode('workspace');
    showNotification('Created new exam paper!', 'success', 4500, {
      label: 'Deliver / Share',
      onClick: () => openShareHub(newPaper),
    });
  };

  // Save to Firebase Database & Local Library, then offer post-save delivery options
  const handleSaveToLibrary = async () => {
    setIsSavingDb(true);
    savePaperToLibrary(paper);
    try {
      await saveExamPaperToFirestore(paper);
      showNotification(
        'Paper saved to Firebase Database & Library!',
        'success',
        6000,
        {
          label: 'Email / Drive Share',
          onClick: () => openShareHub(paper),
        }
      );
    } catch (e: any) {
      console.warn('Firestore notice:', e);
      showNotification(
        'Saved to local library (Sign in for cloud sync)',
        'success',
        6000,
        {
          label: 'Email / Drive Share',
          onClick: () => openShareHub(paper),
        }
      );
    } finally {
      setIsSavingDb(false);
    }
  };

  // Add questions picked in the Builder into the active paper.
  const handleAddQuestionsFromBank = (questions: Question[], label: string) => {
    if (questions.length === 0) return;

    const merged = mergeQuestionsIntoPaper(paper, questions);
    updatePaper(merged, { forceSnapshot: true });

    showNotification(
      `Added ${questions.length} question${questions.length === 1 ? '' : 's'} from ${label} to the paper.`,
      'success',
      5000,
      {
        label: 'Deliver / Share',
        onClick: () => openShareHub(merged),
      }
    );
  };

  // Replace paper questions when reselecting from Question Bank / BuilderMode
  const handleReplaceQuestionsInPaper = (questions: Question[], label: string) => {
    if (questions.length === 0) return;

    const updated = replaceQuestionsInPaper(paper, questions, activePatternSeed);
    updatePaper(updated, { forceSnapshot: true });
    setActiveSectionId(updated.sections[0]?.id || 'header');
    setBuilderCameFromPreview(false);
    setViewMode('workspace');

    showNotification(
      `Updated paper with ${questions.length} question${questions.length === 1 ? '' : 's'} from ${label}.`,
      'success',
      5000,
      {
        label: 'Deliver / Share',
        onClick: () => openShareHub(updated),
      }
    );
  };

  // Export to Word
  const handleExportWord = async () => {
    showNotification('Generating Word document (.docx)...', 'loading', 0);
    try {
      const filename = await exportPaperToWord(paper);
      showNotification(`Downloaded Word file: ${filename}`);
    } catch (e: any) {
      console.error(e);
      showNotification(`Word export failed: ${e.message}`, 'error', 5000);
    }
  };

  // Download PDF file
  const handleDownloadPDF = async () => {
    showNotification('Rendering crisp PDF document...', 'loading', 0);
    try {
      await downloadPaperAsPDF(paper);
      showNotification('PDF file downloaded successfully!');
    } catch (e: any) {
      console.error(e);
      printPaperDirect();
      showNotification('Opened print preview for PDF saving.');
    }
  };

  // Print dialog
  const handlePrintPDF = () => {
    printPaperDirect();
  };

  const activeSectionObj =
    paper.sections.find((s) => s.id === activeSectionId) || paper.sections[0];

  const handleSwitchMode = (mode: AppMode) => {
    if (mode === 'past-papers') setViewMode('past-papers');
    else if (mode === 'auto') setViewMode('auto');
    else if (mode === 'builder') {
      setBuilderCameFromPreview(viewMode === 'workspace');
      setViewMode('builder');
    } else {
      setBuilderCameFromPreview(false);
      setViewMode('workspace');
    }
  };

  const handleOpenExactPastPaper = (pastPaper: PastPaperRecord) => {
    const cloned = clonePaperForEditing(pastPaper.paper);
    setActivePatternSeed(null);
    resetDocument(cloned);
    setActiveSectionId(cloned.sections[0]?.id || 'header');
    setViewMode('workspace');
    showNotification(`Opened ${pastPaper.title} in the Editor.`);
  };

  const activeDrivePaper = driveModalConfig.targetPaper || paper;
  const activeGmailPaper = gmailModalConfig.targetPaper || paper;

  return (
    <>
      {/* Global Toast Notification Banner (Visible across Dashboard, Builder, and Workspace) */}
      {bannerMessage && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-[60] max-w-md px-4 py-2 rounded-xl text-xs font-medium shadow-2xl flex items-center gap-2.5 border bg-white border-neutral-300 text-neutral-900 dark:bg-neutral-900 dark:border-neutral-700 dark:text-white animate-in fade-in slide-in-from-top-2 duration-150 no-print">
          {bannerMessage.type === 'loading' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-neutral-900 dark:text-white shrink-0" />
          ) : bannerMessage.type === 'error' ? (
            <AlertCircle className="w-3.5 h-3.5 text-neutral-900 dark:text-white shrink-0" />
          ) : (
            <Check className="w-3.5 h-3.5 text-neutral-900 dark:text-white shrink-0" />
          )}
          <span className="truncate">{bannerMessage.text}</span>
          {bannerMessage.actionLabel && bannerMessage.onAction && (
            <button
              type="button"
              onClick={() => {
                const action = bannerMessage.onAction;
                setBannerMessage(null);
                action?.();
              }}
              className="px-2.5 py-1 bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 font-semibold rounded-md text-[11px] flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Share2 className="w-3 h-3" />
              <span>{bannerMessage.actionLabel}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white p-0.5 shrink-0 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Primary View Surface */}
      {viewMode === 'dashboard' ? (
        <div className="h-screen w-screen overflow-y-auto bg-[#F8F9FA] text-[#171717] dark:bg-black dark:text-white">
          <Dashboard
            currentPaper={paper}
            theme={theme}
            onToggleTheme={toggleTheme}
            onOpenPaper={(selected) => {
              resetDocument(selected);
              setActiveSectionId(selected.sections[0]?.id || 'header');
              setViewMode('workspace');
            }}
            onNewBlankPaper={handleNewBlankPaper}
            onOpenBuilder={() => setViewMode('builder')}
            onOpenAutoBlueprint={() => setViewMode('auto')}
            onOpenPastPapers={() => setViewMode('past-papers')}
            onViewPastPaper={(pp) => setViewerPastPaper(pp)}
            onUsePastPaperPattern={(pp) => setPatternModalPastPaper(pp)}
            onOpenTemplatesModal={() => setIsTemplateModalOpen(true)}
            onOpenGoogleDrive={() => openDriveForPaper(paper)}
            onOpenShareForPaper={(target) => openShareHub(target)}
            onOpenGmailScheduled={() =>
              openGmailForPaper(paper, {
                initialTab: 'scheduled',
              })
            }
            pendingScheduledCount={pendingScheduledCount}
            onSubjectAdded={(newPaper, template, openWorkspace) => {
              const qCount = newPaper.sections.reduce(
                (a, s) => a + s.questions.length,
                0
              );
              if (!openWorkspace) {
                openShareHub(newPaper);
              }
              showNotification(
                `Subject "${template.name}" added with ${qCount} questions!`,
                'success',
                5500,
                openWorkspace
                  ? {
                      label: 'Deliver / Share',
                      onClick: () => openShareHub(newPaper),
                    }
                  : undefined
              );
            }}
          />
        </div>
      ) : viewMode === 'past-papers' ? (
        <PastPapersView
          currentPaper={paper}
          theme={theme}
          onToggleTheme={toggleTheme}
          onSwitchMode={handleSwitchMode}
          onOpenDashboard={() => setViewMode('dashboard')}
          onViewPastPaper={(pp) => setViewerPastPaper(pp)}
          onOpenExactPastPaper={handleOpenExactPastPaper}
          onUsePatternDifferentQuestions={(pp) => setPatternModalPastPaper(pp)}
        />
      ) : viewMode === 'auto' ? (
        <AutoBlueprintMode
          currentPaper={paper}
          theme={theme}
          onToggleTheme={toggleTheme}
          patternSeed={activePatternSeed}
          onClearPatternSeed={() => setActivePatternSeed(null)}
          onSwitchMode={handleSwitchMode}
          onOpenDashboard={() => setViewMode('dashboard')}
          onApplyPaperToEditor={(updatedPaper, meta) => {
            updatePaper(updatedPaper, { forceSnapshot: true });
            setActiveSectionId(updatedPaper.sections[0]?.id || 'header');
            setBuilderCameFromPreview(false);
            setViewMode('workspace');
            showNotification(
              `${meta.mode === 'replace' ? 'Loaded' : 'Appended'} ${meta.count} ${
                meta.engine === 'ai' ? 'AI-selected' : 'weighted'
              } questions into the Editor.`,
              'success',
              5000,
              {
                label: 'Deliver / Share',
                onClick: () => openShareHub(updatedPaper),
              }
            );
          }}
        />
      ) : viewMode === 'builder' ? (
        <BuilderMode
          currentPaper={paper}
          theme={theme}
          onToggleTheme={toggleTheme}
          patternSeed={activePatternSeed}
          onApplyPatternSeed={(seed) => setActivePatternSeed(seed)}
          onClearPatternSeed={() => setActivePatternSeed(null)}
          onOpenPastPaperWizard={(pp) => setPatternModalPastPaper(pp)}
          preferSyncFromPaper={builderCameFromPreview}
          onAddQuestionsToPaper={handleAddQuestionsFromBank}
          onReplacePaperWithQuestions={handleReplaceQuestionsInPaper}
          onOpenEditor={() => {
            setBuilderCameFromPreview(false);
            setViewMode('workspace');
          }}
          onOpenAIRefiner={() => setIsAIRefinerOpen(true)}
          onOpenDashboard={() => setViewMode('dashboard')}
          onSwitchMode={handleSwitchMode}
          onOpenShareModal={() => openShareHub(paper)}
        />
      ) : (
        <div className="h-screen w-screen overflow-hidden flex flex-col bg-neutral-50 text-neutral-900 dark:bg-black dark:text-white select-none">
          {/* Top Bar with Icon Tools */}
          <HeaderNav
            paper={paper}
            theme={theme}
            onToggleTheme={toggleTheme}
            activeMode="editor"
            onSwitchMode={handleSwitchMode}
            activeSectionId={activeSectionId}
            onSelectSection={setActiveSectionId}
            onAddSection={handleAddSection}
            onDeleteSection={handleDeleteSection}
            onOpenAddSectionModal={handleOpenAddSectionModal}
            onOpenCopySectionModal={() =>
              handleOpenCopySectionModal({
                targetSectionId: activeSectionObj?.id,
              })
            }
            onOpenDashboard={() => setViewMode('dashboard')}
            onOpenTemplates={() => setIsTemplateModalOpen(true)}
            onOpenPastPapers={() => setViewMode('past-papers')}
            onOpenSettings={() => setIsSettingsModalOpen(true)}
            onOpenExportModal={() => setIsExportModalOpen(true)}
            onOpenGoogleDocs={() => setIsGoogleDocsModalOpen(true)}
            onOpenGoogleDrive={() => openDriveForPaper(paper)}
            onOpenGmail={() => openGmailForPaper(paper)}
            onExportWord={handleExportWord}
            onDownloadPDF={handleDownloadPDF}
            onPrintPDF={handlePrintPDF}
            onResetDefault={handleResetDefault}
            onSaveToLibrary={handleSaveToLibrary}
            isSavingDatabase={isSavingDb}
            pendingScheduledCount={pendingScheduledCount}
            onOpenShareModal={() => openShareHub(paper)}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onOpenUniversalBulkJson={() => setIsUniversalBulkJsonOpen(true)}
          />

          {/* Mobile Switcher */}
          <div className="md:hidden flex border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black px-3 py-1.5 gap-2 no-print shrink-0">
            <button
              onClick={() => setMobileViewTab('editor')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
                mobileViewTab === 'editor'
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-black'
                  : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400'
              }`}
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Editor</span>
            </button>
            <button
              onClick={() => setMobileViewTab('preview')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
                mobileViewTab === 'preview'
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-black'
                  : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-900 dark:text-neutral-400'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Paper Preview</span>
            </button>
          </div>

          {/* Main Split-Screen Workspace */}
          <main className="flex-1 flex overflow-hidden min-h-0">
            {/* Left Column: Editor (Independent Scroll Container) */}
            <div
              className={`w-full md:w-5/12 lg:w-4/12 h-full overflow-hidden flex flex-col border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black no-print ${
                mobileViewTab === 'preview' ? 'hidden md:flex' : 'flex'
              }`}
            >
              <EditorPanel
                paper={paper}
                activeSectionId={activeSectionId}
                onSelectSection={setActiveSectionId}
                onUpdateHeader={handleUpdateHeader}
                onUpdateSection={handleUpdateSection}
                onDeleteSection={handleDeleteSection}
                onDuplicateSection={handleDuplicateSection}
                onMoveSection={handleMoveSection}
                onClearSectionQuestions={handleClearSectionQuestions}
                onDeleteSubsectionWithQuestions={handleDeleteSubsectionWithQuestions}
                onCopyOrMoveQuestionToSection={handleCopyOrMoveQuestionToSection}
                onOpenAddSectionModal={handleOpenAddSectionModal}
                onOpenCopySectionModal={handleOpenCopySectionModal}
                onReorderQuestions={handleReorderQuestions}
                onAddQuestion={handleAddQuestion}
                onUpdateQuestion={handleUpdateQuestion}
                onDeleteQuestion={handleDeleteQuestion}
                onDuplicateQuestion={handleDuplicateQuestion}
                onRenumberQuestions={handleRenumberQuestions}
                excludedQuestionTexts={activePatternSeed?.excludedQuestionTexts || []}
                onOpenMassJson={() => setIsMassJsonModalOpen(true)}
                onOpenUniversalBulkJson={() => setIsUniversalBulkJsonOpen(true)}
              />
            </div>

            {/* Right Column: Live Paper Preview (Independent Scroll Container) */}
            <div
              className={`flex-1 h-full overflow-hidden flex flex-col ${
                mobileViewTab === 'editor' ? 'hidden md:flex' : 'flex'
              }`}
            >
              <PaperPreview
                paper={paper}
                onPrint={handlePrintPDF}
                onUpdatePaper={updatePaper}
                onOpenAIRefiner={() => setIsAIRefinerOpen(true)}
                onBackToQuestionBank={() => {
                  setBuilderCameFromPreview(true);
                  setViewMode('builder');
                }}
              />
            </div>
          </main>

          {/* Workspace-Only Modals */}
          <SettingsModal
            isOpen={isSettingsModalOpen}
            onClose={() => setIsSettingsModalOpen(false)}
            settings={paper.settings}
            onUpdateSettings={handleUpdateSettings}
          />

          <GoogleDocsModal
            isOpen={isGoogleDocsModalOpen}
            onClose={() => setIsGoogleDocsModalOpen(false)}
            paper={paper}
          />

          <ExportModal
            isOpen={isExportModalOpen}
            onClose={() => setIsExportModalOpen(false)}
            paper={paper}
            onOpenGoogleDocs={() => setIsGoogleDocsModalOpen(true)}
            onOpenGoogleDrive={() => openDriveForPaper(paper)}
            onOpenGmail={() => openGmailForPaper(paper)}
          />

          <MassJsonModal
            isOpen={isMassJsonModalOpen}
            onClose={() => setIsMassJsonModalOpen(false)}
            section={activeSectionObj}
            onImportQuestions={handleImportMassQuestions}
          />

          <UniversalBulkJsonModal
            isOpen={isUniversalBulkJsonOpen}
            onClose={() => setIsUniversalBulkJsonOpen(false)}
            currentPaper={paper}
            activeSectionId={activeSectionId}
            onApplyFullPaper={handleApplyUniversalBulkPaper}
          />

          <CopySectionContentModal
            isOpen={copySectionModalConfig.isOpen}
            onClose={() => setCopySectionModalConfig({ isOpen: false })}
            currentPaper={paper}
            initialTargetSectionId={copySectionModalConfig.targetSectionId}
            initialSourceSectionId={copySectionModalConfig.sourceSectionId}
            initialSourceSubsection={copySectionModalConfig.sourceSubsection}
            onApply={handleApplyCopySectionContent}
          />
        </div>
      )}

      {/* Shared Modals Available Across Dashboard, Builder, and Workspace */}
      <TemplateModal
        isOpen={isTemplateModalOpen}
        onClose={() => setIsTemplateModalOpen(false)}
        currentPaper={paper}
        onSelectTemplate={handleSelectTemplate}
      />

      <GoogleDriveModal
        isOpen={isGoogleDriveModalOpen}
        onClose={() => setIsGoogleDriveModalOpen(false)}
        paper={activeDrivePaper}
        allowSaveCurrentPaper={true}
        initialFormat={driveModalConfig.initialFormat}
        autoOpenShareAfterSave={driveModalConfig.autoOpenShareAfterSave}
        onLoadPaperFromDrive={(loadedPaper, filename) => {
          resetDocument(loadedPaper);
          setActiveSectionId(loadedPaper.sections[0]?.id || 'header');
          setViewMode('workspace');
          showNotification(`Opened "${filename}" from Google Drive!`);
        }}
        onEmailShareLink={({ shareLink, recipientEmail }) => {
          setIsGoogleDriveModalOpen(false);
          openGmailForPaper(activeDrivePaper, {
            initialTo: recipientEmail || '',
            initialDriveShareLink: shareLink,
            initialTab: 'compose',
            initialDeliveryMode: 'now',
          });
        }}
      />

      <GmailModal
        isOpen={isGmailModalOpen}
        onClose={() => setIsGmailModalOpen(false)}
        paper={activeGmailPaper}
        initialTo={gmailModalConfig.initialTo}
        initialDriveShareLink={gmailModalConfig.initialDriveShareLink}
        initialTab={gmailModalConfig.initialTab}
        initialDeliveryMode={gmailModalConfig.initialDeliveryMode}
        onScheduledListChanged={refreshPendingScheduledCount}
      />

      <PaperShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        paper={shareTargetPaper || paper}
        onEmailNow={(target) =>
          openGmailForPaper(target, {
            initialTab: 'compose',
            initialDeliveryMode: 'now',
          })
        }
        onScheduleEmail={(target) =>
          openGmailForPaper(target, {
            initialTab: 'compose',
            initialDeliveryMode: 'schedule',
          })
        }
        onUploadAndShareDrive={(target) =>
          openDriveForPaper(target, {
            initialFormat: 'pdf',
            autoOpenShareAfterSave: true,
          })
        }
        onOpenInEditor={
          viewMode !== 'workspace'
            ? (target) => {
                resetDocument(target);
                setActiveSectionId(target.sections[0]?.id || 'header');
                setViewMode('workspace');
              }
            : undefined
        }
      />

      <PastPaperViewerModal
        isOpen={Boolean(viewerPastPaper)}
        onClose={() => setViewerPastPaper(null)}
        pastPaper={viewerPastPaper}
        onOpenExactInEditor={handleOpenExactPastPaper}
        onUsePatternWithDifferentQuestions={(pp) => setPatternModalPastPaper(pp)}
      />

      <PastPaperPatternModal
        isOpen={Boolean(patternModalPastPaper)}
        onClose={() => setPatternModalPastPaper(null)}
        pastPaper={patternModalPastPaper}
        onApplyGeneratedPaper={(generatedPaper, meta) => {
          updatePaper(generatedPaper, { forceSnapshot: true });
          setActivePatternSeed(meta.seed);
          setActiveSectionId(generatedPaper.sections[0]?.id || 'header');
          setBuilderCameFromPreview(false);
          setViewMode('workspace');
          const modeLabel =
            meta.engine === 'ai-db'
              ? 'AI selected from your DB'
              : meta.engine === 'ai'
              ? 'AI crafted'
              : meta.engine === 'manual'
              ? 'Manually selected'
              : 'Question Bank';
          showNotification(
            `Generated paper using ${meta.sourceTitle} pattern (${modeLabel})!`,
            'success',
            5500,
            {
              label: 'Deliver / Share',
              onClick: () => openShareHub(generatedPaper),
            }
          );
        }}
        onCustomizeInAutoBlueprint={(seed) => {
          setActivePatternSeed(seed);
          setViewMode('auto');
        }}
        onOpenManualBuilderWithSeed={(seed) => {
          setActivePatternSeed(seed);
          setBuilderCameFromPreview(false);
          setViewMode('builder');
        }}
      />

      <AIPaperRefinerModal
        isOpen={isAIRefinerOpen}
        onClose={() => setIsAIRefinerOpen(false)}
        paper={paper}
        patternSeed={activePatternSeed}
        onApplyRefinedPaper={(updatedPaper, summary) => {
          updatePaper(updatedPaper, { forceSnapshot: true });
          setActiveSectionId(updatedPaper.sections[0]?.id || 'header');
          showNotification(summary, 'success', 5500, {
            label: 'Deliver / Share',
            onClick: () => openShareHub(updatedPaper),
          });
        }}
        onSwitchToQuestionBank={() => {
          setIsAIRefinerOpen(false);
          setBuilderCameFromPreview(true);
          setViewMode('builder');
        }}
      />

      {isAddSectionModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 no-print"
          onClick={() => setIsAddSectionModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-white shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider">Add New Section</h3>
                <p className="text-[11px] text-neutral-500">
                  Configure section details and optional English sub-section containers
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddSectionModalOpen(false)}
                className="p-1 text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                aria-label="Close Add Section modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-medium text-neutral-500 mb-1">
                    Section Title
                  </label>
                  <input
                    type="text"
                    value={addSecName}
                    onChange={(e) => setAddSecName(e.target.value)}
                    placeholder='SECTION "B"'
                    className="w-full bg-neutral-50 dark:bg-black border border-neutral-300 dark:border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:outline-hidden focus:border-neutral-900 dark:focus:border-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-medium text-neutral-500 mb-1">
                    Subtitle
                  </label>
                  <input
                    type="text"
                    value={addSecSubtitle}
                    onChange={(e) => setAddSecSubtitle(e.target.value)}
                    placeholder="(SHORT ANSWER QUESTIONS)"
                    className="w-full bg-neutral-50 dark:bg-black border border-neutral-300 dark:border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-neutral-900 dark:focus:border-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-medium text-neutral-500 mb-1">
                  Section Instruction
                </label>
                <input
                  type="text"
                  value={addSecInstruction}
                  onChange={(e) => setAddSecInstruction(e.target.value)}
                  className="w-full bg-neutral-50 dark:bg-black border border-neutral-300 dark:border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-neutral-900 dark:focus:border-white"
                />
              </div>

              {/* English Prose / Poem / Grammar Split Toggle */}
              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-black p-3 space-y-2.5">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addSecSplitEnglish}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setAddSecSplitEnglish(next);
                      if (next) {
                        setAddSecSubsections([...ENGLISH_SECTION_B_SUBSECTIONS]);
                        if (addSecSubtitle === '(ADDITIONAL QUESTIONS)') {
                          setAddSecSubtitle('(SHORT ANSWER QUESTIONS)');
                        }
                        if (
                          addSecInstruction ===
                          'Note: Attempt all questions from this section.'
                        ) {
                          setAddSecInstruction(
                            'Q2. Attempt TEN part-questions in all from Sub-Section I (Prose), Sub-Section II (Poem), and Sub-Section III (Grammar).'
                          );
                        }
                      } else {
                        setAddSecSubsections([]);
                      }
                    }}
                    className="mt-0.5 w-3.5 h-3.5 accent-neutral-900 dark:accent-white cursor-pointer"
                  />
                  <div>
                    <div className="text-xs font-semibold text-neutral-900 dark:text-white">
                      Split Section B into Prose, Poem &amp; Grammar containers
                    </div>
                    <div className="text-[10px] text-neutral-500">
                      Creates Sub-Section I (Prose), Sub-Section II (Poem), and Sub-Section III (Grammar) in the editor
                    </div>
                  </div>
                </label>

                {addSecSubsections.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {addSecSubsections.map((sub) => (
                      <span
                        key={sub}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-[10px] font-medium"
                      >
                        <span>{sub}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setAddSecSubsections((prev) => prev.filter((item) => item !== sub))
                          }
                          className="text-neutral-400 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={addSecNewSubInput}
                    onChange={(e) => setAddSecNewSubInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const val = addSecNewSubInput.trim();
                        if (val && !addSecSubsections.includes(val)) {
                          setAddSecSubsections((prev) => [...prev, val]);
                          setAddSecNewSubInput('');
                        }
                      }
                    }}
                    placeholder="Add custom sub-section (e.g. Sub-Section IV (Drama))"
                    className="flex-1 bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-800 rounded-lg px-2.5 py-1 text-[11px] focus:outline-hidden focus:border-neutral-900 dark:focus:border-white"
                  />
                  <button
                    type="button"
                    disabled={!addSecNewSubInput.trim()}
                    onClick={() => {
                      const val = addSecNewSubInput.trim();
                      if (val && !addSecSubsections.includes(val)) {
                        setAddSecSubsections((prev) => [...prev, val]);
                        setAddSecNewSubInput('');
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg border border-neutral-300 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-[11px] font-medium disabled:opacity-40 cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>

            <div className="px-4 py-3 border-t border-neutral-200 dark:border-neutral-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAddSectionModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-800 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  handleAddSection({
                    name: addSecName,
                    subtitle: addSecSubtitle,
                    instruction: addSecInstruction,
                    splitIntoEnglishSectionB: addSecSplitEnglish,
                    subsections: addSecSubsections,
                  });
                  setIsAddSectionModalOpen(false);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 text-xs font-semibold cursor-pointer"
              >
                Create Section
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
