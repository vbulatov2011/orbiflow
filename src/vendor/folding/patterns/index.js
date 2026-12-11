// patterns/index.js — Built-in shape patterns for unfolding (trimmed to default 'paisley').
import * as paisley from './paisley.js';

/** [{ meta: { key, label, hint }, find }]: Paisley. Frozen. */
export const SHAPE_PATTERNS = Object.freeze([paisley].map((m) => Object.freeze({
  meta: Object.freeze({ key: m.meta.key, label: m.meta.label, hint: m.meta.hint }), find: m.find,
})));
