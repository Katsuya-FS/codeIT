import 'reflect-metadata';

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.CODEIT_SERVER_START === '1') {
    try {
      const { getApiHandler } = await import('./http/runtime');
      await getApiHandler();
    } catch (error) {
      console.error('Could not start the CodeIT API.', error);
      process.exit(1);
    }
  }
}
