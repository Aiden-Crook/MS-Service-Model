import { Response } from 'express';
import axios from 'axios';
import { logger } from '../utils/logger';
import { AuthenticatedRequest } from '../types/auth.types';

// Helper to determine the base Ollama URL
const getOllamaBaseUrl = (): string => {
  let url = process.env.AI_GENERATION_URL || process.env.NEXT_PUBLIC_AI_GENERATION_URL || 'http://localhost:11434';

  // Remove trailing slash
  if (url.endsWith('/')) {
    url = url.slice(0, -1);
  }

  // If the user provided the full generation path, strip it to get the base
  // This allows us to access other endpoints like /api/tags
  if (url.endsWith('/api/generate')) {
    url = url.slice(0, -'/api/generate'.length);
  }

  return url;
};

export const generateAIResponse = async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { prompt, model = 'llama3.2', stream = true, images } = req.body;

    // Construct API URL
    const baseUrl = getOllamaBaseUrl();
    const apiUrl = `${baseUrl}/api/generate`;

    logger.info(`Forwarding AI request to: ${apiUrl} (Model: ${model})`);

    // Forward the request to the Ollama API
    const response = await axios({
      method: 'post',
      url: apiUrl,
      data: {
        model,
        prompt,
        stream,
        images
      },
      responseType: 'stream'
    });

    // Set headers for streaming
    res.setHeader('Content-Type', 'application/json');

    // Pipe the response from Ollama directly to the client
    response.data.pipe(res);

    // Handle errors in the stream
    response.data.on('error', (err: any) => {
      logger.error('Stream error:', err);
      res.end();
    });

  } catch (error: any) {
    const status = error.response?.status || 500;
    const data = error.response?.data;

    logger.error(`AI Generation Error (${status}):`, error.message);

    let upstreamError = null;
    if (data) {
      // Try to read error body if it's available
      try {
        // For axios stream response, data for 4xx might be readable
        logger.error('Upstream Error Data:', JSON.stringify(data));
        upstreamError = data;
      } catch (e) {
        // ignore
      }
    }

    res.status(500).json({
      error: 'Failed to generate AI response',
      details: error.message,
      upstreamStatus: status,
      upstreamError
    });
  }
};

export const getAIModels = async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const baseUrl = getOllamaBaseUrl();
    const apiUrl = `${baseUrl}/api/tags`;
    logger.info(`Fetching AI models from: ${apiUrl}`);

    const response = await axios.get(apiUrl);

    // Ollama returns { models: [...] }
    res.json(response.data);
  } catch (error: any) {
    logger.error('Failed to fetch AI models:', error.message);
    res.status(500).json({ error: 'Failed to fetch available models' });
  }
};
