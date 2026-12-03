import React, { useState, useRef, useEffect } from 'react';
import { AddSectionOptions, ExamPaper } from '../types/exam';
import { AppMode, ModeSwitcher } from './ModeSwitcher';
import { AppTheme, ThemeToggleButton } from './ThemeToggleButton';
import {
  Home,
  ChevronDown,
  Plus,
  Sliders,
  Bookmark,
  Share2,
  FileDown,
  FileStack,
  Printer,
  FileText,
  RotateCcw,
  Check,
  Save,
  Cloud,
  HardDrive,
  Mail,
  Undo2,
  Redo2,
  Files,
  Trash2,
  Code2,
} from 'lucide-react';

interface HeaderNavProps {
  paper: ExamPaper;
  theme: AppTheme;
  onToggleTheme: () => void;
  activeMode?: AppMode;
  onSwitchMode?: (mode: AppMode) => void;
  activeSectionId: string;
  onSelectSection: (id: string) => void;
  onAddSection: (options?: AddSectionOptions) => void;
  onDeleteSection?: (sectionId: string) => void;
  onOpenAddSectionModal?: () => void;
  onOpenCopySectionModal?: () => void;
  onOpenDashboard: () => void;
  onOpenTemplates: () => void;
  onOpenPastPapers?: () => void;
  onOpenSettings: () => void;
  onOpenExportModal: () => void;
  onOpenGoogleDocs: () => void;
  onOpenGoogleDrive: () => void;
  onOpenGmail: () => void;
  onExportWord: () => void;
  onDownloadPDF: () => void;
  onPrintPDF: () => void;
  onResetDefault: () => void;
  onSaveToLibrary: () => void;
  isSavingDatabase?: boolean;
  pendingScheduledCount?: number;
  onOpenShareModal?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onOpenUniversalBulkJson?: () => void;
}

export const HeaderNav: React.FC<HeaderNavProps> = ({
  paper,
  theme,
  onToggleTheme,
  activeMode = 'editor',
  onSwitchMode,
  activeSectionId,
  onSelectSection,
  onAddSection,
  onDeleteSection,
  onOpenAddSectionModal,
  onOpenCopySectionModal,
  onOpenDashboard,
  onOpenTemplates,
  onOpenPastPapers,
  onOpenSettings,
  onOpenExportModal,
  onOpenGoogleDocs,
  onOpenGoogleDrive,
  onOpenGmail,
  onExportWord,
  onDownloadPDF,
  onPrintPDF,
  onResetDefault,
  onSaveToLibrary,
  isSavingDatabase,
  pendingScheduledCount = 0,
  onOpenShareModal,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onOpenUniversalBulkJson,
}) => {
  const [isSectionDropdownOpen, setIsSectionDropdownOpen] = useState(false);
  const [isExportDropdownOpen, setIsExportDropdownOpen] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const sectionRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (sectionRef.current && !sectionRef.current.contains(e.target as Node)) {
        setIsSectionDropdownOpen(false);
      }
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setIsExportDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const activeSection = paper.sections.find((s) => s.id === activeSectionId);
  const activeLabel =
    activeSectionId === 'header'
      ? 'Exam Header & Metadata'
      : activeSection
      ? `${activeSection.name} ${activeSection.subtitle}`
      : 'Select Section';

  const handleSave = () => {
    onSaveToLibrary();
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2500);
  };

  return (
    <header className="border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-black text-neutral-900 dark:text-white h-12 flex items-center justify-between px-3 sm:px-4 z-40 select-none no-print shrink-0">
      {/* Left: Home Icon & Section Dropdown (low density) */}
      <div className="flex items-center gap-2.5 min-w-0">
        {/* Home / Dashboard Icon Button with Tooltip */}
        <button
          onClick={onOpenDashboard}
          className="p-1.5 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white rounded-lg dark:hover:bg-neutral-900 transition relative group cursor-pointer"
          title="Return to Dashboard / Home"
        >
          <Home className="w-4 h-4" />
          <span className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 px-2 py-0.5 bg-neutral-900 border border-neutral-700 text-[10px] text-white rounded opacity-0 group-hover:opacity-100 pointer-events-none transition whitespace-nowrap z-50">
            Dashboard
          </span>
        </button>

        <div className="h-4 w-px bg-neutral-200 dark:bg-neutral-800" />

        {/* Builder / Editor switcher */}
        {onSwitchMode && (
          <ModeSwitcher active={activeMode} onChange={onSwitchMode} className="hidden sm:inline-flex" />
        )}

        {/* Paper Title (Compact) */}
        <div className="hidden lg:flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400 max-w-[180px] truncate">
          <span className="font-semibold text-neutral-900 dark:text-white truncate">
            {paper.header.subjectTitle.replace(/^SUBJECT:\s*/i, '') || paper.title}
          </span>
        </div>

        {/* Section Dropdown Selector (low density, clean) */}
        <div className="relative" ref={sectionRef}>
          <button
            onClick={() => setIsSectionDropdownOpen(!isSectionDropdownOpen)}
            className="flex items-center gap-2 px-2.5 py-1 bg-neutral-50 hover:bg-neutral-100 border-neutral-200 text-neutral-900 dark:bg-neutral-950 dark:hover:bg-neutral-900 border dark:border-neutral-800 rounded-lg text-xs font-medium dark:text-white transition cursor-pointer max-w-[240px] sm:max-w-xs truncate"
            title="Switch Section / Header"
          >
            <span className="truncate">{activeLabel}</span>
            <ChevronDown className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400 shrink-0" />
          </button>

          {isSectionDropdownOpen && (
            <div className="absolute left-0 top-full mt-1.5 w-64 bg-white border border-neutral-200 dark:bg-neutral-950 dark:border-neutral-800 rounded-xl shadow-2xl py-1 z-50 animate-in fade-in duration-100 text-xs">
              <div className="px-3 py-1.5 text-[10px] font-semibold text-neutral-500 uppercase tracking-wider">
                Select View
              </div>

              {/* Header Tab */}
              <button
                onClick={() => {
                  onSelectSection('header');
                  setIsSectionDropdownOpen(false);
                }}
                className={`w-full text-left px-3 py-2 flex items-center justify-between hover:bg-neutral-100 dark:hover:bg-neutral-900 cursor-pointer ${
                  activeSectionId === 'header'
                    ? 'text-neutral-900 font-bold bg-neutral-100 dark:text-white dark:bg-neutral-900'
                    : 'text-neutral-700 dark:text-neutral-300'
                }`}
              >
                <span>Exam Header & Information</span>
                <span className="text-[10px] text-neutral-500">Titles/Date</span>
              </button>

              <div className="my-1 border-t border-neutral-200 dark:border-neutral-800/80" />
              <div className="px-3 py-1 text-[10px] font-semibold text-neutral-500 uppercase tracking-wider">
                Sections ({paper.sections.length})
              </div>

              {paper.sections.map((sec) => (
                <div
                  key={sec.id}
                  className={`w-full flex items-center justify-between hover:bg-neutral-100 dark:hover:bg-neutral-900 ${
                    activeSectionId === sec.id
                      ? 'text-neutral-900 font-bold bg-neutral-100 dark:text-white dark:bg-neutral-900'
                      : 'text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSection(sec.id);
                      setIsSectionDropdownOpen(false);
                    }}
                    className="flex-1 text-left px-3 py-2 flex items-center justify-between min-w-0 cursor-pointer"
                  >
                    <span className="truncate">{sec.name}</span>
                    <span className="text-[10px] text-neutral-500 dark:text-neutral-400 shrink-0 ml-2">
                      {sec.questions.length} Qs • {sec.marksBadge}
                    </span>
                  </button>
                  {onDeleteSection && paper.sections.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (
                          window.confirm(
                            `Delete whole ${sec.name} (${sec.questions.length} Qs)?`
                          )
                        ) {
                          onDeleteSection(sec.id);
                          setIsSectionDropdownOpen(false);
                        }
                      }}
                      className="px-2 py-2 text-neutral-400 hover:text-neutral-900 dark:hover:text-white cursor-pointer shrink-0"
                      title={`Delete whole ${sec.name}`}
                      aria-label={`Delete whole ${sec.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}

              <div className="my-1 border-t border-neutral-200 dark:border-neutral-800/80" />

              <button
                onClick={() => {
                  setIsSectionDropdownOpen(false);
                  if (onOpenAddSectionModal) {
                    onOpenAddSectionModal();
                  } else {
                    onAddSection();
                  }
                }}
                className="w-full text-left px-3 py-2 text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:text-white dark:hover:bg-neutral-900 flex items-center gap-1.5 cursor-pointer font-medium"
              >
                <Plus className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
                <span>Add New Section...</span>
              </button>
              {onOpenCopySectionModal && (
                <button
                  onClick={() => {
                    setIsSectionDropdownOpen(false);
                    onOpenCopySectionModal();
                  }}
                  className="w-full text-left px-3 py-1.5 text-[11px] text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-900 flex items-center gap-1.5 cursor-pointer"
                >
                  <Files className="w-3 h-3 text-neutral-500 dark:text-neutral-400" />
                  <span className="truncate">Copy Content Between Sections...</span>
                </button>
              )}
              <button
                onClick={() => {
                  setIsSectionDropdownOpen(false);
                  onAddSection({
                    name: 'SECTION "B"',
                    subtitle: '(SHORT ANSWER QUESTIONS)',
                    splitIntoEnglishSectionB: true,
                  });
                }}
                className="w-full text-left px-3 py-1.5 text-[11px] text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-900 flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3 h-3 text-neutral-500 dark:text-neutral-400" />
                <span className="truncate">Add English Sec B (Prose · Poem · Grammar)</span>
              </button>
              {onOpenPastPapers && (
                <button
                  onClick={() => {
                    setIsSectionDropdownOpen(false);
                    onOpenPastPapers();
                  }}
                  className="w-full text-left px-3 py-1.5 text-[11px] text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-900 flex items-center gap-1.5 cursor-pointer"
                >
                  <FileStack className="w-3 h-3 text-neutral-500 dark:text-neutral-400" />
                  <span className="truncate">Take Format of Past Paper...</span>
                </button>
              )}
              {onOpenUniversalBulkJson && (
                <button
                  onClick={() => {
                    setIsSectionDropdownOpen(false);
                    onOpenUniversalBulkJson();
                  }}
                  className="w-full text-left px-3 py-1.5 text-[11px] text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-900 flex items-center gap-1.5 cursor-pointer font-medium"
                >
                  <Code2 className="w-3 h-3 text-neutral-500 dark:text-neutral-400" />
                  <span className="truncate">Bulk Import All Sections (JSON)...</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Only Icons with Hover Text (Less Density) */}
      <div className="flex items-center gap-1">
        {/* Undo / Redo Buttons */}
        {onUndo && (
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className={`p-2 rounded-lg transition relative group ${
              canUndo
                ? 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-900 cursor-pointer'
                : 'text-neutral-300 dark:text-neutral-700 cursor-not-allowed'
            }`}
            title="Undo (Ctrl+Z)"
            aria-label="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-4 h-4" />
            <span className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 px-2 py-0.5 bg-neutral-900 border border-neutral-700 text-[10px] text-white rounded opacity-0 group-hover:opacity-100 pointer-events-none transition whitespace-nowrap z-50">
              Undo (Ctrl+Z)
            </span>
          </button>
        )}

        {onRedo && (
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            className={`p-2 rounded-lg transition relative group ${
              canRedo
                ? 'text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-900 cursor-pointer'
                : 'text-neutral-300 dark:text-neutral-700 cursor-not-allowed'
            }`}
            title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
            aria-label="Redo (Ctrl+Y / Ctrl+Shift+Z)"
          >
            <Redo2 className="w-4 h-4" />
            <span className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 px-2 py-0.5 bg-neutral-900 border border-neutral-700 text-[10px] text-white rounded opacity-0 group-hover:opacity-100 pointer-events-none transition whitespace-nowrap z-50">
              Redo (Ctrl+Y)
            </span>
          </button>
        )}

        {(onUndo || onRedo) && (
          <div className="h-4 w-px bg-neutral-200 dark:bg-neutral-800 mx-0.5" />
        )}

        {/* Save to Firebase Database Icon */}
        <button
          onClick={handleSave}
          className="p-2 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white rounded-lg dark:hover:bg-neutral-900 transition relative group cursor-pointer"
          title="Save Exam Paper (Firebase Database & Local)"
        >
          {savedBanner ? (
            <Check className="w-4 h-4 text-neutral-900 dark:text-white" />
          ) : isSavingDatabase ? (
            <Cloud className="w-4 h-4 text-neutral-900 dark:text-white animate-pulse" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 px-2 py-0.5 bg-neutral-900 border border-neutral-700 text-[10px] text-white rounded opacity-0 group-hover:opacity-100 pointer-events-none transition whitespace-nowrap z-50">
            {savedBanner ? 'Saved to Database!' : 'Save Paper to Database'}
          </span>
        </button>

        {/* Templates Icon Button */}
        <button
          onClick={onOpenTemplates}
          className="p-2 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white rounded-lg dark:hover:bg-neutral-900 transition relative group cursor-pointer"
          title="Subject Templates (Math, Science, History...)"
        >
          <Bookmark className="w-4 h-4" />
          <span className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 px-2 py-0.5 bg-neutral-900 border border-neutral-700 text-[10px] text-white rounded opacity-0 group-hover:opacity-100 pointer-events-none transition whitespace-nowrap z-50">
            Subject Templates
          </span>
        </button>

        {/* Universal Bulk JSON Importer Icon Button */}
        {onOpenUniversalBulkJson && (
          <button
            onClick={onOpenUniversalBulkJson}
            className="p-2 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white rounded-lg dark:hover:bg-neutral-900 transition relative group cursor-pointer"
            title="Bulk JSON Importer (Import all sections & questions for all subjects)"
          >
            <Code2 className="w-4 h-4" />
            <span className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 px-2 py-0.5 bg-neutral-900 border border-neutral-700 text-[10px] text-white rounded opacity-0 group-hover:opacity-100 pointer-events-none transition whitespace-nowrap z-50">
              Bulk JSON Importer
            </span>
          </button>
        )}

        {/* Display Settings Toggle Icon */}
        <button
          onClick={onOpenSettings}
          className="p-2 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white rounded-lg dark:hover:bg-neutral-900 transition relative group cursor-pointer"
          title="Settings (Toggle Instructions, Ending, Marks)"
        >
          <Sliders className="w-4 h-4" />
          <span className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 px-2 py-0.5 bg-neutral-900 border border-neutral-700 text-[10px] text-white rounded opacity-0 group-hover:opacity-100 pointer-events-none transition whitespace-nowrap z-50">
            Display Settings
          </span>
        </button>

        {/* Reset Icon Button */}
        <button
          onClick={onResetDefault}
          className="p-2 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white rounded-lg dark:hover:bg-neutral-900 transition relative group cursor-pointer"
          title="Reset to Default Intermediate Layout"
        >
          <RotateCcw className="w-4 h-4" />
          <span className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 px-2 py-0.5 bg-neutral-900 border border-neutral-700 text-[10px] text-white rounded opacity-0 group-hover:opacity-100 pointer-events-none transition whitespace-nowrap z-50">
            Reset Default
          </span>
        </button>

        {/* Google Drive Icon Button */}
        <button
          onClick={onOpenGoogleDrive}
          className="p-2 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white rounded-lg dark:hover:bg-neutral-900 transition relative group cursor-pointer"
          title="Google Drive (Save & Open Papers)"
        >
          <HardDrive className="w-4 h-4" />
          <span className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 px-2 py-0.5 bg-neutral-900 border border-neutral-700 text-[10px] text-white rounded opacity-0 group-hover:opacity-100 pointer-events-none transition whitespace-nowrap z-50">
            Google Drive
          </span>
        </button>

        {/* Send / Schedule via Gmail Icon Button */}
        <button
          onClick={onOpenGmail}
          className="p-2 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white rounded-lg dark:hover:bg-neutral-900 transition relative group cursor-pointer"
          title="Send or Schedule Paper via Gmail"
        >
          <Mail className="w-4 h-4" />
          {pendingScheduledCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-neutral-900 text-white dark:bg-white dark:text-black font-bold text-[9px] flex items-center justify-center">
              {pendingScheduledCount}
            </span>
          )}
          <span className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 px-2 py-0.5 bg-neutral-900 border border-neutral-700 text-[10px] text-white rounded opacity-0 group-hover:opacity-100 pointer-events-none transition whitespace-nowrap z-50">
            Gmail{pendingScheduledCount > 0 ? ` (${pendingScheduledCount} Scheduled)` : ''}
          </span>
        </button>

        {/* Theme Toggle Icon */}
        <ThemeToggleButton
          theme={theme}
          onToggle={onToggleTheme}
          className="border-transparent bg-transparent dark:bg-transparent dark:border-transparent text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-900"
        />

        <div className="h-4 w-px bg-neutral-200 dark:bg-neutral-800 mx-1" />

        {/* SINGLE EXPORT ICON BUTTON */}
        <div className="relative" ref={exportRef}>
          <button
            onClick={() => setIsExportDropdownOpen(!isExportDropdownOpen)}
            className="p-2 bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 rounded-lg transition relative group cursor-pointer flex items-center gap-1"
            title="Export Options (PDF, Word, Google Docs)"
          >
            <Share2 className="w-4 h-4" />
            <span className="absolute left-1/2 -translate-x-1/2 top-full mt-1.5 px-2 py-0.5 bg-neutral-900 border border-neutral-700 text-[10px] text-white rounded opacity-0 group-hover:opacity-100 pointer-events-none transition whitespace-nowrap z-50">
              Export Paper
            </span>
          </button>

          {isExportDropdownOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-60 bg-white border border-neutral-200 dark:bg-neutral-950 dark:border-neutral-800 rounded-xl shadow-2xl py-1 z-50 animate-in fade-in duration-100 text-xs">
              <div className="px-3 py-1.5 text-[10px] font-semibold text-neutral-500 uppercase tracking-wider flex items-center justify-between">
                <span>Export & Download</span>
                <button
                  onClick={() => {
                    setIsExportDropdownOpen(false);
                    onOpenExportModal();
                  }}
                  className="text-[10px] text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white underline cursor-pointer"
                >
                  All Options
                </button>
              </div>

              {/* Direct PDF Download */}
              <button
                onClick={() => {
                  setIsExportDropdownOpen(false);
                  onDownloadPDF();
                }}
                className="w-full text-left px-3 py-2 hover:bg-neutral-100 text-neutral-900 dark:hover:bg-neutral-900 dark:text-white flex items-center gap-2.5 cursor-pointer"
              >
                <FileDown className="w-4 h-4 text-neutral-500 dark:text-neutral-300" />
                <div>
                  <div className="font-medium">Download PDF File (.pdf)</div>
                  <div className="text-[10px] text-neutral-500">Direct file download</div>
                </div>
              </button>

              {/* System Print */}
              <button
                onClick={() => {
                  setIsExportDropdownOpen(false);
                  onPrintPDF();
                }}
                className="w-full text-left px-3 py-2 hover:bg-neutral-100 text-neutral-900 dark:hover:bg-neutral-900 dark:text-white flex items-center gap-2.5 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-neutral-500 dark:text-neutral-300" />
                <div>
                  <div className="font-medium">Print Paper / PDF Dialog</div>
                  <div className="text-[10px] text-neutral-500">Browser print formatting</div>
                </div>
              </button>

              {/* Word (.docx) Option */}
              <button
                onClick={() => {
                  setIsExportDropdownOpen(false);
                  onExportWord();
                }}
                className="w-full text-left px-3 py-2 hover:bg-neutral-100 text-neutral-900 dark:hover:bg-neutral-900 dark:text-white flex items-center gap-2.5 cursor-pointer"
              >
                <FileDown className="w-4 h-4 text-neutral-500 dark:text-neutral-300" />
                <div>
                  <div className="font-medium">Download Word (.docx)</div>
                  <div className="text-[10px] text-neutral-500">Editable Word document</div>
                </div>
              </button>

              {/* Google Docs Option */}
              <button
                onClick={() => {
                  setIsExportDropdownOpen(false);
                  onOpenGoogleDocs();
                }}
                className="w-full text-left px-3 py-2 hover:bg-neutral-100 text-neutral-900 dark:hover:bg-neutral-900 dark:text-white flex items-center gap-2.5 cursor-pointer"
              >
                <FileText className="w-4 h-4 text-neutral-500 dark:text-neutral-300" />
                <div>
                  <div className="font-medium">Export to Google Docs</div>
                  <div className="text-[10px] text-neutral-500">Editable Doc in Drive</div>
                </div>
              </button>

              {/* Google Drive Option */}
              <button
                onClick={() => {
                  setIsExportDropdownOpen(false);
                  onOpenGoogleDrive();
                }}
                className="w-full text-left px-3 py-2 hover:bg-neutral-100 text-neutral-900 dark:hover:bg-neutral-900 dark:text-white flex items-center gap-2.5 cursor-pointer"
              >
                <HardDrive className="w-4 h-4 text-neutral-500 dark:text-neutral-300" />
                <div>
                  <div className="font-medium">Save / Open in Google Drive</div>
                  <div className="text-[10px] text-neutral-500">PDF, Word, or JSON backup</div>
                </div>
              </button>

              {/* Send / Schedule via Gmail Option */}
              <button
                onClick={() => {
                  setIsExportDropdownOpen(false);
                  onOpenGmail();
                }}
                className="w-full text-left px-3 py-2 hover:bg-neutral-100 text-neutral-900 dark:hover:bg-neutral-900 dark:text-white flex items-center gap-2.5 cursor-pointer"
              >
                <Mail className="w-4 h-4 text-neutral-500 dark:text-neutral-300" />
                <div>
                  <div className="font-medium">Email / Schedule via Gmail</div>
                  <div className="text-[10px] text-neutral-500">Send now or schedule delivery</div>
                </div>
              </button>

              {onOpenShareModal && (
                <button
                  onClick={() => {
                    setIsExportDropdownOpen(false);
                    onOpenShareModal();
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-neutral-100 text-neutral-900 dark:hover:bg-neutral-900 dark:text-white flex items-center gap-2.5 cursor-pointer border-t border-neutral-200 dark:border-neutral-800/80"
                >
                  <Share2 className="w-4 h-4 text-neutral-500 dark:text-neutral-300" />
                  <div>
                    <div className="font-medium">Deliver &amp; Share Hub</div>
                    <div className="text-[10px] text-neutral-500">Email, Schedule, or Drive Share Link</div>
                  </div>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
