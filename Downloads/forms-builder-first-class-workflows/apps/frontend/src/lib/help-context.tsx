
'use client';

import React, { createContext, useContext, useState, ReactNode } from 'react';

interface HelpContextType {
  isOpen: boolean;
  activeTopicId: string | null;
  toggleHelp: () => void;
  openTopic: (topicId: string) => void;
  closeHelp: () => void;
  goBack: () => void;
}

const HelpContext = createContext<HelpContextType | undefined>(undefined);

export function HelpProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTopicId, setActiveTopicId] = useState<string | null>(null);

  const toggleHelp = () => {
    setIsOpen(!isOpen);
    if (!isOpen) {
        setActiveTopicId(null); // Reset to home when opening
    }
  };

  const openTopic = (topicId: string) => {
    setActiveTopicId(topicId);
    if (!isOpen) setIsOpen(true);
  };

  const closeHelp = () => {
    setIsOpen(false);
  };

  const goBack = () => {
    setActiveTopicId(null);
  };

  return (
    <HelpContext.Provider value={{ isOpen, activeTopicId, toggleHelp, openTopic, closeHelp, goBack }}>
      {children}
    </HelpContext.Provider>
  );
}

export function useHelp() {
  const context = useContext(HelpContext);
  if (context === undefined) {
    throw new Error('useHelp must be used within a HelpProvider');
  }
  return context;
}
