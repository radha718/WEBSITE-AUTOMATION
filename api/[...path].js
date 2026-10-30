import { handleApiRequest } from '../server.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  return handleApiRequest(req, res);
}

