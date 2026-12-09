import { getGenerativeModel } from 'firebase/ai';
import { ai, isFirebaseConfigured } from './config.js';
import { GEMINI_MODEL } from '../utils/constants.js';

/**
 * Safely extract and parse JSON from a Gemini response string.
 */
export function safeJsonParse(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Empty response received from AI model.');
  }
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch (err) {
    // Recover cleanly if the model added brief prose before/after the JSON payload
    const firstObj = cleaned.indexOf('{');
    const lastObj = cleaned.lastIndexOf('}');
    if (firstObj !== -1 && lastObj > firstObj) {
      return JSON.parse(cleaned.slice(firstObj, lastObj + 1));
    }
    throw err;
  }
}

/**
 * Call Firebase AI Logic (Gemini Developer API) with strict structured JSON output.
 * Retries once on JSON parse errors and gracefully omits temperature if the active
 * Gemini Flash backend rejects sampling parameters.
 *
 * @param {object} options
 * @param {string} options.systemInstruction
 * @param {string} options.prompt
 * @param {object} options.responseSchema
 * @param {number} [options.temperature]
 * @param {string} [options.modelName]
 * @returns {Promise<{ data: any, rawText: string }>}
 */
export async function generateStructuredJson({
  systemInstruction,
  prompt,
  responseSchema,
  temperature,
  modelName = GEMINI_MODEL,
}) {
  if (!isFirebaseConfigured || !ai) {
    throw new Error(
      'AI engine is unavailable because project environment variables are not configured.'
    );
  }

  let includeTemperature = typeof temperature === 'number' && !Number.isNaN(temperature);
  let lastError = null;

  // Retry up to 2 attempts for JSON parse errors or unsupported temperature rejection
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const generationConfig = {
        responseMimeType: 'application/json',
        responseSchema,
        ...(includeTemperature ? { temperature } : {}),
      };

      const model = getGenerativeModel(ai, {
        model: modelName,
        systemInstruction,
        generationConfig,
      });

      const currentPrompt =
        attempt === 1
          ? prompt
          : `${prompt}\n\nIMPORTANT: Your previous output could not be parsed as valid JSON. Return ONLY valid JSON matching the schema with no extra commentary.`;

      const result = await model.generateContent(currentPrompt);
      const rawText = result?.response?.text?.() ?? '';
      const data = safeJsonParse(rawText);
      return { data, rawText };
    } catch (error) {
      lastError = error;
      const msg = String(error?.message || error || '').toLowerCase();

      // Newer Gemini 3.x models may ignore or reject temperature; retry seamlessly without it
      if (includeTemperature && (msg.includes('temperature') || msg.includes('400'))) {
        includeTemperature = false;
        continue;
      }

      // Retry once if JSON parse failed
      if (attempt === 1 && (error instanceof SyntaxError || msg.includes('json'))) {
        continue;
      }

      // Surface actionable setup guidance if the project AI service or App Check blocks requests
      if (
        msg.includes('429') ||
        msg.includes('quota') ||
        msg.includes('rate-limit') ||
        msg.includes('resource_exhausted')
      ) {
        throw new Error(
          'Gemini API rate limit or daily free-tier quota reached (429). Wait a moment and click Retry Gemini, or use Run Demo Preview.'
        );
      }
      if (msg.includes('app check') || msg.includes('401') || msg.includes('unauthorized')) {
        throw new Error(
          'AI request verification failed (401). Please ensure App Check is unenforced for AI Logic, or register reCAPTCHA v3 / Enterprise in your project settings.'
        );
      }
      if (msg.includes('firebasevertexai.googleapis.com') || msg.includes('403') || msg.includes('access_denied')) {
        throw new Error(
          'The Gemini Flash service is not enabled for this project yet. Please activate AI access in your project settings.'
        );
      }

      throw error;
    }
  }

  throw lastError || new Error('Failed to generate structured JSON response.');
}
