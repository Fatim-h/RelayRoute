import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { runDailyRollover } from '../core/rollover';

export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    const result = await runDailyRollover();
    return c.json<UiResponse>(
      {
        showToast: result.skipped
          ? `Route for ${result.date} already exists!`
          : `Started ${result.theme} (${result.date})!`,
      },
      200
    );
  } catch (error) {
    console.error(`Error starting route: ${error}`);
    return c.json<UiResponse>(
      {
        showToast:
          error instanceof Error ? error.message : 'Failed to start route.',
      },
      400
    );
  }
});

menu.post('/example-form', async (c) => {
  return c.json<UiResponse>(
    {
      showForm: {
        name: 'exampleForm',
        form: {
          title: 'Example form',
          fields: [{ name: 'message', label: 'Message', type: 'string' }],
        },
      },
    },
    200
  );
});