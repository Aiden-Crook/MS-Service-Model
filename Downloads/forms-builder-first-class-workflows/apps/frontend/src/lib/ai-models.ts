export interface AIModel {
  id: string;
  name: string;
  description: string;
  icon: string;
  supportsVision?: boolean;
}

export const AVAILABLE_MODELS: AIModel[] = [
  {
    id: 'ministral-3:3b',
    name: 'Ministral 3 (3B)',
    description: 'Faster, lower memory, good for simple tasks',
    icon: '⚡',
    supportsVision: true
  },
  {
    id: 'ministral-3:8b',
    name: 'Ministral 3 (8B)',
    description: 'Best for complex reasoning and form structure',
    icon: '🚀',
    supportsVision: true
  },
  {
    id: 'moondream',
    name: 'Moondream (1.6B)',
    description: 'Tiny, ultra-fast vision model. Great for low-resource environments.',
    icon: '🌙',
    supportsVision: true
  },
  {
    id: 'llava-phi3',
    name: 'LLaVA Phi-3 (3.8B)',
    description: 'Efficient balance of speed and vision capabilities.',
    icon: '⚡',
    supportsVision: true
  },
  {
    id: 'llava:latest',
    name: 'LLaVA',
    description: 'Specialized Vision Model',
    icon: '👁️',
    supportsVision: true
  },
  {
    id: 'mistral:latest',
    name: 'Mistral',
    description: 'Standard Language Model',
    icon: '💬',
    supportsVision: false
  }
];

export const DEFAULT_VISION_MODEL = AVAILABLE_MODELS.find(m => m.supportsVision)?.id || 'llava:latest';
export const DEFAULT_TEXT_MODEL = AVAILABLE_MODELS.find(m => !m.supportsVision)?.id || 'mistral:latest';
