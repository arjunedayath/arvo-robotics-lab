/**
 * ARVO Arduino C++ Subset Compiler & Resumable Virtual Machine
 *
 * Uses a real lexer + recursive-descent parser + generator-based AST executor
 * so delay(), loops, functions, if/else, and hardware I/O behave accurately
 * without freezing the UI thread.
 */

import { distanceToEchoMicros } from './physicsWorld.js';

const PIN_CONSTANTS = {
  HIGH: 1,
  LOW: 0,
  INPUT: 0,
  OUTPUT: 1,
  INPUT_PULLUP: 2,
  LED_BUILTIN: 13,
  DHT11: 11,
  DHT22: 22,
  SSD1306_SWITCHCAPVCC: 2,
  A0: 'A0',
  A1: 'A1',
  A2: 'A2',
  A3: 'A3',
  A4: 'A4',
  A5: 'A5',
};

const TYPE_KEYWORDS = new Set([
  'void', 'int', 'long', 'float', 'double', 'bool', 'boolean', 'byte', 'char', 'String', 'unsigned', 'const',
]);

const OBJECT_TYPES = new Set([
  'LiquidCrystal_I2C', 'DHT', 'Servo', 'Adafruit_SSD1306',
]);

export function normalizePin(raw, mcuType = 'arduino_uno') {
  if (typeof raw === 'string') {
    if (/^A[0-5]$/i.test(raw)) return raw.toUpperCase();
    if (/^D\d+$/i.test(raw)) return raw.toUpperCase();
    const num = Number(raw);
    if (!Number.isNaN(num)) return normalizePin(num, mcuType);
    return raw;
  }
  const n = Math.trunc(Number(raw));
  if (mcuType === 'esp32') {
    if (n === 34) return 'A0';
    return `D${n}`;
  }
  if (n >= 14 && n <= 19) return `A${n - 14}`;
  return `D${n}`;
}

export function normalizeAnalogPin(raw, mcuType = 'arduino_uno') {
  if (typeof raw === 'string' && /^A[0-5]$/i.test(raw)) return raw.toUpperCase();
  const n = Math.trunc(Number(raw));
  if (mcuType === 'esp32') {
    if (n === 34 || n === 0) return 'D34';
    if (n === 35) return 'D35';
    if (n === 32) return 'D32';
    if (n === 33) return 'D33';
    if (n === 36) return 'VP';
    if (n === 39) return 'VN';
    return `D${n}`;
  }
  if (n >= 0 && n <= 5) return `A${n}`;
  if (n >= 14 && n <= 19) return `A${n - 14}`;
  return `A${n}`;
}

function preprocessCode(source) {
  const lines = source.split(/\r?\n/);
  const defines = new Map();
  const includes = [];
  const cleanedLines = [];

  // Strip block comments first while preserving line count
  const noBlock = source.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  const rawLines = noBlock.split(/\r?\n/);

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i].replace(/\/\/.*$/, '');
    const trimmed = line.trim();
    if (trimmed.startsWith('#include')) {
      includes.push(trimmed);
      cleanedLines.push('');
      continue;
    }
    const defMatch = trimmed.match(/^#define\s+([A-Za-z_]\w*)\s+(.+)$/);
    if (defMatch) {
      defines.set(defMatch[1], defMatch[2].trim());
      cleanedLines.push('');
      continue;
    }
    if (trimmed.startsWith('#')) {
      cleanedLines.push('');
      continue;
    }
    cleanedLines.push(line);
  }

  // Apply #define macro substitutions (token-boundary safe)
  let code = cleanedLines.join('\n');
  for (const [name, val] of defines.entries()) {
    const re = new RegExp(`\\b${name}\\b`, 'g');
    code = code.replace(re, val);
  }
  return { code, includes, defines, lineCount: lines.length };
}

function tokenize(code) {
  const tokens = [];
  let i = 0;
  let line = 1;

  while (i < code.length) {
    const ch = code[i];
    if (ch === '\n') {
      line++;
      i++;
      continue;
    }
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // String literal
    if (ch === '"') {
      let str = '';
      i++;
      while (i < code.length && code[i] !== '"') {
        if (code[i] === '\\' && i + 1 < code.length) {
          const esc = code[i + 1];
          if (esc === 'n') str += '\n';
          else if (esc === 't') str += '\t';
          else str += esc;
          i += 2;
        } else {
          if (code[i] === '\n') line++;
          str += code[i++];
        }
      }
      if (code[i] !== '"') throw new SyntaxError(`Line ${line}: Unterminated string literal`);
      i++;
      tokens.push({ type: 'STRING', value: str, line });
      continue;
    }

    // Char literal
    if (ch === "'") {
      i++;
      let val = '';
      if (code[i] === '\\' && i + 1 < code.length) {
        const esc = code[i + 1];
        val = esc === 'n' ? '\n' : esc === 't' ? '\t' : esc;
        i += 2;
      } else {
        val = code[i++];
      }
      if (code[i] !== "'") throw new SyntaxError(`Line ${line}: Unterminated char literal`);
      i++;
      tokens.push({ type: 'STRING', value: val, line });
      continue;
    }

    // Numbers (hex or decimal/float)
    if (/[0-9]/.test(ch)) {
      let numStr = '';
      if (ch === '0' && (code[i + 1] === 'x' || code[i + 1] === 'X')) {
        numStr = '0x';
        i += 2;
        while (i < code.length && /[0-9a-fA-F]/.test(code[i])) numStr += code[i++];
        tokens.push({ type: 'NUMBER', value: parseInt(numStr, 16), line });
      } else {
        while (i < code.length && /[0-9.]/.test(code[i])) numStr += code[i++];
        tokens.push({ type: 'NUMBER', value: parseFloat(numStr), line });
      }
      continue;
    }

    // Identifiers & keywords
    if (/[A-Za-z_]/.test(ch)) {
      let ident = '';
      while (i < code.length && /[A-Za-z0-9_]/.test(code[i])) ident += code[i++];
      if (ident === 'true') tokens.push({ type: 'BOOL', value: true, line });
      else if (ident === 'false') tokens.push({ type: 'BOOL', value: false, line });
      else tokens.push({ type: 'IDENT', value: ident, line });
      continue;
    }

    // Multi-char operators
    const two = code.slice(i, i + 2);
    if (['==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/='].includes(two)) {
      tokens.push({ type: 'OP', value: two, line });
      i += 2;
      continue;
    }

    // Single-char punctuators / operators
    if ('(){}[];,.+-*/%<>=!&?:'.includes(ch)) {
      tokens.push({ type: 'OP', value: ch, line });
      i++;
      continue;
    }

    throw new SyntaxError(`Line ${line}: Unexpected character '${ch}'`);
  }

  tokens.push({ type: 'EOF', value: '', line });
  return tokens;
}

class Parser {
  constructor(tokens) {
    this.tokens = tokens;
    this.pos = 0;
  }
  peek(offset = 0) {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
  }
  next() {
    return this.tokens[this.pos++];
  }
  expect(type, value) {
    const t = this.peek();
    if (t.type !== type || (value !== undefined && t.value !== value)) {
      throw new SyntaxError(`Line ${t.line}: Expected '${value ?? type}' but found '${t.value || t.type}'`);
    }
    return this.next();
  }
  match(type, value) {
    const t = this.peek();
    if (t.type === type && (value === undefined || t.value === value)) {
      this.pos++;
      return t;
    }
    return null;
  }

  isTypeStart(offset = 0) {
    const t = this.peek(offset);
    return t.type === 'IDENT' && (TYPE_KEYWORDS.has(t.value) || OBJECT_TYPES.has(t.value));
  }

  consumeType() {
    let parts = [];
    while (this.peek().type === 'IDENT' && (TYPE_KEYWORDS.has(this.peek().value) || OBJECT_TYPES.has(this.peek().value))) {
      parts.push(this.next().value);
    }
    return parts.join(' ');
  }

  parseProgram() {
    const globals = [];
    const functions = new Map();

    while (this.peek().type !== 'EOF') {
      if (!this.isTypeStart()) {
        const t = this.peek();
        throw new SyntaxError(`Line ${t.line}: Expected declaration, found '${t.value}'`);
      }
      const typeName = this.consumeType();
      const nameTok = this.expect('IDENT');

      // Function declaration: type name(params) { ... }
      if (this.match('OP', '(')) {
        // Object constructor like LiquidCrystal_I2C lcd(0x27, 16, 2);
        if (OBJECT_TYPES.has(typeName)) {
          const args = this.parseArgList();
          this.expect('OP', ';');
          globals.push({ kind: 'ObjectDecl', className: typeName, name: nameTok.value, args, line: nameTok.line });
        } else {
          const params = [];
          if (!this.match('OP', ')')) {
            do {
              this.consumeType();
              const pName = this.expect('IDENT');
              params.push(pName.value);
            } while (this.match('OP', ','));
            this.expect('OP', ')');
          }
          const body = this.parseBlock();
          functions.set(nameTok.value, { name: nameTok.value, returnType: typeName, params, body });
        }
      } else if (OBJECT_TYPES.has(typeName)) {
        this.expect('OP', ';');
        globals.push({ kind: 'ObjectDecl', className: typeName, name: nameTok.value, args: [], line: nameTok.line });
      } else {
        // Global variable declaration
        let init = null;
        if (this.match('OP', '=')) {
          init = this.parseExpression();
        }
        this.expect('OP', ';');
        globals.push({ kind: 'VarDecl', varType: typeName, name: nameTok.value, init, line: nameTok.line });
      }
    }

    return { globals, functions };
  }

  parseBlock() {
    this.expect('OP', '{');
    const stmts = [];
    while (!this.match('OP', '}')) {
      if (this.peek().type === 'EOF') {
        throw new SyntaxError(`Line ${this.peek().line}: Unclosed '{' block`);
      }
      stmts.push(this.parseStatement());
    }
    return { kind: 'Block', stmts };
  }

  parseStatement() {
    const t = this.peek();
    if (t.type === 'OP' && t.value === '{') return this.parseBlock();
    if (t.type === 'OP' && t.value === ';') {
      this.next();
      return { kind: 'Empty' };
    }

    if (t.type === 'IDENT' && t.value === 'if') {
      this.next();
      this.expect('OP', '(');
      const test = this.parseExpression();
      this.expect('OP', ')');
      const consequent = this.parseStatement();
      let alternate = null;
      if (this.peek().type === 'IDENT' && this.peek().value === 'else') {
        this.next();
        alternate = this.parseStatement();
      }
      return { kind: 'If', test, consequent, alternate, line: t.line };
    }

    if (t.type === 'IDENT' && t.value === 'while') {
      this.next();
      this.expect('OP', '(');
      const test = this.parseExpression();
      this.expect('OP', ')');
      const body = this.parseStatement();
      return { kind: 'While', test, body, line: t.line };
    }

    if (t.type === 'IDENT' && t.value === 'for') {
      this.next();
      this.expect('OP', '(');
      let init = null;
      if (!this.match('OP', ';')) {
        if (this.isTypeStart()) {
          const vt = this.consumeType();
          const nm = this.expect('IDENT');
          let ex = null;
          if (this.match('OP', '=')) ex = this.parseExpression();
          this.expect('OP', ';');
          init = { kind: 'VarDecl', varType: vt, name: nm.value, init: ex };
        } else {
          init = { kind: 'ExprStmt', expr: this.parseExpression() };
          this.expect('OP', ';');
        }
      }
      let test = null;
      if (!this.match('OP', ';')) {
        test = this.parseExpression();
        this.expect('OP', ';');
      }
      let update = null;
      if (!this.match('OP', ')')) {
        update = this.parseExpression();
        this.expect('OP', ')');
      }
      const body = this.parseStatement();
      return { kind: 'For', init, test, update, body, line: t.line };
    }

    if (t.type === 'IDENT' && t.value === 'return') {
      this.next();
      let argument = null;
      if (!this.match('OP', ';')) {
        argument = this.parseExpression();
        this.expect('OP', ';');
      }
      return { kind: 'Return', argument, line: t.line };
    }

    if (t.type === 'IDENT' && (t.value === 'break' || t.value === 'continue')) {
      this.next();
      this.expect('OP', ';');
      return { kind: t.value === 'break' ? 'Break' : 'Continue', line: t.line };
    }

    if (this.isTypeStart()) {
      const vt = this.consumeType();
      const nm = this.expect('IDENT');
      if (this.match('OP', '(')) {
        const args = this.parseArgList();
        this.expect('OP', ';');
        return { kind: 'ObjectDecl', className: vt, name: nm.value, args, line: t.line };
      }
      if (OBJECT_TYPES.has(vt)) {
        this.expect('OP', ';');
        return { kind: 'ObjectDecl', className: vt, name: nm.value, args: [], line: t.line };
      }
      let init = null;
      if (this.match('OP', '=')) init = this.parseExpression();
      this.expect('OP', ';');
      return { kind: 'VarDecl', varType: vt, name: nm.value, init, line: t.line };
    }

    const expr = this.parseExpression();
    this.expect('OP', ';');
    return { kind: 'ExprStmt', expr, line: t.line };
  }

  parseArgList() {
    const args = [];
    if (!this.match('OP', ')')) {
      do {
        args.push(this.parseExpression());
      } while (this.match('OP', ','));
      this.expect('OP', ')');
    }
    return args;
  }

  parseExpression() {
    return this.parseAssignment();
  }

  parseAssignment() {
    const left = this.parseTernary();
    const op = this.peek();
    if (op.type === 'OP' && ['=', '+=', '-=', '*=', '/='].includes(op.value)) {
      this.next();
      const right = this.parseAssignment();
      return { kind: 'Assign', op: op.value, left, right, line: op.line };
    }
    return left;
  }

  parseTernary() {
    const cond = this.parseOr();
    if (this.match('OP', '?')) {
      const consequent = this.parseExpression();
      this.expect('OP', ':');
      const alternate = this.parseTernary();
      return { kind: 'Ternary', cond, consequent, alternate };
    }
    return cond;
  }

  parseOr() {
    let left = this.parseAnd();
    while (this.match('OP', '||')) {
      left = { kind: 'Binary', op: '||', left, right: this.parseAnd() };
    }
    return left;
  }

  parseAnd() {
    let left = this.parseEquality();
    while (this.match('OP', '&&')) {
      left = { kind: 'Binary', op: '&&', left, right: this.parseEquality() };
    }
    return left;
  }

  parseEquality() {
    let left = this.parseComparison();
    while (this.peek().type === 'OP' && (this.peek().value === '==' || this.peek().value === '!=')) {
      const op = this.next().value;
      left = { kind: 'Binary', op, left, right: this.parseComparison() };
    }
    return left;
  }

  parseComparison() {
    let left = this.parseTerm();
    while (this.peek().type === 'OP' && ['<', '<=', '>', '>='].includes(this.peek().value)) {
      const op = this.next().value;
      left = { kind: 'Binary', op, left, right: this.parseTerm() };
    }
    return left;
  }

  parseTerm() {
    let left = this.parseFactor();
    while (this.peek().type === 'OP' && (this.peek().value === '+' || this.peek().value === '-')) {
      const op = this.next().value;
      left = { kind: 'Binary', op, left, right: this.parseFactor() };
    }
    return left;
  }

  parseFactor() {
    let left = this.parseUnary();
    while (this.peek().type === 'OP' && ['*', '/', '%'].includes(this.peek().value)) {
      const op = this.next().value;
      left = { kind: 'Binary', op, left, right: this.parseUnary() };
    }
    return left;
  }

  parseUnary() {
    const t = this.peek();
    if (t.type === 'OP' && ['!', '-', '+', '++', '--'].includes(t.value)) {
      this.next();
      return { kind: 'Unary', op: t.value, argument: this.parseUnary() };
    }
    if (t.type === 'OP' && t.value === '&') {
      this.next();
      return this.parseUnary();
    }
    // Simple C-style cast like (float)x
    if (t.type === 'OP' && t.value === '(' && this.isTypeStart(1)) {
      this.next();
      const castType = this.consumeType();
      this.expect('OP', ')');
      return { kind: 'Cast', castType, argument: this.parseUnary() };
    }
    return this.parsePostfix();
  }

  parsePostfix() {
    let expr = this.parsePrimary();
    while (true) {
      if (this.match('OP', '.')) {
        const prop = this.expect('IDENT').value;
        if (this.match('OP', '(')) {
          const args = this.parseArgList();
          expr = { kind: 'MethodCall', object: expr, method: prop, args };
        } else {
          expr = { kind: 'Member', object: expr, property: prop };
        }
      } else if (this.match('OP', '(')) {
        const args = this.parseArgList();
        expr = { kind: 'Call', callee: expr, args };
      } else if (this.peek().type === 'OP' && (this.peek().value === '++' || this.peek().value === '--')) {
        const op = this.next().value;
        expr = { kind: 'Update', op, argument: expr };
      } else {
        break;
      }
    }
    return expr;
  }

  parsePrimary() {
    const t = this.peek();
    if (t.type === 'NUMBER' || t.type === 'STRING' || t.type === 'BOOL') {
      this.next();
      return { kind: 'Literal', value: t.value };
    }
    if (t.type === 'IDENT') {
      this.next();
      return { kind: 'Ident', name: t.value, line: t.line };
    }
    if (this.match('OP', '(')) {
      const expr = this.parseExpression();
      this.expect('OP', ')');
      return expr;
    }
    throw new SyntaxError(`Line ${t.line}: Unexpected token '${t.value || t.type}'`);
  }
}

export function compileSketch(source) {
  const { code, includes } = preprocessCode(source);
  const tokens = tokenize(code);
  const parser = new Parser(tokens);
  const ast = parser.parseProgram();
  if (!ast.functions.has('setup') && !ast.functions.has('loop')) {
    throw new SyntaxError('Sketch must define void setup() and void loop()');
  }
  return { ast, includes };
}

export class ArduinoVM {
  constructor(compiled, hwBridge) {
    this.ast = compiled.ast;
    this.hw = hwBridge;
    this.globalScope = new Map();
    this.objects = new Map();
    this.simMillis = 0;
    this.waitRemainingMs = 0;
    this.halted = false;
    this.error = null;
    this.runner = null;
    this._initGlobals();
    this.runner = this._createMainCoroutine();
  }

  _initGlobals() {
    for (const [k, v] of Object.entries(PIN_CONSTANTS)) {
      this.globalScope.set(k, v);
    }
    for (const decl of this.ast.globals) {
      if (decl.kind === 'ObjectDecl') {
        const args = decl.args.map((a) => this._evalSyncConst(a));
        this.objects.set(decl.name, { className: decl.className, args, state: {} });
        this.globalScope.set(decl.name, { __objName: decl.name, className: decl.className, args });
      } else if (decl.kind === 'VarDecl') {
        const val = decl.init ? this._evalSyncConst(decl.init) : 0;
        this.globalScope.set(decl.name, val);
      }
    }
  }

  _evalSyncConst(node) {
    if (!node) return 0;
    if (node.kind === 'Literal') return node.value;
    if (node.kind === 'Ident') return this.globalScope.get(node.name) ?? 0;
    if (node.kind === 'Unary') {
      const v = this._evalSyncConst(node.argument);
      if (node.op === '-') return -v;
      if (node.op === '!') return !v;
      return v;
    }
    if (node.kind === 'Binary') {
      const l = this._evalSyncConst(node.left);
      const r = this._evalSyncConst(node.right);
      switch (node.op) {
        case '+': return l + r;
        case '-': return l - r;
        case '*': return l * r;
        case '/': return r !== 0 ? l / r : 0;
        default: return 0;
      }
    }
    return 0;
  }

  _lookupScope(scopes, name) {
    for (let i = scopes.length - 1; i >= 0; i--) {
      if (scopes[i].has(name)) return scopes[i];
    }
    return this.globalScope;
  }

  *_createMainCoroutine() {
    const setupFn = this.ast.functions.get('setup');
    const loopFn = this.ast.functions.get('loop');
    if (setupFn) {
      yield* this._execFunction(setupFn, []);
    }
    while (!this.halted && loopFn) {
      const beforeMillis = this.simMillis;
      yield* this._execFunction(loopFn, []);
      // Ensure loop() yields at least 10ms per iteration if user wrote no delay()
      if (this.simMillis === beforeMillis) {
        yield { type: 'delay', ms: 20 };
      }
    }
  }

  *_execFunction(fn, args) {
    const fnScope = new Map();
    fn.params.forEach((p, idx) => fnScope.set(p, args[idx] ?? 0));
    const scopes = [this.globalScope, fnScope];
    const signal = yield* this._execBlock(fn.body, scopes);
    if (signal && signal.type === 'return') return signal.value;
    return 0;
  }

  *_execBlock(block, scopes) {
    const local = new Map();
    const nextScopes = [...scopes, local];
    for (const stmt of block.stmts) {
      const res = yield* this._execStmt(stmt, nextScopes);
      if (res && (res.type === 'return' || res.type === 'break' || res.type === 'continue')) {
        return res;
      }
    }
    return null;
  }

  *_execStmt(stmt, scopes) {
    yield { type: 'tick' };
    switch (stmt.kind) {
      case 'Empty':
        return null;
      case 'Block':
        return yield* this._execBlock(stmt, scopes);
      case 'VarDecl': {
        const val = stmt.init ? yield* this._evalExpr(stmt.init, scopes) : 0;
        scopes[scopes.length - 1].set(stmt.name, val);
        return null;
      }
      case 'ObjectDecl': {
        const args = [];
        for (const a of stmt.args) args.push(yield* this._evalExpr(a, scopes));
        this.objects.set(stmt.name, { className: stmt.className, args, state: {} });
        scopes[scopes.length - 1].set(stmt.name, { __objName: stmt.name, className: stmt.className, args });
        return null;
      }
      case 'ExprStmt':
        yield* this._evalExpr(stmt.expr, scopes);
        return null;
      case 'If': {
        const cond = yield* this._evalExpr(stmt.test, scopes);
        if (cond) return yield* this._execStmt(stmt.consequent, scopes);
        if (stmt.alternate) return yield* this._execStmt(stmt.alternate, scopes);
        return null;
      }
      case 'While': {
        let guard = 0;
        while (yield* this._evalExpr(stmt.test, scopes)) {
          if (++guard > 2000) {
            yield { type: 'delay', ms: 20 };
            guard = 0;
          }
          const sig = yield* this._execStmt(stmt.body, scopes);
          if (sig?.type === 'break') break;
          if (sig?.type === 'return') return sig;
        }
        return null;
      }
      case 'For': {
        const forScope = new Map();
        const fScopes = [...scopes, forScope];
        if (stmt.init) yield* this._execStmt(stmt.init, fScopes);
        let guard = 0;
        while (!stmt.test || (yield* this._evalExpr(stmt.test, fScopes))) {
          if (++guard > 2000) {
            yield { type: 'delay', ms: 20 };
            guard = 0;
          }
          const sig = yield* this._execStmt(stmt.body, fScopes);
          if (sig?.type === 'break') break;
          if (sig?.type === 'return') return sig;
          if (stmt.update) yield* this._evalExpr(stmt.update, fScopes);
        }
        return null;
      }
      case 'Return': {
        const value = stmt.argument ? yield* this._evalExpr(stmt.argument, scopes) : 0;
        return { type: 'return', value };
      }
      case 'Break':
        return { type: 'break' };
      case 'Continue':
        return { type: 'continue' };
      default:
        return null;
    }
  }

  *_evalExpr(expr, scopes) {
    switch (expr.kind) {
      case 'Literal':
        return expr.value;
      case 'Ident': {
        const sc = this._lookupScope(scopes, expr.name);
        return sc.has(expr.name) ? sc.get(expr.name) : 0;
      }
      case 'Cast': {
        const v = yield* this._evalExpr(expr.argument, scopes);
        if (expr.castType === 'int' || expr.castType === 'long') return Math.trunc(Number(v) || 0);
        if (expr.castType === 'float' || expr.castType === 'double') return Number(v) || 0;
        if (expr.castType === 'String') return String(v);
        return v;
      }
      case 'Unary': {
        if (expr.op === '++' || expr.op === '--') {
          if (expr.argument.kind === 'Ident') {
            const sc = this._lookupScope(scopes, expr.argument.name);
            const next = (Number(sc.get(expr.argument.name)) || 0) + (expr.op === '++' ? 1 : -1);
            sc.set(expr.argument.name, next);
            return next;
          }
        }
        const v = yield* this._evalExpr(expr.argument, scopes);
        if (expr.op === '-') return -Number(v);
        if (expr.op === '+') return +Number(v);
        if (expr.op === '!') return !v;
        return v;
      }
      case 'Update': {
        if (expr.argument.kind === 'Ident') {
          const sc = this._lookupScope(scopes, expr.argument.name);
          const cur = Number(sc.get(expr.argument.name)) || 0;
          sc.set(expr.argument.name, cur + (expr.op === '++' ? 1 : -1));
          return cur;
        }
        return 0;
      }
      case 'Assign': {
        const val = yield* this._evalExpr(expr.right, scopes);
        if (expr.left.kind === 'Ident') {
          const sc = this._lookupScope(scopes, expr.left.name);
          const cur = sc.get(expr.left.name) ?? 0;
          let next = val;
          if (expr.op === '+=') next = (typeof cur === 'string' || typeof val === 'string') ? String(cur) + String(val) : Number(cur) + Number(val);
          else if (expr.op === '-=') next = Number(cur) - Number(val);
          else if (expr.op === '*=') next = Number(cur) * Number(val);
          else if (expr.op === '/=') next = Number(val) !== 0 ? Number(cur) / Number(val) : 0;
          sc.set(expr.left.name, next);
          return next;
        }
        return val;
      }
      case 'Ternary': {
        const c = yield* this._evalExpr(expr.cond, scopes);
        return c ? yield* this._evalExpr(expr.consequent, scopes) : yield* this._evalExpr(expr.alternate, scopes);
      }
      case 'Binary': {
        if (expr.op === '&&') {
          const l = yield* this._evalExpr(expr.left, scopes);
          return l ? Boolean(yield* this._evalExpr(expr.right, scopes)) : false;
        }
        if (expr.op === '||') {
          const l = yield* this._evalExpr(expr.left, scopes);
          return l ? true : Boolean(yield* this._evalExpr(expr.right, scopes));
        }
        const l = yield* this._evalExpr(expr.left, scopes);
        const r = yield* this._evalExpr(expr.right, scopes);
        switch (expr.op) {
          case '+': return (typeof l === 'string' || typeof r === 'string') ? String(l) + String(r) : Number(l) + Number(r);
          case '-': return Number(l) - Number(r);
          case '*': return Number(l) * Number(r);
          case '/': return Number(r) !== 0 ? Number(l) / Number(r) : NaN;
          case '%': return Number(r) !== 0 ? Number(l) % Number(r) : 0;
          case '<': return l < r;
          case '<=': return l <= r;
          case '>': return l > r;
          case '>=': return l >= r;
          case '==': return l == r;
          case '!=': return l != r;
          default: return 0;
        }
      }
      case 'Call': {
        const fnName = expr.callee.kind === 'Ident' ? expr.callee.name : '';
        const args = [];
        for (const a of expr.args) args.push(yield* this._evalExpr(a, scopes));

        // Delay calls yield virtual time
        if (fnName === 'delay') {
          const ms = Math.max(0, Number(args[0]) || 0);
          if (ms > 0) yield { type: 'delay', ms };
          return 0;
        }
        if (fnName === 'delayMicroseconds') {
          return 0;
        }

        // User-defined function
        if (this.ast.functions.has(fnName)) {
          return yield* this._execFunction(this.ast.functions.get(fnName), args);
        }

        return this._callBuiltin(fnName, args);
      }
      case 'MethodCall': {
        const objName = expr.object.kind === 'Ident' ? expr.object.name : '';
        const args = [];
        for (const a of expr.args) args.push(yield* this._evalExpr(a, scopes));
        return this._callMethod(objName, expr.method, args, scopes);
      }
      default:
        return 0;
    }
  }

  _callBuiltin(name, args) {
    switch (name) {
      case 'pinMode':
        this.hw.pinMode(args[0], args[1]);
        return 0;
      case 'digitalWrite':
        this.hw.digitalWrite(args[0], args[1]);
        return 0;
      case 'analogWrite':
        this.hw.analogWrite(args[0], args[1]);
        return 0;
      case 'digitalRead':
        return this.hw.digitalRead(args[0]);
      case 'analogRead':
        return this.hw.analogRead(args[0]);
      case 'pulseIn':
        return this.hw.pulseIn(args[0], args[1]);
      case 'millis':
        return Math.round(this.simMillis);
      case 'micros':
        return Math.round(this.simMillis * 1000);
      case 'map': {
        const [x, inMin, inMax, outMin, outMax] = args.map(Number);
        if (inMax === inMin) return outMin;
        return Math.trunc(((x - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin);
      }
      case 'constrain': {
        const [x, a, b] = args.map(Number);
        return Math.min(Math.max(x, a), b);
      }
      case 'abs': return Math.abs(Number(args[0]));
      case 'min': return Math.min(Number(args[0]), Number(args[1]));
      case 'max': return Math.max(Number(args[0]), Number(args[1]));
      case 'round': return Math.round(Number(args[0]));
      case 'isnan': return Number.isNaN(Number(args[0]));
      case 'tone':
        this.hw.tone(args[0], args[1], args[2]);
        return 0;
      case 'noTone':
        this.hw.noTone(args[0]);
        return 0;
      case 'String':
        return String(args[0] ?? '');
      default:
        return 0;
    }
  }

  _formatPrintArg(val, decimals) {
    if (typeof val === 'number') {
      if (Number.isNaN(val)) return 'nan';
      if (decimals !== undefined && Number.isInteger(decimals)) {
        return val.toFixed(Math.max(0, Math.min(6, decimals)));
      }
      return String(val);
    }
    return String(val ?? '');
  }

  _callMethod(objName, method, args, scopes) {
    if (objName === 'Serial') {
      if (method === 'begin') return 0;
      if (method === 'print') {
        this.hw.serialPrint(this._formatPrintArg(args[0], args[1]), false);
        return 0;
      }
      if (method === 'println') {
        this.hw.serialPrint(args.length ? this._formatPrintArg(args[0], args[1]) : '', true);
        return 0;
      }
      if (method === 'available') return this.hw.serialAvailable();
      if (method === 'readString' || method === 'readStringUntil') return this.hw.serialReadString();
      return 0;
    }

    // String methods
    const sc = this._lookupScope(scopes, objName);
    const val = sc.get(objName);
    if (typeof val === 'string') {
      if (method === 'trim') return val.trim();
      if (method === 'toUpperCase') return val.toUpperCase();
      if (method === 'toLowerCase') return val.toLowerCase();
      if (method === 'indexOf') return val.indexOf(String(args[0] ?? ''));
      if (method === 'startsWith') return val.startsWith(String(args[0] ?? ''));
      if (method === 'length') return val.length;
      if (method === 'toInt') return parseInt(val, 10) || 0;
      if (method === 'toFloat') return parseFloat(val) || 0;
    }

    const obj = this.objects.get(objName);
    if (!obj) return 0;

    if (obj.className === 'LiquidCrystal_I2C') {
      if (method === 'init' || method === 'begin') {
        this.hw.lcdInit(obj.args[0] ?? 0x27);
      } else if (method === 'backlight') {
        this.hw.lcdBacklight(true);
      } else if (method === 'noBacklight') {
        this.hw.lcdBacklight(false);
      } else if (method === 'clear') {
        this.hw.lcdClear();
      } else if (method === 'setCursor') {
        this.hw.lcdSetCursor(Number(args[0]) || 0, Number(args[1]) || 0);
      } else if (method === 'print') {
        this.hw.lcdPrint(this._formatPrintArg(args[0], args[1]));
      }
      return 0;
    }

    if (obj.className === 'Adafruit_SSD1306') {
      if (method === 'begin') this.hw.oledInit();
      else if (method === 'clearDisplay') this.hw.oledClear();
      else if (method === 'setCursor') this.hw.oledSetCursor(Number(args[0]) || 0, Number(args[1]) || 0);
      else if (method === 'print') this.hw.oledPrint(this._formatPrintArg(args[0], args[1]), false);
      else if (method === 'println') this.hw.oledPrint(this._formatPrintArg(args[0], args[1]), true);
      else if (method === 'display') this.hw.oledDisplay();
      return 1;
    }

    if (obj.className === 'DHT') {
      const pin = obj.args[0];
      if (method === 'begin') return 0;
      if (method === 'readTemperature') return this.hw.dhtReadTemperature(pin);
      if (method === 'readHumidity') return this.hw.dhtReadHumidity(pin);
      return NaN;
    }

    if (obj.className === 'Servo') {
      if (method === 'attach') {
        obj.state.pin = args[0];
        this.hw.servoAttach(args[0]);
      } else if (method === 'write') {
        const angle = Math.max(0, Math.min(180, Math.round(Number(args[0]) || 0)));
        obj.state.angle = angle;
        if (obj.state.pin !== undefined) this.hw.servoWrite(obj.state.pin, angle);
      } else if (method === 'read') {
        return obj.state.angle ?? 90;
      }
      return 0;
    }

    return 0;
  }

  /**
   * Advance virtual simulation by dtMs milliseconds.
   */
  step(dtMs) {
    if (this.halted || this.error) return;
    let remaining = dtMs;

    while (remaining > 0 && !this.halted) {
      if (this.waitRemainingMs > 0) {
        const take = Math.min(remaining, this.waitRemainingMs);
        this.waitRemainingMs -= take;
        this.simMillis += take;
        remaining -= take;
        continue;
      }

      let ops = 0;
      while (ops < 2500 && !this.halted) {
        ops++;
        let next;
        try {
          next = this.runner.next();
        } catch (err) {
          this.error = err.message;
          this.halted = true;
          return;
        }
        if (next.done) {
          this.halted = true;
          return;
        }
        const ev = next.value;
        if (ev?.type === 'delay') {
          this.waitRemainingMs = ev.ms;
          break;
        }
      }

      if (ops >= 2500 && this.waitRemainingMs === 0) {
        // Yield remaining time safely
        this.simMillis += remaining;
        remaining = 0;
      }
    }
  }
}
