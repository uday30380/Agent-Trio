import { describe, it, expect, vi, beforeEach } from 'vitest';

const generateContentMock = vi.fn();
const getGenerativeModelMock = vi.fn(() => ({
  generateContent: generateContentMock,
}));

vi.mock('firebase/ai', () => ({
  getGenerativeModel: (...args) => getGenerativeModelMock(...args),
}));

vi.mock('./config.js', () => ({
  ai: { mockAi: true },
  isFirebaseConfigured: true,
}));

import { generateStructuredJson, safeJsonParse } from './ai.js';

describe('safeJsonParse', () => {
  it('parses fenced markdown JSON and extracts embedded JSON objects', () => {
    expect(safeJsonParse('```json\n{"ok":true}\n```')).toEqual({ ok: true });
    expect(safeJsonParse('Here is output: {"count":2} done.')).toEqual({ count: 2 });
  });

  it('throws cleanly on empty or invalid text', () => {
    expect(() => safeJsonParse('')).toThrow(/Empty response/);
    expect(() => safeJsonParse('plain text without braces')).toThrow();
  });
});

describe('generateStructuredJson', () => {
  beforeEach(() => {
    generateContentMock.mockReset();
    getGenerativeModelMock.mockClear();
  });

  it('retries once when first response contains malformed JSON', async () => {
    generateContentMock
      .mockResolvedValueOnce({ response: { text: () => 'not valid json' } })
      .mockResolvedValueOnce({ response: { text: () => '{"verdict":"APPROVED"}' } });

    const res = await generateStructuredJson({
      systemInstruction: 'Return JSON',
      prompt: 'Audit event',
      responseSchema: {},
      temperature: 0.2,
    });
    expect(res.data).toEqual({ verdict: 'APPROVED' });
    expect(generateContentMock).toHaveBeenCalledTimes(2);
  });

  it('retries without temperature when backend rejects sampling params (400)', async () => {
    generateContentMock
      .mockRejectedValueOnce(new Error('400 unsupported field temperature'))
      .mockResolvedValueOnce({ response: { text: () => '{"ok":1}' } });

    const res = await generateStructuredJson({
      systemInstruction: 'Return JSON',
      prompt: 'Generate schedule',
      responseSchema: {},
      temperature: 0.4,
    });
    expect(res.data).toEqual({ ok: 1 });
    expect(getGenerativeModelMock.mock.calls[1][1].generationConfig.temperature).toBeUndefined();
  });

  it('maps 429 quota, 401 App Check, and 403 disabled API errors clearly', async () => {
    generateContentMock.mockRejectedValueOnce(new Error('[429 Too Many Requests] quota exceeded'));
    await expect(
      generateStructuredJson({ systemInstruction: 'S', prompt: 'P', responseSchema: {} })
    ).rejects.toThrow(/429/);

    generateContentMock.mockRejectedValueOnce(new Error('[401 Unauthorized] Firebase App Check token'));
    await expect(
      generateStructuredJson({ systemInstruction: 'S', prompt: 'P', responseSchema: {} })
    ).rejects.toThrow(/401/);

    generateContentMock.mockRejectedValueOnce(new Error('[403] firebasevertexai.googleapis.com'));
    await expect(
      generateStructuredJson({ systemInstruction: 'S', prompt: 'P', responseSchema: {} })
    ).rejects.toThrow(/not enabled/);
  });
});
