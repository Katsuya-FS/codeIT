export function courseModuleLanguage(title: string) {
  if (/c#|csharp/i.test(title)) return 'csharp';
  if (/python/i.test(title)) return 'python';
  if (/java/i.test(title)) return 'java';
  return 'general';
}
