import type { ServerResponse } from 'node:http';

export function sendPdf(response: ServerResponse, file: { buffer: Buffer; fileName: string }) {
  const safeName = file.fileName.replace(/[\r\n"]/g, '_');
  response.setHeader('Content-Type', 'application/pdf');
  response.setHeader('Content-Length', file.buffer.length);
  response.setHeader('Content-Disposition', `inline; filename="lesson.pdf"; filename*=UTF-8''${encodeURIComponent(safeName)}`);
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Cache-Control', 'private, no-store');
  response.end(file.buffer);
}
