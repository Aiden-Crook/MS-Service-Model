'use client';

import ReactMarkdown from 'react-markdown';

interface MarkdownRendererProps {
  content: string;
}

export function MarkdownRenderer({ content }: MarkdownRendererProps) {
  return (
    <ReactMarkdown
      components={{
        h1: ({node, ...props}) => <h1 className="text-2xl font-bold mt-8 mb-4" {...props} />,
        h2: ({node, ...props}) => <h2 className="text-xl font-bold mt-6 mb-3" {...props} />,
        h3: ({node, ...props}) => <h3 className="text-lg font-bold mt-4 mb-2" {...props} />,
        p: ({node, ...props}) => <p className="mb-4 leading-relaxed" {...props} />,
        ul: ({node, ...props}) => <ul className="list-disc pl-6 mb-4" {...props} />,
        ol: ({node, ...props}) => <ol className="list-decimal pl-6 mb-4" {...props} />,
        li: ({node, ...props}) => <li className="mb-1" {...props} />,
        code: ({node, inline, className, children, ...props}: any) => {
          const match = /language-(\w+)/.exec(className || '');
          return !inline ? (
            <pre className="bg-slate-900 text-slate-50 p-4 rounded-md overflow-x-auto mb-4">
              <code className={className} {...props}>
                {children}
              </code>
            </pre>
          ) : (
            <code className="bg-slate-100 px-1 py-0.5 rounded text-sm font-mono text-slate-800" {...props}>
              {children}
            </code>
          );
        }
      }}
    >
      {content || ''}
    </ReactMarkdown>
  );
}
