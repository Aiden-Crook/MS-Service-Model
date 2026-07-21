
'use client';

import React, { useState } from 'react';
import { X, ChevronLeft, Search, BookOpen, ExternalLink } from 'lucide-react';
import { useHelp } from '@/lib/help-context';
import { helpTopics, helpCategories, HelpTopic } from '@/lib/help-content';

export function HelpPanel() {
  const { isOpen, activeTopicId, closeHelp, goBack, openTopic } = useHelp();
  const [searchQuery, setSearchQuery] = useState('');

  if (!isOpen) return null;

  const activeTopic = activeTopicId ? helpTopics[activeTopicId] : null;

  const filteredTopics = Object.values(helpTopics).filter(topic => 
    topic.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
    topic.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-y-0 right-0 w-full sm:w-80 bg-white shadow-2xl border-l border-gray-200 z-50 flex flex-col transform transition-transform duration-300 ease-in-out">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 bg-blue-600 text-white flex items-center justify-between">
        <div className="flex items-center space-x-2">
          {activeTopic ? (
            <button onClick={goBack} className="hover:bg-blue-700 p-1 rounded transition-colors">
              <ChevronLeft className="h-5 w-5" />
            </button>
          ) : (
            <BookOpen className="h-5 w-5" />
          )}
          <h2 className="font-semibold text-lg">
            {activeTopic ? 'Help Topic' : 'Help Center'}
          </h2>
        </div>
        <button onClick={closeHelp} className="hover:bg-blue-700 p-1 rounded transition-colors">
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto bg-gray-50">
        {activeTopic ? (
          <div className="p-4 sm:p-6">
            <div className="mb-6">
              <div className="flex items-center space-x-3 mb-2">
                {activeTopic.icon && (
                  <div className="p-2 bg-blue-100 rounded-lg text-blue-600">
                    <activeTopic.icon className="h-6 w-6" />
                  </div>
                )}
                <h3 className="text-xl font-bold text-gray-900">{activeTopic.title}</h3>
              </div>
              <p className="text-gray-600">{activeTopic.description}</p>
            </div>
            
            <div className="prose prose-sm prose-blue max-w-none bg-white p-4 rounded-lg shadow-sm border border-gray-200">
              {activeTopic.content}
            </div>

            {activeTopic.relatedTopics && activeTopic.relatedTopics.length > 0 && (
              <div className="mt-8">
                <h4 className="font-medium text-gray-900 mb-3">Related Topics</h4>
                <div className="space-y-2">
                  {activeTopic.relatedTopics.map(id => {
                    const related = helpTopics[id];
                    if (!related) return null;
                    return (
                      <button
                        key={id}
                        onClick={() => openTopic(id)}
                        className="w-full text-left p-3 bg-white rounded-lg border border-gray-200 hover:border-blue-300 hover:shadow-sm transition-all flex items-center justify-between group"
                      >
                        <span className="text-sm font-medium text-gray-700 group-hover:text-blue-600">
                          {related.title}
                        </span>
                        <ChevronLeft className="h-4 w-4 text-gray-400 rotate-180 group-hover:text-blue-500" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 space-y-6">
            {/* Search */}
            <div className="relative">
              <input
                type="text"
                placeholder="Search for help..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              />
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            </div>

            {/* Categories */}
            {!searchQuery && (
              <div className="grid grid-cols-2 gap-3">
                {helpCategories.map(category => (
                  <button
                    key={category.id}
                    onClick={() => {/* Filter logic could go here, or just scroll to section */}}
                    className="p-3 bg-white border border-gray-200 rounded-lg hover:border-blue-300 hover:shadow-sm transition-all flex flex-col items-center text-center space-y-2"
                  >
                    <div className="p-2 bg-gray-50 rounded-full text-blue-600">
                      <category.icon className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-medium text-gray-700">{category.label}</span>
                  </button>
                ))}
              </div>
            )}

            {/* Topics List */}
            <div className="space-y-4">
              <h3 className="font-medium text-gray-900 px-1">
                {searchQuery ? 'Search Results' : 'Popular Topics'}
              </h3>
              <div className="space-y-2">
                {filteredTopics.length > 0 ? (
                  filteredTopics.map(topic => (
                    <button
                      key={topic.id}
                      onClick={() => openTopic(topic.id)}
                      className="w-full p-3 bg-white rounded-lg border border-gray-200 hover:border-blue-300 hover:shadow-sm transition-all flex items-start space-x-3 group text-left"
                    >
                      {topic.icon && (
                        <topic.icon className="h-5 w-5 text-gray-400 group-hover:text-blue-500 mt-0.5 shrink-0" />
                      )}
                      <div>
                        <h4 className="text-sm font-medium text-gray-900 group-hover:text-blue-600">
                          {topic.title}
                        </h4>
                        <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">
                          {topic.description}
                        </p>
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <p>No topics found matching "{searchQuery}"</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
