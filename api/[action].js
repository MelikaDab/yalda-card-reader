import { createHandler } from '../server.js';
import { createReader } from '../reading.js';

// A serverless instance must never generate or print an access code. Until both
// production settings are present, only search and the sample are available.
const code = process.env.ACCESS_CODE?.trim();
const key = process.env.OPENAI_API_KEY?.trim();
const configured = Boolean(key && /^\d{8,12}$/.test(code));

export default createHandler({
  code,
  read: configured ? createReader(key, process.env.OPENAI_MODEL) : null,
});
