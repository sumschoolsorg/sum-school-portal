import { expect, test } from '@playwright/test';

test.describe('Public lookup API request validation', () => {
  for (const endpoint of ['/api/results/lookup', '/api/admissions/track']) {
    test(`${endpoint} returns 400 for malformed JSON`, async ({ request }) => {
      const response = await request.post(endpoint, {
        data: '{',
        headers: { 'content-type': 'application/json' },
      });

      expect(response.status()).toBe(400);
      expect(await response.json()).toMatchObject({ success: false });
    });
  }

  test('/api/admissions/track accepts 45-char UUID-based application numbers without 400 validation error', async ({ request }) => {
    const response = await request.post('/api/admissions/track', {
      data: {
        applicationNumber: 'ADM-2026-123E4567-E89B-12D3-A456-426614174000',
        phone: '9876543210',
      },
    });

    expect(response.status()).not.toBe(400);
  });
});

test.describe('AI API authentication guards', () => {
  test('POST /api/ai/chat rejects unauthenticated callers with 401', async ({ request }) => {
    const response = await request.post('/api/ai/chat', {
      data: { prompt: 'Test prompt' },
    });
    expect(response.status()).toBe(401);
  });

  test('GET and POST /api/ai/settings reject unauthenticated callers with 401', async ({ request }) => {
    const getRes = await request.get('/api/ai/settings');
    expect(getRes.status()).toBe(401);

    const postRes = await request.post('/api/ai/settings', {
      data: { defaultProvider: 'gemini' },
    });
    expect(postRes.status()).toBe(401);
  });

  test('POST /api/ai/test-connection rejects unauthenticated callers with 401', async ({ request }) => {
    const response = await request.post('/api/ai/test-connection', {
      data: { provider: 'gemini', apiKey: 'AIzaSyFakeKey1234567890' },
    });
    expect(response.status()).toBe(401);
  });
});
