'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { m as motion, AnimatePresence, LazyMotion, domAnimation } from 'framer-motion';
import { Settings, Layout, GitBranch, Palette, HelpCircle, History, RotateCcw, RotateCw, Globe, CheckCircle, Cloud } from 'lucide-react';
import { useFormBuilder } from '@/lib/form-builder-context';
import { useHelp } from '@/lib/help-context';
import { useToast } from '@/components/ui/use-toast';
import { RevisionHistoryModal } from './RevisionHistoryModal';
import { SalesforcePackageDialog } from './SalesforcePackageDialog';
import { CollaborativeSession } from './CollaborativeSession';
import { useI18n } from '@/lib/i18n-context';

interface ToolbarProps {
  view: 'design' | 'workflow' | 'style' | 'localization';
  onViewChange: (view: 'design' | 'workflow' | 'style' | 'localization') => void;
  showAccessibility?: boolean;
  onToggleAccessibility?: () => void;
}

export function Toolbar({ view, onViewChange, showAccessibility, onToggleAccessibility }: ToolbarProps) {
  const router = useRouter();
  const { state, dispatch, undo, redo, canUndo, canRedo } = useFormBuilder();
  const { toggleHelp, isOpen: isHelpOpen } = useHelp();
  const { toast } = useToast();
  const { t } = useI18n();
  const [isEditingName, setIsEditingName] = useState(false);
  const [tempName, setTempName] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [showSalesforce, setShowSalesforce] = useState(false);

  const isUntitled = !state.schema.name || state.schema.name === t('untitled_form') || state.schema.name === 'Untitled Form';

  const handleNameClick = () => {
    setTempName(state.schema.name || t('untitled_form'));
    setIsEditingName(true);
  };

  const handleNameSubmit = () => {
    if (tempName.trim()) {
      dispatch({
        type: 'UPDATE_SCHEMA',
        payload: { name: tempName.trim() }
      });
    }
    setIsEditingName(false);
  };

  const handleNameKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleNameSubmit();
    } else if (e.key === 'Escape') {
      setIsEditingName(false);
    }
  };

  const handleHistoryRestore = (updatedForm: any) => {
    // Prefer draftSchema if available (since restore creates a new draft), otherwise fallback to schema
    const schemaToLoad = updatedForm?.draftSchema || updatedForm?.schema;
    
    if (schemaToLoad) {
      // Dispatch action to load the restored schema
      dispatch({ type: 'LOAD_SCHEMA', payload: schemaToLoad });
      toast({
        title: t('restored'),
        description: t('form_restored'),
      });
    }
  };

  return (
    <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
      <div className="flex items-center space-x-4">
        <div className="flex items-center space-x-2">
          <h1 className="text-xl font-semibold text-gray-900">{t('form_builder_title')}</h1>
          {state.isDirty && (
            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
              {t('unsaved')}
            </span>
          )}
        </div>

        {/* View Switcher */}
        <div className="flex bg-gray-100 p-1 rounded-md border border-gray-200">
          <button
            onClick={() => onViewChange('design')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 text-sm font-medium rounded-md transition-all ${
              view === 'design'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            <Layout className="h-4 w-4" />
            <span>{t('design')}</span>
          </button>
          <button
            onClick={() => onViewChange('style')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 text-sm font-medium rounded-md transition-all ${
              view === 'style'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            <Palette className="h-4 w-4" />
            <span>{t('style')}</span>
          </button>
          <button
            onClick={() => onViewChange('workflow')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 text-sm font-medium rounded-md transition-all ${
              view === 'workflow'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            <GitBranch className="h-4 w-4" />
            <span>{t('workflows')}</span>
          </button>
          {state.schema.settings?.localizationEnabled && (
            <button
              onClick={() => onViewChange('localization')}
              className={`flex items-center space-x-1.5 px-3 py-1.5 text-sm font-medium rounded-md transition-all ${
                view === 'localization'
                  ? 'bg-white text-blue-600 shadow-sm'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              <Globe className="h-4 w-4" />
              <span>Language</span>
            </button>
          )}
        </div>

        {/* Editable Form Name */}
        <div className="flex items-center space-x-2 relative">
          {isEditingName ? (
            <input
              type="text"
              value={tempName}
              onChange={(e) => setTempName(e.target.value)}
              onBlur={handleNameSubmit}
              onKeyDown={handleNameKeyPress}
              className="px-2 py-1 text-sm border border-blue-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              autoFocus
            />
          ) : (
            <span
              className={`text-sm cursor-pointer px-2 py-1 rounded transition-all ${
                isUntitled 
                  ? 'text-blue-600 font-semibold ring-2 ring-blue-400 ring-offset-1 bg-blue-50' 
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
              }`}
              onClick={handleNameClick}
              title="Click to edit form name"
            >
              {state.schema.name || t('untitled_form')}
            </span>
          )}

          {/* Tutorial Highlight for New Forms */}
          <LazyMotion features={domAnimation}>
            <AnimatePresence>
              {isUntitled && !isEditingName && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  transition={{ 
                    duration: 0.5,
                    type: "spring",
                    stiffness: 260,
                    damping: 20 
                  }}
                  className="absolute top-full left-0 mt-2 z-50 flex flex-col items-start pointer-events-none"
                >
                   <div className="ml-4 w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-b-[8px] border-b-blue-600"></div>
                   <div className="bg-blue-600 text-white text-xs font-bold px-3 py-2 rounded-md shadow-lg whitespace-nowrap flex items-center">
                     <span>Name your form to get started</span>
                     <motion.span 
                       animate={{ x: [0, 3, 0] }}
                       transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                       className="ml-2 text-lg leading-none"
                     >
                       👈
                     </motion.span>
                   </div>
                </motion.div>
              )}
            </AnimatePresence>
          </LazyMotion>

          {/* Undo/Redo Buttons */}
          <div className="flex items-center space-x-1 border-l pl-4 ml-4">
            <button
              onClick={undo}
              disabled={!canUndo}
              className="p-1 rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-gray-500 transition-colors"
              title="Undo (Ctrl+Z)"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              onClick={redo}
              disabled={!canRedo}
              className="p-1 rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-gray-500 transition-colors"
              title="Redo (Ctrl+Shift+Z)"
            >
              <RotateCw className="h-4 w-4" />
            </button>
          </div>

          {/* Settings Button */}
          <button
            onClick={() => {
              const formId = state.formId || state.schema.id;
              if (formId) {
                router.push(`/admin/forms/${formId}?tab=settings`);
              }
            }}
            className="p-1 rounded-md transition-colors text-gray-500 hover:bg-gray-100"
            title={t('settings')}
          >
            <Settings className="h-4 w-4" />
          </button>

          {/* History Button */}
          <button
            onClick={() => setShowHistory(true)}
            className={`p-1 rounded-md transition-colors ${
              showHistory
                ? 'bg-blue-100 text-blue-700'
                : 'text-gray-500 hover:bg-gray-100'
            }`}
            title={t('version_history')}
            disabled={!state.formId}
          >
            <History className="h-4 w-4" />
          </button>

          {/* Salesforce Button */}
          <button
            onClick={() => setShowSalesforce(true)}
            className={`p-1 rounded-md transition-colors ${
              showSalesforce
                ? 'bg-blue-100 text-blue-700'
                : 'text-gray-500 hover:bg-gray-100'
            }`}
            title={t('install_in_salesforce')}
            disabled={!state.formId}
          >
            <Cloud className="h-4 w-4" />
          </button>

          {/* Help Button */}
          <button
            onClick={toggleHelp}
            className={`p-1 rounded-md transition-colors ${
              isHelpOpen
                ? 'bg-blue-100 text-blue-700'
                : 'text-gray-500 hover:bg-gray-100'
            }`}
            title={t('help_center')}
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex items-center space-x-2">
        {/* Collaborative Session */}
        <CollaborativeSession />

        {/* Accessibility Check */}
        {onToggleAccessibility && (
          <button
            onClick={onToggleAccessibility}
            className={`flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
              showAccessibility 
                ? 'bg-blue-100 text-blue-700' 
                : 'text-gray-600 hover:bg-gray-100'
            }`}
            title="Accessibility Checker"
          >
            <CheckCircle className="h-4 w-4" />
            <span>A11y</span>
          </button>
        )}
      </div>

      {/* Revision History Modal */}
      {state.formId && (
        <RevisionHistoryModal
          formId={state.formId}
          isOpen={showHistory}
          onClose={() => setShowHistory(false)}
          onRestore={handleHistoryRestore}
        />
      )}

      {/* Salesforce Installation Modal */}
      {state.formId && (
        <SalesforcePackageDialog
          isOpen={showSalesforce}
          onClose={() => setShowSalesforce(false)}
        />
      )}
    </div>
  );
}
