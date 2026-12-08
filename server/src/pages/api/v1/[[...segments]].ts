import 'reflect-metadata';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getApiHandler } from '../../../http/runtime';

export const config = { api: { bodyParser: false, responseLimit: false } };

export default async function handler(request: NextApiRequest, response: NextApiResponse) {
  const api = await getApiHandler();
  await api(request, response);
}
