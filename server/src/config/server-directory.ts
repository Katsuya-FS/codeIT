import { resolve } from 'node:path';

export function lessonUploadDirectory(configuredDirectory?: string) {
  // The upload directory is runtime data, which can live outside the application tree.
  return resolve(/* turbopackIgnore: true */ process.cwd(), configuredDirectory || './uploads/lesson-submissions');
}
