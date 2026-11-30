const TOKEN_PATTERN = /\s*(floor\(|\d+|[F+\-*/()])/giy;

/**
 * @param {string} formula
 * @returns {string[] | null}
 */
function tokenize(formula) {
  const tokens = [];
  let end = 0;
  TOKEN_PATTERN.lastIndex = 0;
  let match;
  while ((match = TOKEN_PATTERN.exec(formula))) {
    const token = match[1].toLowerCase();
    tokens.push(token === 'f' ? 'F' : token);
    end = TOKEN_PATTERN.lastIndex;
  }
  return formula.slice(end).trim() ? null : tokens;
}

/**
 * @param {string[]} tokens
 * @param {number} force
 * @returns {number}
 */
function evaluateTokens(tokens, force) {
  const ctx = { tokens, pos: 0, force };
  const value = parseExpression(ctx);
  if (ctx.pos !== tokens.length) throw new Error('unexpected token');
  return value;
}

/** @param {{ tokens: string[], pos: number, force: number }} ctx @returns {number} */
function parseExpression(ctx) {
  let left = parseTerm(ctx);
  while (ctx.tokens[ctx.pos] === '+' || ctx.tokens[ctx.pos] === '-') {
    const op = ctx.tokens[ctx.pos++];
    const right = parseTerm(ctx);
    left = op === '+' ? left + right : left - right;
  }
  return left;
}

/** @param {{ tokens: string[], pos: number, force: number }} ctx @returns {number} */
function parseTerm(ctx) {
  let left = parseFactor(ctx);
  while (ctx.tokens[ctx.pos] === '*' || ctx.tokens[ctx.pos] === '/') {
    const op = ctx.tokens[ctx.pos++];
    const right = parseFactor(ctx);
    left = op === '*' ? left * right : left / right;
  }
  return left;
}

/** @param {{ tokens: string[], pos: number, force: number }} ctx @returns {number} */
function parseFactor(ctx) {
  const token = ctx.tokens[ctx.pos++];
  if (token === 'F') return ctx.force;
  if (token === '-') return -parseFactor(ctx);
  if (token === '(' || token === 'floor(') {
    const value = parseExpression(ctx);
    if (ctx.tokens[ctx.pos++] !== ')') throw new Error('missing )');
    return token === 'floor(' ? Math.floor(value) : value;
  }
  if (token !== undefined && /^\d+$/.test(token)) return parseInt(token, 10);
  throw new Error('unexpected token');
}

/**
 * @param {string} formula
 * @param {number} force
 * @returns {number}
 */
export function evaluateForceFormula(formula, force) {
  if (!formula || typeof formula !== 'string') return 0;
  const tokens = tokenize(formula);
  if (!tokens) return 0;
  try {
    const result = evaluateTokens(tokens, force);
    return Number.isFinite(result) ? Math.max(0, Math.floor(result)) : 0;
  } catch {
    return 0;
  }
}

/**
 * @param {unknown} formula
 * @returns {boolean}
 */
export function isValidForceFormula(formula) {
  if (typeof formula !== 'string') return false;
  const tokens = tokenize(formula);
  if (!tokens?.includes('F')) return false;
  try {
    return Number.isFinite(evaluateTokens(tokens, 1));
  } catch {
    return false;
  }
}

/**
 * @param {{ value: number, formula: string }} attr
 * @param {number} force
 * @returns {number}
 */
export function resolveAttribute(attr, force) {
  if (attr.formula) return evaluateForceFormula(attr.formula, force);
  return attr.value ?? 0;
}

/**
 * @param {string} value
 * @returns {boolean}
 */
export function isForceFormula(value) {
  if (typeof value !== 'string') return false;
  return /F/i.test(value);
}
