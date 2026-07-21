'use client';

import { useMemo } from 'react';
import { useFormBuilder } from '@/lib/form-builder-context';
import { CheckCircle, AlertTriangle, XCircle, TrendingUp, Shield, Smartphone, Zap } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

interface QualityCheck {
  category: string;
  score: number;
  maxScore: number;
  issues: string[];
  suggestions: string[];
  icon: React.ReactNode;
}

export function FormQualityScore() {
  const { state } = useFormBuilder();

  const qualityChecks = useMemo((): QualityCheck[] => {
    const checks: QualityCheck[] = [];
    const schema = state.schema;

    // 1. Accessibility Check
    const accessibilityIssues: string[] = [];
    const accessibilitySuggestions: string[] = [];
    let accessibilityScore = 100;

    schema.pages.forEach(page => {
      page.sections.forEach(section => {
        section.columns.forEach(column => {
          column.fields.forEach(field => {
            if (!field.label || field.label.trim() === '') {
              accessibilityIssues.push(`Field "${field.name}" missing label`);
              accessibilityScore -= 5;
            }
            if (field.required && !field.validation?.message) {
              accessibilitySuggestions.push(`Add error message for required field "${field.label || field.name}"`);
              accessibilityScore -= 2;
            }
            if (!field.label) {
              accessibilityIssues.push(`Field "${field.name}" needs label or aria-label`);
              accessibilityScore -= 3;
            }
          });
        });
      });
    });

    checks.push({
      category: 'Accessibility',
      score: Math.max(0, accessibilityScore),
      maxScore: 100,
      issues: accessibilityIssues,
      suggestions: accessibilitySuggestions,
      icon: <Shield className="h-5 w-5" />,
    });

    // 2. Validation Coverage
    const validationIssues: string[] = [];
    const validationSuggestions: string[] = [];
    let validationScore = 100;
    let totalFields = 0;
    let fieldsWithValidation = 0;

    schema.pages.forEach(page => {
      page.sections.forEach(section => {
        section.columns.forEach(column => {
          column.fields.forEach(field => {
            totalFields++;
            if (field.validation && Object.keys(field.validation).length > 0) {
              fieldsWithValidation++;
            } else if (['email', 'url', 'phone'].includes(field.type)) {
              validationIssues.push(`"${field.label || field.name}" should have validation`);
              validationScore -= 10;
            }

            // Check for weak validation
            if (field.type === 'email' && !field.validation?.customRegex) {
              validationSuggestions.push(`Add email regex validation for "${field.label || field.name}"`);
            }
            if (field.type === 'text' && field.required && !field.validation?.minLength) {
              validationSuggestions.push(`Add min length for "${field.label || field.name}"`);
            }
          });
        });
      });
    });

    if (totalFields > 0) {
      const coverage = (fieldsWithValidation / totalFields) * 100;
      validationScore = Math.round(coverage);
    }

    checks.push({
      category: 'Validation',
      score: Math.max(0, validationScore),
      maxScore: 100,
      issues: validationIssues,
      suggestions: validationSuggestions,
      icon: <CheckCircle className="h-5 w-5" />,
    });

    // 3. Mobile Friendliness
    const mobileIssues: string[] = [];
    const mobileSuggestions: string[] = [];
    let mobileScore = 100;

    schema.pages.forEach(page => {
      page.sections.forEach(section => {
        // Check for too many columns
        if (section.columns.length > 2) {
          mobileIssues.push(`Section "${section.title || section.name}" has ${section.columns.length} columns (may not stack well on mobile)`);
          mobileScore -= 10;
        }

        section.columns.forEach(column => {
          column.fields.forEach(field => {
            // Check for long labels
            if (field.label && field.label.length > 50) {
              mobileSuggestions.push(`Shorten label for "${field.label}"`);
              mobileScore -= 2;
            }

            // Check for appropriate input types
            if (field.type === 'text' && field.name.includes('email')) {
              mobileSuggestions.push(`Use email type for "${field.label || field.name}"`);
            }
            if (field.type === 'text' && field.name.includes('phone')) {
              mobileSuggestions.push(`Use phone type for "${field.label || field.name}"`);
            }
          });
        });
      });
    });

    // Check for mobile-specific settings
    if (schema.settings && !schema.settings.layout) {
      mobileSuggestions.push('Configure layout settings for better mobile experience');
      mobileScore -= 5;
    }

    checks.push({
      category: 'Mobile-Friendly',
      score: Math.max(0, mobileScore),
      maxScore: 100,
      issues: mobileIssues,
      suggestions: mobileSuggestions,
      icon: <Smartphone className="h-5 w-5" />,
    });

    // 4. User Experience
    const uxIssues: string[] = [];
    const uxSuggestions: string[] = [];
    let uxScore = 100;

    // Check form length
    if (totalFields > 20) {
      uxIssues.push(`Form has ${totalFields} fields (consider breaking into multiple pages)`);
      uxScore -= 15;
    }

    // Check for page descriptions
    schema.pages.forEach(page => {
      if (!page.description && schema.pages.length > 1) {
        uxSuggestions.push(`Add description to page "${page.title}"`);
        uxScore -= 5;
      }
    });

    // Check required field ratio
    let requiredFields = 0;
    schema.pages.forEach(page => {
      page.sections.forEach(section => {
        section.columns.forEach(column => {
          column.fields.forEach(field => {
            if (field.required) requiredFields++;
          });
        });
      });
    });

    const requiredRatio = totalFields > 0 ? (requiredFields / totalFields) * 100 : 0;
    if (requiredRatio > 70) {
      uxIssues.push(`${requiredRatio.toFixed(0)}% of fields are required (too many)`);
      uxScore -= 10;
    }

    // Check for help text
    let fieldsWithHelp = 0;
    schema.pages.forEach(page => {
      page.sections.forEach(section => {
        section.columns.forEach(column => {
          column.fields.forEach(field => {
            if (field.helpText || field.description) fieldsWithHelp++;
          });
        });
      });
    });

    if (totalFields > 5 && fieldsWithHelp === 0) {
      uxSuggestions.push('Add help text to complex fields');
      uxScore -= 10;
    }

    checks.push({
      category: 'User Experience',
      score: Math.max(0, uxScore),
      maxScore: 100,
      issues: uxIssues,
      suggestions: uxSuggestions,
      icon: <Zap className="h-5 w-5" />,
    });

    return checks;
  }, [state.schema]);

  const overallScore = useMemo(() => {
    const total = qualityChecks.reduce((sum, check) => sum + check.score, 0);
    const max = qualityChecks.reduce((sum, check) => sum + check.maxScore, 0);
    return Math.round((total / max) * 100);
  }, [qualityChecks]);

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getScoreGrade = (score: number) => {
    if (score >= 90) return 'A';
    if (score >= 80) return 'B';
    if (score >= 70) return 'C';
    if (score >= 60) return 'D';
    return 'F';
  };

  return (
    <div className="space-y-6">
      {/* Overall Score */}
      <div className="text-center p-6 bg-gradient-to-br from-blue-50 to-purple-50 rounded-lg border-2 border-blue-200">
        <div className="flex items-center justify-center space-x-2 mb-2">
          <TrendingUp className="h-6 w-6 text-blue-600" />
          <h3 className="text-lg font-semibold text-gray-900">Form Quality Score</h3>
        </div>
        <div className={cn('text-6xl font-bold mb-2', getScoreColor(overallScore))}>
          {overallScore}
        </div>
        <div className="text-2xl font-semibold text-gray-600 mb-4">
          Grade: {getScoreGrade(overallScore)}
        </div>
        <Progress value={overallScore} className="h-3" />
      </div>

      {/* Individual Checks */}
      <div className="space-y-4">
        {qualityChecks.map((check, index) => (
          <div key={index} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-2">
                <div className={cn('p-2 rounded-lg', 
                  check.score >= 80 ? 'bg-green-100 text-green-600' :
                  check.score >= 60 ? 'bg-yellow-100 text-yellow-600' :
                  'bg-red-100 text-red-600'
                )}>
                  {check.icon}
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900">{check.category}</h4>
                  <p className="text-sm text-gray-500">
                    {check.score}/{check.maxScore} points
                  </p>
                </div>
              </div>
              <div className={cn('text-3xl font-bold', getScoreColor(check.score))}>
                {check.score}
              </div>
            </div>

            <Progress value={(check.score / check.maxScore) * 100} className="h-2 mb-3" />

            {/* Issues */}
            {check.issues.length > 0 && (
              <div className="mb-2">
                <div className="flex items-center space-x-1 text-red-600 text-sm font-medium mb-1">
                  <XCircle className="h-4 w-4" />
                  <span>Issues ({check.issues.length})</span>
                </div>
                <ul className="space-y-1">
                  {check.issues.slice(0, 3).map((issue, i) => (
                    <li key={i} className="text-sm text-red-700 pl-5">• {issue}</li>
                  ))}
                  {check.issues.length > 3 && (
                    <li className="text-sm text-red-600 pl-5 italic">
                      + {check.issues.length - 3} more issues
                    </li>
                  )}
                </ul>
              </div>
            )}

            {/* Suggestions */}
            {check.suggestions.length > 0 && (
              <div>
                <div className="flex items-center space-x-1 text-yellow-600 text-sm font-medium mb-1">
                  <AlertTriangle className="h-4 w-4" />
                  <span>Suggestions ({check.suggestions.length})</span>
                </div>
                <ul className="space-y-1">
                  {check.suggestions.slice(0, 2).map((suggestion, i) => (
                    <li key={i} className="text-sm text-yellow-700 pl-5">• {suggestion}</li>
                  ))}
                  {check.suggestions.length > 2 && (
                    <li className="text-sm text-yellow-600 pl-5 italic">
                      + {check.suggestions.length - 2} more suggestions
                    </li>
                  )}
                </ul>
              </div>
            )}

            {check.issues.length === 0 && check.suggestions.length === 0 && (
              <div className="flex items-center space-x-2 text-green-600 text-sm">
                <CheckCircle className="h-4 w-4" />
                <span>All checks passed!</span>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
