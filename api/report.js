import { report } from '../src/api.js';

export default function handler(req, res) {
  const { code, body } = report(req.query);
  res.status(code).json(body);
}
