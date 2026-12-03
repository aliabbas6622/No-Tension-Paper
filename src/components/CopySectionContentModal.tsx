import React, { useEffect, useMemo, useState } from 'react';
import { ExamPaper, ExamSection, Question } from '../types/exam';
import {
  BUILT_IN_TEMPLATES,
  getAllSavedPapers,
  getCustomTemplates,
} from '../data/subjectTemplates';
import { getAllPastPapers } from '../data/pastPapers';
import {
  Check,
  Files,
  FolderPlus,
  Layers,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';

export interface CopySectionApplyPayload {
  sourceSection: ExamSection;
  selectedQuestions: Question[];
  destination: 'existing' | 'new-section';
  targetSectionId?: string;
  mode: 'append' | 'replace';
  targetSubsection?: string;
  keepOriginalSubsections: boolean;
  copySectionMetadata: boolean;
  newSectionName?: string;
}

interface SourcePaperOption {
  key: string;
  group: 'Current' | 'Saved Papers' | 'Templates' | 'Past Papers';
  label: string;
  paper: ExamPaper;
}

interface CopySectionContentModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPaper: ExamPaper;
  initialTargetSectionId?: string;
  initialSourceSectionId?: string;
  initialSourceSubsection?: string;
  onApply: (payload: CopySectionApplyPayload) => void;
}

export const CopySectionContentModal: React.FC<CopySectionContentModalProps> = ({
  isOpen,
  onClose,
  currentPaper,
  initialTargetSectionId,
  initialSourceSectionId,
  initialSourceSubsection,
  onApply,
}) => {
  const sourcePapers: SourcePaperOption[] = useMemo(() => {
    const list: SourcePaperOption[] = [
      {
        key: 'current',
        group: 'Current',
        label: `Current Paper: ${currentPaper.header.subjectTitle.replace(/^SUBJECT:\s*/i, '') || currentPaper.title}`,
        paper: currentPaper,
      },
    ];

    const seenIds = new Set<string>([currentPaper.id]);

    getAllSavedPapers().forEach((saved) => {
      if (!saved?.sections?.length) return;
      if (seenIds.has(saved.id)) return;
      seenIds.add(saved.id);
      list.push({
        key: `saved:${saved.id}`,
        group: 'Saved Papers',
        label: saved.title || saved.header.subjectTitle || 'Saved Paper',
        paper: saved,
      });
    });

    [...BUILT_IN_TEMPLATES, ...getCustomTemplates()].forEach((tpl) => {
      if (!tpl?.paper?.sections?.length) return;
      list.push({
        key: `tpl:${tpl.id}`,
        group: 'Templates',
        label: tpl.name,
        paper: tpl.paper,
      });
    });

    getAllPastPapers().forEach((pp) => {
      if (!pp?.paper?.sections?.length) return;
      list.push({
        key: `past:${pp.id}`,
        group: 'Past Papers',
        label: pp.title,
        paper: pp.paper,
      });
    });

    return list;
  }, [currentPaper, isOpen]);

  const [sourcePaperKey, setSourcePaperKey] = useState<string>('current');
  const [sourceSectionId, setSourceSectionId] = useState<string>('');
  const [subsectionFilter, setSubsectionFilter] = useState<string>('all');
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<Set<string>>(new Set());

  const [destination, setDestination] = useState<'existing' | 'new-section'>('existing');
  const [targetSectionId, setTargetSectionId] = useState<string>('');
  const [mode, setMode] = useState<'append' | 'replace'>('append');
  const [targetSubsectionMode, setTargetSubsectionMode] = useState<'preserve' | 'none' | string>(
    'preserve'
  );
  const [copySectionMetadata, setCopySectionMetadata] = useState<boolean>(false);
  const [newSectionName, setNewSectionName] = useState<string>('');

  // Initialize selections whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setSourcePaperKey('current');

    const resolvedTargetId =
      initialTargetSectionId && currentPaper.sections.some((s) => s.id === initialTargetSectionId)
        ? initialTargetSectionId
        : currentPaper.sections[0]?.id || '';
    setTargetSectionId(resolvedTargetId);

    const resolvedSourceId =
      initialSourceSectionId && currentPaper.sections.some((s) => s.id === initialSourceSectionId)
        ? initialSourceSectionId
        : currentPaper.sections.find((s) => s.id !== resolvedTargetId)?.id ||
          currentPaper.sections[0]?.id ||
          '';
    setSourceSectionId(resolvedSourceId);
    setSubsectionFilter(initialSourceSubsection || 'all');
    setDestination('existing');
    setMode('append');
    setTargetSubsectionMode('preserve');
    setCopySectionMetadata(false);

    const usedLetters = new Set(
      currentPaper.sections
        .map((s) => {
          const match = s.name.match(/["']([A-Z])["']|\b([A-Z])$/i);
          return (match?.[1] || match?.[2] || '').toUpperCase();
        })
        .filter(Boolean)
    );
    const nextLetter =
      ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].find((l) => !usedLetters.has(l)) ||
      `${currentPaper.sections.length + 1}`;
    setNewSectionName(`SECTION "${nextLetter}"`);
  }, [
    isOpen,
    currentPaper,
    initialTargetSectionId,
    initialSourceSectionId,
    initialSourceSubsection,
  ]);

  const activeSourcePaper = useMemo(
    () => sourcePapers.find((p) => p.key === sourcePaperKey)?.paper || currentPaper,
    [sourcePapers, sourcePaperKey, currentPaper]
  );

  const activeSourceSection = useMemo(
    () =>
      activeSourcePaper.sections.find((s) => s.id === sourceSectionId) ||
      activeSourcePaper.sections[0],
    [activeSourcePaper, sourceSectionId]
  );

  // Reset section & sub-section filter when source paper changes
  useEffect(() => {
    if (!isOpen) return;
    if (!activeSourcePaper.sections.some((s) => s.id === sourceSectionId)) {
      setSourceSectionId(activeSourcePaper.sections[0]?.id || '');
      setSubsectionFilter('all');
    }
  }, [isOpen, activeSourcePaper, sourceSectionId]);

  const sourceSubsections = useMemo(() => {
    if (!activeSourceSection) return [];
    return Array.from(
      new Set([
        ...(activeSourceSection.subsections || []).map((s) => s.trim()).filter(Boolean),
        ...activeSourceSection.questions
          .map((q) => (q.subsection || '').trim())
          .filter(Boolean),
      ])
    );
  }, [activeSourceSection]);

  const filteredSourceQuestions = useMemo(() => {
    if (!activeSourceSection) return [];
    if (subsectionFilter === 'all') return activeSourceSection.questions;
    return activeSourceSection.questions.filter(
      (q) => (q.subsection || '').trim() === subsectionFilter
    );
  }, [activeSourceSection, subsectionFilter]);

  // Auto-select all visible source questions when source section or filter changes
  useEffect(() => {
    if (!isOpen) return;
    setSelectedQuestionIds(new Set(filteredSourceQuestions.map((q) => q.id)));
  }, [isOpen, filteredSourceQuestions]);

  const targetSectionObj = useMemo(
    () => currentPaper.sections.find((s) => s.id === targetSectionId) || currentPaper.sections[0],
    [currentPaper.sections, targetSectionId]
  );

  const targetSubsections = useMemo(() => {
    if (!targetSectionObj) return [];
    return Array.from(
      new Set([
        ...(targetSectionObj.subsections || []).map((s) => s.trim()).filter(Boolean),
        ...targetSectionObj.questions.map((q) => (q.subsection || '').trim()).filter(Boolean),
      ])
    );
  }, [targetSectionObj]);

  if (!isOpen || !activeSourceSection) return null;

  const selectedQuestions = filteredSourceQuestions.filter((q) => selectedQuestionIds.has(q.id));

  const toggleQuestion = (id: string) => {
    setSelectedQuestionIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirm = () => {
    if (selectedQuestions.length === 0) return;
    onApply({
      sourceSection: activeSourceSection,
      selectedQuestions,
      destination,
      targetSectionId: destination === 'existing' ? targetSectionObj?.id : undefined,
      mode,
      targetSubsection:
        targetSubsectionMode === 'preserve' || targetSubsectionMode === 'none'
          ? undefined
          : targetSubsectionMode,
      keepOriginalSubsections: targetSubsectionMode === 'preserve',
      copySectionMetadata,
      newSectionName: newSectionName.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 no-print"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-neutral-900 dark:text-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <Files className="w-4 h-4 text-neutral-700 dark:text-neutral-300" />
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider">
                Copy Section / Questions Content
              </h3>
              <p className="text-[11px] text-neutral-500">
                Copy questions or whole sections between sections or from any saved paper, template, or past paper
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
            aria-label="Close copy modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* Step 1: Source Paper & Section */}
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-black p-3 space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              1. Copy From (Source)
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-medium text-neutral-500 mb-1">
                  Source Paper / Template
                </label>
                <select
                  value={sourcePaperKey}
                  onChange={(e) => {
                    setSourcePaperKey(e.target.value);
                    setSubsectionFilter('all');
                  }}
                  className="w-full bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-neutral-900 dark:focus:border-white"
                >
                  {(['Current', 'Saved Papers', 'Templates', 'Past Papers'] as const).map(
                    (groupName) => {
                      const items = sourcePapers.filter((p) => p.group === groupName);
                      if (items.length === 0) return null;
                      return (
                        <optgroup key={groupName} label={groupName}>
                          {items.map((item) => (
                            <option key={item.key} value={item.key}>
                              {item.label}
                            </option>
                          ))}
                        </optgroup>
                      );
                    }
                  )}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-medium text-neutral-500 mb-1">
                  Source Section
                </label>
                <select
                  value={activeSourceSection.id}
                  onChange={(e) => {
                    setSourceSectionId(e.target.value);
                    setSubsectionFilter('all');
                  }}
                  className="w-full bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:outline-hidden focus:border-neutral-900 dark:focus:border-white"
                >
                  {activeSourcePaper.sections.map((sec) => (
                    <option key={sec.id} value={sec.id}>
                      {sec.name} {sec.subtitle} ({sec.questions.length} Qs)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {sourceSubsections.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] text-neutral-500 mr-1">Filter Sub-Section:</span>
                <button
                  type="button"
                  onClick={() => setSubsectionFilter('all')}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-medium border cursor-pointer ${
                    subsectionFilter === 'all'
                      ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-black dark:border-white'
                      : 'bg-white dark:bg-neutral-950 text-neutral-600 dark:text-neutral-300 border-neutral-300 dark:border-neutral-800'
                  }`}
                >
                  All ({activeSourceSection.questions.length})
                </button>
                {sourceSubsections.map((sub) => {
                  const cnt = activeSourceSection.questions.filter(
                    (q) => (q.subsection || '').trim() === sub
                  ).length;
                  return (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setSubsectionFilter(sub)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-medium border cursor-pointer ${
                        subsectionFilter === sub
                          ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-black dark:border-white'
                          : 'bg-white dark:bg-neutral-950 text-neutral-600 dark:text-neutral-300 border-neutral-300 dark:border-neutral-800'
                      }`}
                    >
                      {sub} ({cnt})
                    </button>
                  );
                })}
              </div>
            )}

            {/* Question Checklist */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-medium text-neutral-500">
                  Select Questions to Copy ({selectedQuestions.length} of{' '}
                  {filteredSourceQuestions.length})
                </span>
                <div className="flex items-center gap-2 text-[10px]">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedQuestionIds(new Set(filteredSourceQuestions.map((q) => q.id)))
                    }
                    className="underline text-neutral-700 dark:text-neutral-300 cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedQuestionIds(new Set())}
                    className="underline text-neutral-500 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="max-h-44 overflow-y-auto rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 divide-y divide-neutral-100 dark:divide-neutral-900">
                {filteredSourceQuestions.length === 0 ? (
                  <div className="p-3 text-center text-[11px] text-neutral-500">
                    No questions found in this source section.
                  </div>
                ) : (
                  filteredSourceQuestions.map((q) => {
                    const checked = selectedQuestionIds.has(q.id);
                    return (
                      <label
                        key={q.id}
                        className="flex items-start gap-2.5 px-2.5 py-2 hover:bg-neutral-50 dark:hover:bg-neutral-900/70 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleQuestion(q.id)}
                          className="mt-0.5 w-3.5 h-3.5 accent-neutral-900 dark:accent-white cursor-pointer shrink-0"
                        />
                        <span className="font-mono text-[10px] font-bold text-neutral-500 w-6 shrink-0">
                          {q.number}
                        </span>
                        <span className="flex-1 text-[11px] text-neutral-800 dark:text-neutral-200 line-clamp-2">
                          {q.text}
                        </span>
                        {q.subsection && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-neutral-600 dark:text-neutral-400 shrink-0">
                            {q.subsection.replace(/^Sub-Section\s+[IVX]+\s*/i, '')}
                          </span>
                        )}
                        <span className="text-[9px] font-mono text-neutral-500 shrink-0">
                          {q.marks || 1}M
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Step 2: Destination */}
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-black p-3 space-y-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              2. Copy Into (Destination in Current Paper)
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDestination('existing')}
                className={`px-3 py-2 rounded-lg border text-left flex items-center gap-2 transition cursor-pointer ${
                  destination === 'existing'
                    ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-black dark:border-white'
                    : 'bg-white dark:bg-neutral-950 border-neutral-300 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                }`}
              >
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <div>
                  <div className="text-[11px] font-semibold">Existing Section</div>
                  <div className="text-[10px] opacity-75">Append or replace questions</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setDestination('new-section')}
                className={`px-3 py-2 rounded-lg border text-left flex items-center gap-2 transition cursor-pointer ${
                  destination === 'new-section'
                    ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-black dark:border-white'
                    : 'bg-white dark:bg-neutral-950 border-neutral-300 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                }`}
              >
                <FolderPlus className="w-3.5 h-3.5 shrink-0" />
                <div>
                  <div className="text-[11px] font-semibold">Create New Section</div>
                  <div className="text-[10px] opacity-75">Add as a cloned section</div>
                </div>
              </button>
            </div>

            {destination === 'existing' ? (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-medium text-neutral-500 mb-1">
                      Target Section
                    </label>
                    <select
                      value={targetSectionObj?.id || ''}
                      onChange={(e) => setTargetSectionId(e.target.value)}
                      className="w-full bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:outline-hidden focus:border-neutral-900 dark:focus:border-white"
                    >
                      {currentPaper.sections.map((sec) => (
                        <option key={sec.id} value={sec.id}>
                          {sec.name} {sec.subtitle} ({sec.questions.length} Qs)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-medium text-neutral-500 mb-1">
                      Target Sub-Section Container
                    </label>
                    <select
                      value={targetSubsectionMode}
                      onChange={(e) => setTargetSubsectionMode(e.target.value)}
                      className="w-full bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs focus:outline-hidden focus:border-neutral-900 dark:focus:border-white"
                    >
                      <option value="preserve">Keep original sub-sections</option>
                      <option value="none">No sub-section (flat list)</option>
                      {targetSubsections.map((sub) => (
                        <option key={sub} value={sub}>
                          Assign to: {sub}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('append')}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer ${
                      mode === 'append'
                        ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-black dark:border-white'
                        : 'bg-white dark:bg-neutral-950 border-neutral-300 dark:border-neutral-800'
                    }`}
                  >
                    <Plus className="w-3 h-3" />
                    <span>Append to Target Section</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('replace')}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer ${
                      mode === 'replace'
                        ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-white dark:text-black dark:border-white'
                        : 'bg-white dark:bg-neutral-950 border-neutral-300 dark:border-neutral-800'
                    }`}
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Replace Target Questions</span>
                  </button>
                </div>

                <label className="flex items-center gap-2 text-[11px] text-neutral-700 dark:text-neutral-300 cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={copySectionMetadata}
                    onChange={(e) => setCopySectionMetadata(e.target.checked)}
                    className="w-3.5 h-3.5 accent-neutral-900 dark:accent-white cursor-pointer"
                  />
                  <span>Also copy source subtitle &amp; instruction note</span>
                </label>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-medium text-neutral-500 mb-1">
                    New Section Title
                  </label>
                  <input
                    type="text"
                    value={newSectionName}
                    onChange={(e) => setNewSectionName(e.target.value)}
                    placeholder='SECTION "D"'
                    className="w-full bg-white dark:bg-neutral-950 border border-neutral-300 dark:border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs font-semibold focus:outline-hidden focus:border-neutral-900 dark:focus:border-white"
                  />
                </div>
                <div className="flex items-end">
                  <div className="text-[11px] text-neutral-500 pb-1.5">
                    Creates a new section carrying {activeSourceSection.subtitle || 'copied content'}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2 shrink-0 bg-neutral-50/70 dark:bg-neutral-950">
          <span className="text-[11px] text-neutral-500">
            {selectedQuestions.length} question{selectedQuestions.length === 1 ? '' : 's'} ready to copy
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={selectedQuestions.length === 0}
              onClick={handleConfirm}
              className="px-3.5 py-1.5 rounded-lg bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>
                {destination === 'new-section'
                  ? `Create Section (${selectedQuestions.length} Qs)`
                  : mode === 'replace'
                  ? `Replace with ${selectedQuestions.length} Qs`
                  : `Copy ${selectedQuestions.length} Qs`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
