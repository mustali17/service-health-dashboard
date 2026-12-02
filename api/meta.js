import { meta } from '../src/api.js';

export default function handler(req, res) {
  res.status(200).json(meta);
}
