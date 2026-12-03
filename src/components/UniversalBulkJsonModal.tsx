import React, { useState, useMemo } from 'react';
import {
  ExamPaper,
  ExamSection,
  Question,
  QuestionType,
  MCQOption,
} from '../types/exam';
import {
  X,
  Copy,
  Check,
  Code2,
  FileDown,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  FileText,
  Layers,
  ArrowRight,
} from 'lucide-react';

interface UniversalBulkJsonModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPaper: ExamPaper;
  activeSectionId?: string;
  onApplyFullPaper: (updatedPaper: ExamPaper) => void;
}

export const SAMPLE_FULL_PAPER_JSON = JSON.stringify(
  {
    title: 'Computer Science Paper I — Model Paper 2026',
    header: {
      institutionName: 'BOARD OF INTERMEDIATE EDUCATION, KARACHI',
      examinationTitle: 'INTERMEDIATE EXAMINATION',
      examinationMonth: 'Model Paper 2026',
      groupName: 'According to New Book',
      subjectTitle: 'COMPUTER SCIENCE PAPER - I',
      paperCode: 'CS-XI-2026',
      date: '2026',
      duration: '2 hours 40 minutes',
      maxMarks: '75',
    },
    sections: [
      {
        name: "SECTION 'A'",
        subtitle: '(MULTIPLE CHOICE QUESTIONS) – (M.C.Qs.)',
        marksBadge: 'Marks : 15',
        instruction: 'Choose the correct answer for each from the given options:',
        questions: [
          {
            number: '1)',
            type: 'mcq',
            text: 'A digital signal has:',
            marks: 1,
            optionColumns: 4,
            options: [
              { label: 'A)', text: 'Infinite values' },
              { label: 'B)', text: 'Only two values' },
              { label: 'C)', text: 'Three values' },
              { label: 'D)', text: 'Ten values' },
            ],
            answerKey: 'B) Only two values',
          },
          {
            number: '2)',
            type: 'mcq',
            text: 'This OSI layer is responsible for routing packets between networks:',
            marks: 1,
            optionColumns: 4,
            options: [
              { label: 'A)', text: 'Physical' },
              { label: 'B)', text: 'Data link' },
              { label: 'C)', text: 'Network' },
              { label: 'D)', text: 'Transport' },
            ],
            answerKey: 'C) Network',
          },
        ],
      },
      {
        name: "SECTION 'B'",
        subtitle: '(SHORT-ANSWER QUESTIONS)',
        marksBadge: 'Marks: 30',
        instruction: 'Note: Answer All part questions from this section. All part questions carry equal marks.',
        questions: [
          {
            number: 'i)',
            type: 'short',
            text: 'What is discrete and continuous quantity? Give one example of each.\n\nOR\n\nWrite a program in Python that print multiplication table of a given number.',
            marks: 3,
          },
          {
            number: 'ii)',
            type: 'short',
            text: 'How many types of error occurred in Python programming? Write names.\n\nOR\n\nWrite a program that compute and print the area of a triangle. [area = 1/2 base * Height]',
            marks: 3,
          },
        ],
      },
      {
        name: "SECTION 'C'",
        subtitle: '(DETAILED-ANSWER QUESTIONS)',
        marksBadge: 'Marks: 30',
        instruction: 'Note: Answer any Three questions from this section. All questions carry equal marks.',
        questions: [
          {
            number: '3.',
            type: 'detailed',
            text: 'Explain any five Logic Gates with Truth Table, Boolean expression and Logic diagram.\n\nOR\n\nDescribe any two searching algorithm. Which is the best for large data sets? Explain your answer.',
            marks: 10,
          },
          {
            number: '4.',
            type: 'detailed',
            text: 'Explain software development life cycle (SDLC) with diagram.',
            marks: 10,
          },
        ],
      },
    ],
  },
  null,
  2
);

export const SAMPLE_SECTION_KEYED_JSON = JSON.stringify(
  {
    sectionA: [
      {
        number: '1)',
        type: 'mcq',
        text: 'Standard indentation in Python is:',
        marks: 1,
        options: [
          { label: 'A)', text: '2 spaces' },
          { label: 'B)', text: '4 spaces' },
          { label: 'C)', text: '6 spaces' },
          { label: 'D)', text: '8 spaces' },
        ],
      },
    ],
    sectionB: [
      {
        number: 'i)',
        type: 'short',
        text: 'What is the difference between for loop and a while loop in Python?',
        marks: 3,
      },
    ],
    sectionC: [
      {
        number: '5.',
        type: 'detailed',
        text: 'Explain Python Data Types (int, float, str, bool) with examples.',
        marks: 10,
      },
    ],
  },
  null,
  2
);

type ParsedPayload =
  | { kind: 'full_paper'; paper: ExamPaper; summary: string }
  | { kind: 'sections'; sections: ExamSection[]; summary: string }
  | { kind: 'questions'; questions: Question[]; summary: string };

export const UniversalBulkJsonModal: React.FC<UniversalBulkJsonModalProps> = ({
  isOpen,
  onClose,
  currentPaper,
  activeSectionId,
  onApplyFullPaper,
}) => {
  const [activeTab, setActiveTab] = useState<'import' | 'export' | 'samples'>('import');
  const [jsonInput, setJsonInput] = useState('');
  const [importTargetMode, setImportTargetMode] = useState<'replace_paper' | 'merge_sections' | 'active_section'>('replace_paper');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [parsedPayload, setParsedPayload] = useState<ParsedPayload | null>(null);
  const [copiedExport, setCopiedExport] = useState(false);
  const [copiedSampleFull, setCopiedSampleFull] = useState(false);
  const [copiedSampleKeyed, setCopiedSampleKeyed] = useState(false);

  // Export current paper JSON
  const currentPaperExportJson = useMemo(() => {
    const cleanPaper = {
      title: currentPaper.title,
      classGrade: currentPaper.classGrade,
      subjectCategory: currentPaper.subjectCategory,
      header: currentPaper.header,
      sections: currentPaper.sections.map((sec) => ({
        name: sec.name,
        subtitle: sec.subtitle,
        marksBadge: sec.marksBadge,
        instruction: sec.instruction,
        subsections: sec.subsections,
        questions: sec.questions.map((q) => ({
          number: q.number,
          type: q.type,
          ...(q.subsection ? { subsection: q.subsection } : {}),
          text: q.text,
          marks: q.marks,
          ...(q.type === 'mcq' && q.options
            ? {
                options: q.options.map((opt) => ({
                  label: opt.label,
                  text: opt.text,
                })),
                optionColumns: q.optionColumns || 2,
              }
            : {}),
          ...(q.answerKey ? { answerKey: q.answerKey } : {}),
        })),
      })),
    };
    return JSON.stringify(cleanPaper, null, 2);
  }, [currentPaper]);

  if (!isOpen) return null;

  // Question sanitizer & builder helper
  const parseQuestionItem = (item: any, index: number, defaultSub?: string): Question => {
    const resolvedText = item.text || item.question || '';
    if (!resolvedText || typeof resolvedText !== 'string') {
      throw new Error(`Question at index ${index} is missing a text string.`);
    }

    let rawType = String(item.type || 'short').toLowerCase();
    let qType: QuestionType = 'short';
    if (rawType.includes('mcq') || rawType.includes('choice') || (item.options && item.options.length > 0)) {
      qType = 'mcq';
    } else if (rawType.includes('detailed') || rawType.includes('long') || rawType.includes('essay')) {
      qType = 'detailed';
    } else if (rawType.includes('blank')) {
      qType = 'fill_blank';
    } else if (rawType.includes('true') || rawType.includes('false')) {
      qType = 'true_false';
    }

    let opts: MCQOption[] | undefined = undefined;
    if (qType === 'mcq') {
      if (Array.isArray(item.options) && item.options.length > 0) {
        opts = item.options.map((opt: any, optIdx: number) => {
          const defaultLabels = ['A)', 'B)', 'C)', 'D)', 'E)', 'F)'];
          const optId = `opt-${Date.now()}-${index}-${optIdx}`;
          if (typeof opt === 'string') {
            const match = opt.trim().match(/^\s*([A-Za-z0-9]+[.)]|\([A-Za-z0-9]+\))\s*(.*)$/);
            if (match) {
              const label = match[1].endsWith(')') ? match[1] : `${match[1]})`;
              return { id: optId, label, text: match[2].trim() };
            }
            return { id: optId, label: defaultLabels[optIdx] || `(${optIdx + 1})`, text: opt.trim() };
          }
          return {
            id: optId,
            label: opt.label || defaultLabels[optIdx] || `(${optIdx + 1})`,
            text: String(opt.text || ''),
          };
        });
      } else {
        opts = [
          { id: `opt-a-${Date.now()}-${index}`, label: 'A)', text: 'Option A' },
          { id: `opt-b-${Date.now()}-${index}`, label: 'B)', text: 'Option B' },
          { id: `opt-c-${Date.now()}-${index}`, label: 'C)', text: 'Option C' },
          { id: `opt-d-${Date.now()}-${index}`, label: 'D)', text: 'Option D' },
        ];
      }
    }

    const marks = Number(item.marks) || (qType === 'mcq' ? 1 : qType === 'short' ? 3 : 10);

    return {
      id: `q-bulk-${Date.now()}-${index}-${Math.random().toString(36).substring(2, 5)}`,
      number: item.number || `${index + 1}.`,
      type: qType,
      text: resolvedText.trim(),
      marks,
      subsection: item.subsection || defaultSub,
      optionColumns: item.optionColumns === 4 ? 4 : 2,
      options: opts,
      answerKey: item.answerKey || item.answer,
    };
  };

  // Section parser helper
  const parseSectionItem = (sec: any, secIndex: number): ExamSection => {
    const secLetter = String.fromCharCode(65 + secIndex);
    const secName = sec.name || `SECTION '${secLetter}'`;
    const secSubtitle = sec.subtitle || (secIndex === 0 ? '(MULTIPLE CHOICE QUESTIONS)' : secIndex === 1 ? '(SHORT-ANSWER QUESTIONS)' : '(DETAILED-ANSWER QUESTIONS)');
    const secBadge = sec.marksBadge || `${sec.questions?.length ? sec.questions.length * (secIndex === 0 ? 1 : secIndex === 1 ? 3 : 10) : 0} Marks`;
    const secInstruction = sec.instruction || 'Answer all questions according to instructions.';

    const rawQuestions: any[] = Array.isArray(sec.questions) ? sec.questions : [];
    const parsedQuestions = rawQuestions.map((q, qIdx) => parseQuestionItem(q, qIdx));

    return {
      id: `sec-bulk-${Date.now()}-${secIndex}`,
      name: secName,
      subtitle: secSubtitle,
      marksBadge: secBadge,
      instruction: secInstruction,
      subsections: Array.isArray(sec.subsections) ? sec.subsections : undefined,
      questions: parsedQuestions,
    };
  };

  // Live validator & parser
  const validateJson = (input: string) => {
    if (!input.trim()) {
      setValidationError(null);
      setParsedPayload(null);
      return;
    }

    try {
      // Clean comment syntax or loose formatting
      const sanitized = input
        .replace(/^\s*\/\/[^\n\r]*$/gm, '')
        .replace(/<--[^\n\r]*/g, '')
        .trim();

      const parsed = JSON.parse(sanitized);

      // Case 1: Full ExamPaper JSON
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.sections)) {
        const sections = parsed.sections.map((sec: any, idx: number) => parseSectionItem(sec, idx));
        const totalQuestions = sections.reduce((acc: number, s: ExamSection) => acc + s.questions.length, 0);

        const fullPaper: ExamPaper = {
          id: `paper-bulk-${Date.now()}`,
          title: parsed.title || currentPaper.title || 'Imported Examination Paper',
          classGrade: parsed.classGrade || currentPaper.classGrade || 'Class 11',
          subjectCategory: parsed.subjectCategory || currentPaper.subjectCategory || 'General',
          header: {
            ...currentPaper.header,
            ...(parsed.header || {}),
          },
          settings: {
            ...currentPaper.settings,
            ...(parsed.settings || {}),
          },
          sections,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        setValidationError(null);
        setParsedPayload({
          kind: 'full_paper',
          paper: fullPaper,
          summary: `Complete Exam Paper detected: ${sections.length} Sections, ${totalQuestions} Total Questions.`,
        });
        return;
      }

      // Case 2: Multi-Section Object e.g. { sectionA: [...], sectionB: [...] }
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const keys = Object.keys(parsed);
        const sectionKeys = keys.filter(
          (k) =>
            Array.isArray(parsed[k]) &&
            (k.toLowerCase().startsWith('section') || k.toLowerCase().startsWith('sec') || k.toLowerCase().startsWith('part'))
        );

        if (sectionKeys.length > 0) {
          const sections: ExamSection[] = sectionKeys.map((key, idx) => {
            const letter = key.replace(/[^a-zA-Z]/g, '').slice(-1).toUpperCase() || String.fromCharCode(65 + idx);
            const questions: Question[] = parsed[key].map((q: any, qIdx: number) => parseQuestionItem(q, qIdx));
            const isMcq = questions.some((q: Question) => q.type === 'mcq');
            const isDetailed = questions.some((q: Question) => q.type === 'detailed');

            return {
              id: `sec-bulk-${Date.now()}-${idx}`,
              name: `SECTION '${letter}'`,
              subtitle: isMcq
                ? '(MULTIPLE CHOICE QUESTIONS)'
                : isDetailed
                ? '(DETAILED-ANSWER QUESTIONS)'
                : '(SHORT-ANSWER QUESTIONS)',
              marksBadge: `${questions.reduce((a: number, q: Question) => a + (q.marks || 0), 0)} Marks`,
              instruction: `Answer questions from Section ${letter}.`,
              questions,
            };
          });

          const totalQuestions = sections.reduce((acc, s) => acc + s.questions.length, 0);

          setValidationError(null);
          setParsedPayload({
            kind: 'sections',
            sections,
            summary: `Multi-Section JSON detected: ${sections.length} Sections (${sectionKeys.join(', ')}), ${totalQuestions} Total Questions.`,
          });
          return;
        }

        // Case 3: Curriculum Answers JSON e.g. { curriculum_answers: [ { unit: "...", sections: [...] } ] }
        if (Array.isArray(parsed.curriculum_answers)) {
          const collectedQuestions: Question[] = [];
          parsed.curriculum_answers.forEach((unit: any) => {
            if (Array.isArray(unit.sections)) {
              unit.sections.forEach((sec: any) => {
                if (Array.isArray(sec.questions)) {
                  sec.questions.forEach((q: any, qIdx: number) => {
                    collectedQuestions.push(parseQuestionItem(q, qIdx, unit.unit));
                  });
                }
              });
            }
          });

          if (collectedQuestions.length > 0) {
            setValidationError(null);
            setParsedPayload({
              kind: 'questions',
              questions: collectedQuestions,
              summary: `Curriculum Answers detected: ${collectedQuestions.length} questions across units.`,
            });
            return;
          }
        }
      }

      // Case 4: Plain Array of Questions e.g. [ { text: "...", type: "mcq" } ]
      if (Array.isArray(parsed)) {
        // Check if array of sections or array of questions
        const isArrayOfSections = parsed.length > 0 && parsed[0].questions && Array.isArray(parsed[0].questions);

        if (isArrayOfSections) {
          const sections = parsed.map((sec: any, idx: number) => parseSectionItem(sec, idx));
          const totalQuestions = sections.reduce((acc, s) => acc + s.questions.length, 0);

          setValidationError(null);
          setParsedPayload({
            kind: 'sections',
            sections,
            summary: `Array of Sections detected: ${sections.length} Sections, ${totalQuestions} Total Questions.`,
          });
          return;
        }

        // Standard questions array
        const questions = parsed.map((q: any, qIdx: number) => parseQuestionItem(q, qIdx));
        setValidationError(null);
        setParsedPayload({
          kind: 'questions',
          questions,
          summary: `Questions Array detected: ${questions.length} questions parsed.`,
        });
        return;
      }

      throw new Error('Unrecognized format. Please provide a full paper JSON, multi-section object { "sectionA": [...] }, or question array.');
    } catch (err: any) {
      setValidationError(err.message || 'Invalid JSON syntax');
      setParsedPayload(null);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setJsonInput(val);
    validateJson(val);
  };

  const handleApplyImport = () => {
    if (!parsedPayload) return;

    if (parsedPayload.kind === 'full_paper') {
      if (importTargetMode === 'replace_paper') {
        onApplyFullPaper(parsedPayload.paper);
      } else {
        // Merge sections into current paper
        const updatedSections = [...currentPaper.sections];
        parsedPayload.paper.sections.forEach((newSec) => {
          const existingIdx = updatedSections.findIndex(
            (s) => s.name.trim().toLowerCase() === newSec.name.trim().toLowerCase()
          );
          if (existingIdx >= 0) {
            updatedSections[existingIdx] = newSec;
          } else {
            updatedSections.push(newSec);
          }
        });
        onApplyFullPaper({
          ...currentPaper,
          sections: updatedSections,
          updatedAt: new Date().toISOString(),
        });
      }
    } else if (parsedPayload.kind === 'sections') {
      if (importTargetMode === 'replace_paper') {
        onApplyFullPaper({
          ...currentPaper,
          sections: parsedPayload.sections,
          updatedAt: new Date().toISOString(),
        });
      } else {
        const updatedSections = [...currentPaper.sections];
        parsedPayload.sections.forEach((newSec) => {
          const existingIdx = updatedSections.findIndex(
            (s) => s.name.trim().toLowerCase() === newSec.name.trim().toLowerCase()
          );
          if (existingIdx >= 0) {
            updatedSections[existingIdx] = newSec;
          } else {
            updatedSections.push(newSec);
          }
        });
        onApplyFullPaper({
          ...currentPaper,
          sections: updatedSections,
          updatedAt: new Date().toISOString(),
        });
      }
    } else if (parsedPayload.kind === 'questions') {
      // Append or replace into active section or create a new section
      const targetSecId = activeSectionId || currentPaper.sections[0]?.id;
      const updatedSections = currentPaper.sections.map((sec) => {
        if (sec.id === targetSecId) {
          return {
            ...sec,
            questions:
              importTargetMode === 'replace_paper'
                ? parsedPayload.questions
                : [...sec.questions, ...parsedPayload.questions],
          };
        }
        return sec;
      });
      onApplyFullPaper({
        ...currentPaper,
        sections: updatedSections,
        updatedAt: new Date().toISOString(),
      });
    }

    onClose();
  };

  const handleCopyExport = () => {
    navigator.clipboard.writeText(currentPaperExportJson);
    setCopiedExport(true);
    setTimeout(() => setCopiedExport(false), 2000);
  };

  const handleDownloadExport = () => {
    const blob = new Blob([currentPaperExportJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${currentPaper.title.replace(/[^a-zA-Z0-9]/g, '_')}_all_sections.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleUseSampleFull = () => {
    setJsonInput(SAMPLE_FULL_PAPER_JSON);
    validateJson(SAMPLE_FULL_PAPER_JSON);
    setActiveTab('import');
  };

  const handleUseSampleKeyed = () => {
    setJsonInput(SAMPLE_SECTION_KEYED_JSON);
    validateJson(SAMPLE_SECTION_KEYED_JSON);
    setActiveTab('import');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/85 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-neutral-900 dark:text-white">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 flex items-center justify-center font-bold shadow-xs">
              <Code2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base flex items-center gap-2">
                <span>Universal Bulk JSON Importer</span>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-neutral-200 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200">
                  All Subjects &amp; Sections
                </span>
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                Directly import all sections and questions into the active editor canvas
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white p-1.5 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Controls */}
        <div className="px-6 pt-3 flex items-center justify-between border-b border-neutral-200 dark:border-neutral-800 pb-3 bg-white dark:bg-neutral-950">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('import')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'import'
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                  : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-900'
              }`}
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Import JSON</span>
            </button>
            <button
              onClick={() => setActiveTab('export')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'export'
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                  : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Export All Sections ({currentPaper.sections.reduce((a, s) => a + s.questions.length, 0)})</span>
            </button>
            <button
              onClick={() => setActiveTab('samples')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === 'samples'
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
                  : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Sample Schemas</span>
            </button>
          </div>

          {activeTab === 'import' && (
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400 font-medium mr-1">
                Target Action:
              </span>
              <button
                onClick={() => setImportTargetMode('replace_paper')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition cursor-pointer ${
                  importTargetMode === 'replace_paper'
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold'
                    : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-300'
                }`}
              >
                Replace Active Paper
              </button>
              <button
                onClick={() => setImportTargetMode('merge_sections')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition cursor-pointer ${
                  importTargetMode === 'merge_sections'
                    ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-bold'
                    : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-300'
                }`}
              >
                Merge / Update Sections
              </button>
            </div>
          )}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {activeTab === 'import' && (
            <div className="space-y-4">
              {/* Quick sample bar */}
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 text-xs">
                <span className="text-neutral-600 dark:text-neutral-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-neutral-800 dark:text-neutral-200" />
                  <span>Need an example to paste? Choose a template:</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleUseSampleFull}
                    className="px-2.5 py-1 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200 rounded font-medium text-[11px] border border-neutral-300 dark:border-neutral-700 cursor-pointer"
                  >
                    Complete 3-Section Paper
                  </button>
                  <button
                    onClick={handleUseSampleKeyed}
                    className="px-2.5 py-1 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200 rounded font-medium text-[11px] border border-neutral-300 dark:border-neutral-700 cursor-pointer"
                  >
                    Section-Keyed JSON
                  </button>
                </div>
              </div>

              {/* Textarea */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-semibold text-neutral-800 dark:text-neutral-200">
                    Paste Any Subject or Multi-Section JSON:
                  </label>
                  {parsedPayload && (
                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{parsedPayload.summary}</span>
                    </span>
                  )}
                </div>
                <textarea
                  rows={10}
                  value={jsonInput}
                  onChange={handleInputChange}
                  placeholder={`{\n  "title": "Computer Science Paper 2026",\n  "header": { "maxMarks": "75" },\n  "sections": [\n    {\n      "name": "SECTION 'A'",\n      "subtitle": "(MULTIPLE CHOICE QUESTIONS)",\n      "questions": [\n        {\n          "number": "1)",\n          "type": "mcq",\n          "text": "A digital signal has:",\n          "marks": 1,\n          "options": [\n            { "label": "A)", "text": "Infinite values" },\n            { "label": "B)", "text": "Only two values" }\n          ]\n        }\n      ]\n    },\n    {\n      "name": "SECTION 'B'",\n      "subtitle": "(SHORT-ANSWER QUESTIONS)",\n      "questions": [...]\n    }\n  ]\n}`}
                  className="w-full bg-neutral-50 dark:bg-neutral-900/50 border border-neutral-300 dark:border-neutral-800 rounded-xl p-3.5 font-mono text-xs text-neutral-900 dark:text-white placeholder-neutral-400 dark:placeholder-neutral-600 focus:outline-hidden focus:border-neutral-900 dark:focus:border-white leading-relaxed"
                />
              </div>

              {/* Error feedback */}
              {validationError && (
                <div className="p-3.5 bg-neutral-100 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-xl flex items-start gap-2.5 text-xs text-neutral-800 dark:text-neutral-200">
                  <AlertCircle className="w-4 h-4 text-neutral-900 dark:text-white shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-neutral-900 dark:text-white">Validation Issue: </span>
                    <span className="text-neutral-700 dark:text-neutral-300">{validationError}</span>
                  </div>
                </div>
              )}

              {/* Visual Breakdown of Parsed Sections */}
              {parsedPayload && (
                <div className="p-4 bg-neutral-50 dark:bg-neutral-900/40 border border-neutral-200 dark:border-neutral-800 rounded-xl space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 text-[11px] flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5" />
                      <span>Ready to Apply to Editor</span>
                    </span>
                    <span className="font-mono text-[11px] text-neutral-600 dark:text-neutral-400">
                      Mode: {importTargetMode === 'replace_paper' ? 'Complete Replace' : 'Section Merge'}
                    </span>
                  </div>

                  {parsedPayload.kind === 'full_paper' && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      {parsedPayload.paper.sections.map((sec, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-lg bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 space-y-1"
                        >
                          <div className="font-bold text-xs truncate">{sec.name}</div>
                          <div className="text-[11px] text-neutral-500 truncate">{sec.subtitle}</div>
                          <div className="flex items-center justify-between pt-1 text-[11px] font-mono border-t border-neutral-100 dark:border-neutral-800">
                            <span>{sec.questions.length} Questions</span>
                            <span className="font-semibold">{sec.marksBadge}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {parsedPayload.kind === 'sections' && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      {parsedPayload.sections.map((sec, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-lg bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 space-y-1"
                        >
                          <div className="font-bold text-xs truncate">{sec.name}</div>
                          <div className="text-[11px] text-neutral-500 truncate">{sec.subtitle}</div>
                          <div className="flex items-center justify-between pt-1 text-[11px] font-mono border-t border-neutral-100 dark:border-neutral-800">
                            <span>{sec.questions.length} Questions</span>
                            <span className="font-semibold">{sec.marksBadge}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {parsedPayload.kind === 'questions' && (
                    <div className="p-3 rounded-lg bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs">
                      <span className="font-bold">{parsedPayload.questions.length} questions</span> will be{' '}
                      {importTargetMode === 'replace_paper' ? 'replacing' : 'appended to'} your current active section.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'export' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-neutral-600 dark:text-neutral-400">
                  Full active paper (all sections and header metadata) formatted for instant re-import or sharing:
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleCopyExport}
                    className="px-3 py-1.5 bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold rounded-lg hover:opacity-90 transition flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedExport ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedExport ? 'Copied' : 'Copy All JSON'}</span>
                  </button>
                  <button
                    onClick={handleDownloadExport}
                    className="px-3 py-1.5 bg-neutral-100 border border-neutral-300 text-neutral-900 hover:bg-neutral-200 dark:bg-neutral-900 dark:border-neutral-700 dark:text-white font-medium rounded-lg transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>Download .json</span>
                  </button>
                </div>
              </div>

              <pre className="p-4 bg-neutral-50 dark:bg-neutral-900/40 border border-neutral-200 dark:border-neutral-800 rounded-xl font-mono text-xs text-neutral-800 dark:text-neutral-200 max-h-96 overflow-y-auto leading-relaxed">
                {currentPaperExportJson}
              </pre>
            </div>
          )}

          {activeTab === 'samples' && (
            <div className="space-y-6">
              {/* Sample 1: Full Paper */}
              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden bg-neutral-50 dark:bg-neutral-950">
                <div className="px-4 py-2.5 bg-neutral-100 dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-neutral-900 dark:text-white">
                      1. Complete Exam Paper JSON Schema (Recommended)
                    </span>
                    <p className="text-[11px] text-neutral-500">
                      Imports header metadata, time, max marks, and all Sections (A, B, C) at once.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(SAMPLE_FULL_PAPER_JSON);
                      setCopiedSampleFull(true);
                      setTimeout(() => setCopiedSampleFull(false), 2000);
                    }}
                    className="px-3 py-1 bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold rounded text-xs flex items-center gap-1 cursor-pointer"
                  >
                    {copiedSampleFull ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedSampleFull ? 'Copied' : 'Copy Full Schema'}</span>
                  </button>
                </div>
                <pre className="p-3 text-[11px] font-mono text-neutral-800 dark:text-neutral-300 max-h-48 overflow-y-auto leading-relaxed">
                  {SAMPLE_FULL_PAPER_JSON}
                </pre>
              </div>

              {/* Sample 2: Multi-Section Keyed */}
              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 overflow-hidden bg-neutral-50 dark:bg-neutral-950">
                <div className="px-4 py-2.5 bg-neutral-100 dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-bold text-neutral-900 dark:text-white">
                      2. Simplified Multi-Section Keyed JSON
                    </span>
                    <p className="text-[11px] text-neutral-500">
                      Quick dictionary format: &quot;sectionA&quot;, &quot;sectionB&quot;, &quot;sectionC&quot;.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(SAMPLE_SECTION_KEYED_JSON);
                      setCopiedSampleKeyed(true);
                      setTimeout(() => setCopiedSampleKeyed(false), 2000);
                    }}
                    className="px-3 py-1 bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 font-semibold rounded text-xs flex items-center gap-1 cursor-pointer"
                  >
                    {copiedSampleKeyed ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedSampleKeyed ? 'Copied' : 'Copy Keyed Schema'}</span>
                  </button>
                </div>
                <pre className="p-3 text-[11px] font-mono text-neutral-800 dark:text-neutral-300 max-h-48 overflow-y-auto leading-relaxed">
                  {SAMPLE_SECTION_KEYED_JSON}
                </pre>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900/60 flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-neutral-200 hover:bg-neutral-300 text-neutral-900 dark:bg-neutral-900 dark:text-neutral-300 text-xs font-semibold rounded-lg dark:hover:bg-neutral-800 transition cursor-pointer"
          >
            Cancel
          </button>

          {activeTab === 'import' && (
            <button
              onClick={handleApplyImport}
              disabled={!parsedPayload}
              className="px-5 py-2 bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-900 font-bold text-xs rounded-lg disabled:opacity-30 transition flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <span>Apply to Editor Canvas</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
