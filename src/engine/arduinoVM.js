/**
 * ARVO Arduino C++ Subset Compiler & Resumable Virtual Machine
 *
 * Supports:
 * - #include, #define, enum, const, static, PROGMEM
 * - Primitives & fixed-width types (int, float, bool, String, uint8_t, int16_t, etc.)
 * - 1D arrays & initializer lists, comma-separated declarations
 * - if/else, for, while, do..while, switch/case/default, user functions
 * - Arithmetic, comparison, logical, bitwise (& | ^ ~ << >>), ternary
 * - Full Arduino GPIO/ADC/PWM/Serial/Servo/DHT/LCD + Adafruit_SSD1306 GFX API
 */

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
  SSD1306_WHITE: 1,
  WHITE: 1,
  SSD1306_BLACK: 0,
  BLACK: 0,
  SSD1306_INVERSE: 2,
  INVERSE: 2,
  NULL: 0,
  nullptr: 0,
  PI: Math.PI,
  HALF_PI: Math.PI / 2,
  TWO_PI: Math.PI * 2,
  A0: 'A0',
  A1: 'A1',
  A2: 'A2',
  A3: 'A3',
  A4: 'A4',
  A5: 'A5',
};

const TYPE_KEYWORDS = new Set([
  'void', 'int', 'long', 'short', 'float', 'double', 'bool', 'boolean', 'byte', 'char', 'String',
  'unsigned', 'signed', 'const', 'static', 'volatile', 'PROGMEM',
  'uint8_t', 'int8_t', 'uint16_t', 'int16_t', 'uint32_t', 'int32_t', 'size_t',
]);

const OBJECT_TYPES = new Set([
  'LiquidCrystal_I2C', 'DHT', 'Servo', 'Adafruit_SSD1306',
]);

export function normalizePin(raw, mcuType = 'arduino_uno') {
  if (typeof raw === 'string') {
    if (/^A[0-5]$/i.test(raw)) return raw.toUpperCase();
    if (/^(D\d+|VP|VN|TX|RX)$/i.test(raw)) return raw.toUpperCase();
    const num = Number(raw);
    if (!Number.isNaN(num)) return normalizePin(num, mcuType);
    return raw;
  }
  const n = Math.trunc(Number(raw));
  if (mcuType === 'esp32') {
    if (n === 36) return 'VP';
    if (n === 39) return 'VN';
    if (n === 1) return 'TX';
    if (n === 3) return 'RX';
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
  const noBlock = source.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  const rawLines = noBlock.split(/\r?\n/);
  const defines = new Map();
  const includes = [];
  const cleanedLines = [];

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

  let code = cleanedLines.join('\n');
  // Apply defines iteratively (up to 3 passes for nested macros)
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    for (const [name, val] of defines.entries()) {
      const re = new RegExp(`\\b${name}\\b`, 'g');
      const next = code.replace(re, val);
      if (next !== code) {
        code = next;
        changed = true;
      }
    }
    if (!changed) break;
  }
  return { code, includes, defines, lineCount: rawLines.length };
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

    if (/[0-9]/.test(ch)) {
      let numStr = '';
      if (ch === '0' && (code[i + 1] === 'x' || code[i + 1] === 'X')) {
        numStr = '0x';
        i += 2;
        while (i < code.length && /[0-9a-fA-F]/.test(code[i])) numStr += code[i++];
        tokens.push({ type: 'NUMBER', value: parseInt(numStr, 16), line });
      } else if (ch === '0' && (code[i + 1] === 'b' || code[i + 1] === 'B')) {
        numStr = '';
        i += 2;
        while (i < code.length && /[01]/.test(code[i])) numStr += code[i++];
        tokens.push({ type: 'NUMBER', value: parseInt(numStr || '0', 2), line });
      } else {
        while (i < code.length && /[0-9.]/.test(code[i])) numStr += code[i++];
        if (code[i] === 'f' || code[i] === 'F' || code[i] === 'L' || code[i] === 'U') {
          while (i < code.length && /[fFlLuU]/.test(code[i])) i++;
        }
        tokens.push({ type: 'NUMBER', value: parseFloat(numStr), line });
      }
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      let ident = '';
      while (i < code.length && /[A-Za-z0-9_]/.test(code[i])) ident += code[i++];
      if (ident === 'true') tokens.push({ type: 'BOOL', value: true, line });
      else if (ident === 'false') tokens.push({ type: 'BOOL', value: false, line });
      else tokens.push({ type: 'IDENT', value: ident, line });
      continue;
    }

    const two = code.slice(i, i + 2);
    if (['==', '!=', '<=', '>=', '&&', '||', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '<<', '>>'].includes(two)) {
      tokens.push({ type: 'OP', value: two, line });
      i += 2;
      continue;
    }

    if ('(){}[];,.+-*/%<>=!&|^~?:'.includes(ch)) {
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
    const parts = [];
    while (this.peek().type === 'IDENT' && (TYPE_KEYWORDS.has(this.peek().value) || OBJECT_TYPES.has(this.peek().value))) {
      parts.push(this.next().value);
    }
    // Strip optional pointer '*'
    while (this.match('OP', '*')) {}
    return parts.join(' ');
  }

  parseProgram() {
    const globals = [];
    const functions = new Map();

    while (this.peek().type !== 'EOF') {
      if (this.peek().type === 'IDENT' && this.peek().value === 'enum') {
        globals.push(this.parseEnum());
        continue;
      }
      if (!this.isTypeStart()) {
        const t = this.peek();
        throw new SyntaxError(`Line ${t.line}: Expected declaration, found '${t.value}'`);
      }
      const typeName = this.consumeType();
      const nameTok = this.expect('IDENT');

      // Ignore PROGMEM keyword placed after variable name
      if (this.peek().type === 'IDENT' && this.peek().value === 'PROGMEM') this.next();

      if (this.match('OP', '(')) {
        if (OBJECT_TYPES.has(typeName)) {
          const args = this.parseArgList();
          this.expect('OP', ';');
          globals.push({ kind: 'ObjectDecl', className: typeName, name: nameTok.value, args, line: nameTok.line });
        } else {
          const params = [];
          if (!this.match('OP', ')')) {
            do {
              this.consumeType();
              if (this.peek().type === 'IDENT') {
                const pName = this.next();
                params.push(pName.value);
                if (this.match('OP', '[')) {
                  if (!this.match('OP', ']')) {
                    this.parseExpression();
                    this.expect('OP', ']');
                  }
                }
              }
            } while (this.match('OP', ','));
            this.expect('OP', ')');
          }
          if (this.match('OP', ';')) {
            // Forward declaration
            continue;
          }
          const body = this.parseBlock();
          functions.set(nameTok.value, { name: nameTok.value, returnType: typeName, params, body });
        }
      } else if (OBJECT_TYPES.has(typeName)) {
        this.expect('OP', ';');
        globals.push({ kind: 'ObjectDecl', className: typeName, name: nameTok.value, args: [], line: nameTok.line });
      } else {
        const decls = this.parseVarDeclaratorRest(typeName, nameTok);
        for (const d of decls) globals.push(d);
      }
    }

    return { globals, functions };
  }

  parseEnum() {
    const start = this.next(); // 'enum'
    if (this.peek().type === 'IDENT') this.next(); // optional enum name
    this.expect('OP', '{');
    const entries = [];
    let nextVal = 0;
    while (!this.match('OP', '}')) {
      const id = this.expect('IDENT').value;
      if (this.match('OP', '=')) {
        const expr = this.parseExpression();
        if (expr.kind === 'Literal' && typeof expr.value === 'number') nextVal = expr.value;
      }
      entries.push({ name: id, value: nextVal++ });
      this.match('OP', ',');
    }
    this.expect('OP', ';');
    return { kind: 'EnumDecl', entries, line: start.line };
  }

  parseArrayInit() {
    this.expect('OP', '{');
    const items = [];
    if (!this.match('OP', '}')) {
      do {
        if (this.peek().type === 'OP' && this.peek().value === '}') break;
        items.push(this.parseExpression());
      } while (this.match('OP', ','));
      this.expect('OP', '}');
    }
    return { kind: 'ArrayInit', items };
  }

  parseVarDeclaratorRest(typeName, firstTok) {
    const isStatic = typeName.split(' ').includes('static');
    const decls = [];
    let curTok = firstTok;
    while (true) {
      if (this.peek().type === 'IDENT' && this.peek().value === 'PROGMEM') this.next();
      let isArray = false;
      let arraySize = null;
      if (this.match('OP', '[')) {
        isArray = true;
        if (!this.match('OP', ']')) {
          arraySize = this.parseExpression();
          this.expect('OP', ']');
        }
      }
      if (this.peek().type === 'IDENT' && this.peek().value === 'PROGMEM') this.next();

      let init = null;
      if (this.match('OP', '=')) {
        init = this.peek().type === 'OP' && this.peek().value === '{' ? this.parseArrayInit() : this.parseExpression();
      }
      decls.push({
        kind: 'VarDecl',
        varType: typeName,
        name: curTok.value,
        isArray,
        arraySize,
        isStatic,
        init,
        line: curTok.line,
      });

      if (!this.match('OP', ',')) break;
      while (this.match('OP', '*')) {}
      curTok = this.expect('IDENT');
    }
    this.expect('OP', ';');
    return decls;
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

    if (t.type === 'IDENT' && t.value === 'do') {
      this.next();
      const body = this.parseStatement();
      this.expect('IDENT', 'while');
      this.expect('OP', '(');
      const test = this.parseExpression();
      this.expect('OP', ')');
      this.expect('OP', ';');
      return { kind: 'DoWhile', test, body, line: t.line };
    }

    if (t.type === 'IDENT' && t.value === 'switch') {
      this.next();
      this.expect('OP', '(');
      const discriminant = this.parseExpression();
      this.expect('OP', ')');
      this.expect('OP', '{');
      const cases = [];
      while (!this.match('OP', '}')) {
        if (this.peek().type === 'EOF') throw new SyntaxError(`Line ${this.peek().line}: Unclosed switch`);
        let test = null;
        if (this.peek().type === 'IDENT' && this.peek().value === 'case') {
          this.next();
          test = this.parseExpression();
          this.expect('OP', ':');
        } else if (this.peek().type === 'IDENT' && this.peek().value === 'default') {
          this.next();
          this.expect('OP', ':');
        } else {
          throw new SyntaxError(`Line ${this.peek().line}: Expected 'case' or 'default' inside switch`);
        }
        const stmts = [];
        while (
          this.peek().type !== 'EOF' &&
          !(this.peek().type === 'OP' && this.peek().value === '}') &&
          !(this.peek().type === 'IDENT' && (this.peek().value === 'case' || this.peek().value === 'default'))
        ) {
          stmts.push(this.parseStatement());
        }
        cases.push({ test, stmts });
      }
      return { kind: 'Switch', discriminant, cases, line: t.line };
    }

    if (t.type === 'IDENT' && t.value === 'for') {
      this.next();
      this.expect('OP', '(');
      let init = null;
      if (!this.match('OP', ';')) {
        if (this.isTypeStart()) {
          const vt = this.consumeType();
          const nm = this.expect('IDENT');
          const decls = this.parseVarDeclaratorRest(vt, nm);
          init = decls.length === 1 ? decls[0] : { kind: 'Block', stmts: decls };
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
      const decls = this.parseVarDeclaratorRest(vt, nm);
      return decls.length === 1 ? decls[0] : { kind: 'Block', stmts: decls };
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
    if (op.type === 'OP' && ['=', '+=', '-=', '*=', '/=', '%=', '&=', '|='].includes(op.value)) {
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
    let left = this.parseBitOr();
    while (this.match('OP', '&&')) {
      left = { kind: 'Binary', op: '&&', left, right: this.parseBitOr() };
    }
    return left;
  }

  parseBitOr() {
    let left = this.parseBitXor();
    while (this.match('OP', '|')) {
      left = { kind: 'Binary', op: '|', left, right: this.parseBitXor() };
    }
    return left;
  }

  parseBitXor() {
    let left = this.parseBitAnd();
    while (this.match('OP', '^')) {
      left = { kind: 'Binary', op: '^', left, right: this.parseBitAnd() };
    }
    return left;
  }

  parseBitAnd() {
    let left = this.parseEquality();
    while (this.match('OP', '&')) {
      left = { kind: 'Binary', op: '&', left, right: this.parseEquality() };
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
    let left = this.parseShift();
    while (this.peek().type === 'OP' && ['<', '<=', '>', '>='].includes(this.peek().value)) {
      const op = this.next().value;
      left = { kind: 'Binary', op, left, right: this.parseShift() };
    }
    return left;
  }

  parseShift() {
    let left = this.parseTerm();
    while (this.peek().type === 'OP' && (this.peek().value === '<<' || this.peek().value === '>>')) {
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
    if (t.type === 'OP' && ['!', '-', '+', '~', '++', '--'].includes(t.value)) {
      this.next();
      return { kind: 'Unary', op: t.value, argument: this.parseUnary() };
    }
    if (t.type === 'OP' && t.value === '&') {
      this.next();
      return this.parseUnary();
    }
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
      } else if (this.match('OP', '[')) {
        const index = this.parseExpression();
        this.expect('OP', ']');
        expr = { kind: 'Index', object: expr, index };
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
      return { kind: 'Ident', name: t.name ?? t.value, line: t.line };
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
    this.staticVars = new Map();
    this.objects = new Map();
    this.simMillis = 0;
    this.waitRemainingMs = 0;
    this.halted = false;
    this.error = null;
    this.runner = null;
    this._staticCounter = 0;
    this._initGlobals();
    this.runner = this._createMainCoroutine();
  }

  _initGlobals() {
    for (const [k, v] of Object.entries(PIN_CONSTANTS)) {
      this.globalScope.set(k, v);
    }
    for (const decl of this.ast.globals) {
      if (decl.kind === 'EnumDecl') {
        for (const e of decl.entries) {
          this.globalScope.set(e.name, e.value);
        }
      } else if (decl.kind === 'ObjectDecl') {
        const args = decl.args.map((a) => this._evalSyncConst(a));
        this.objects.set(decl.name, { className: decl.className, args, state: {} });
        this.globalScope.set(decl.name, { __objName: decl.name, className: decl.className, args });
      } else if (decl.kind === 'VarDecl') {
        if (decl.isArray) {
          const size = decl.arraySize ? Math.max(0, Math.trunc(this._evalSyncConst(decl.arraySize))) : 0;
          const items = decl.init?.kind === 'ArrayInit' ? decl.init.items.map((x) => this._evalSyncConst(x)) : [];
          const arr = size > 0 ? Array.from({ length: size }, (_, i) => items[i] ?? 0) : items;
          this.globalScope.set(decl.name, arr);
        } else {
          const val = decl.init ? this._evalSyncConst(decl.init) : 0;
          this.globalScope.set(decl.name, val);
        }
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
      if (node.op === '~') return ~v;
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
        case '%': return r !== 0 ? l % r : 0;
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
        if (stmt.isStatic) {
          const sKey = `${stmt.line || 0}:${stmt.name}`;
          if (!this.staticVars.has(sKey)) {
            let val = 0;
            if (stmt.isArray) {
              const items = [];
              if (stmt.init?.kind === 'ArrayInit') {
                for (const it of stmt.init.items) items.push(yield* this._evalExpr(it, scopes));
              }
              const size = stmt.arraySize ? Math.max(0, Math.trunc(yield* this._evalExpr(stmt.arraySize, scopes))) : 0;
              val = size > 0 ? Array.from({ length: size }, (_, i) => items[i] ?? 0) : items;
            } else {
              val = stmt.init ? yield* this._evalExpr(stmt.init, scopes) : 0;
            }
            this.staticVars.set(sKey, val);
          }
          // Reference static storage directly via globalScope alias or local mirror
          scopes[scopes.length - 1].set(stmt.name, { __staticRef: sKey });
          return null;
        }

        if (stmt.isArray) {
          const items = [];
          if (stmt.init?.kind === 'ArrayInit') {
            for (const it of stmt.init.items) items.push(yield* this._evalExpr(it, scopes));
          }
          const size = stmt.arraySize ? Math.max(0, Math.trunc(yield* this._evalExpr(stmt.arraySize, scopes))) : 0;
          const arr = size > 0 ? Array.from({ length: size }, (_, i) => items[i] ?? 0) : items;
          scopes[scopes.length - 1].set(stmt.name, arr);
        } else {
          const val = stmt.init ? yield* this._evalExpr(stmt.init, scopes) : 0;
          scopes[scopes.length - 1].set(stmt.name, val);
        }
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
      case 'DoWhile': {
        let guard = 0;
        do {
          if (++guard > 2000) {
            yield { type: 'delay', ms: 20 };
            guard = 0;
          }
          const sig = yield* this._execStmt(stmt.body, scopes);
          if (sig?.type === 'break') break;
          if (sig?.type === 'return') return sig;
        } while (yield* this._evalExpr(stmt.test, scopes));
        return null;
      }
      case 'Switch': {
        const disc = yield* this._evalExpr(stmt.discriminant, scopes);
        let matched = false;
        let defaultIdx = -1;
        for (let i = 0; i < stmt.cases.length; i++) {
          const c = stmt.cases[i];
          if (!c.test) {
            defaultIdx = i;
            continue;
          }
          const testVal = yield* this._evalExpr(c.test, scopes);
          if (disc == testVal) {
            matched = true;
            for (let j = i; j < stmt.cases.length; j++) {
              for (const s of stmt.cases[j].stmts) {
                const sig = yield* this._execStmt(s, scopes);
                if (sig?.type === 'break') return null;
                if (sig?.type === 'return' || sig?.type === 'continue') return sig;
              }
            }
            break;
          }
        }
        if (!matched && defaultIdx >= 0) {
          for (let j = defaultIdx; j < stmt.cases.length; j++) {
            for (const s of stmt.cases[j].stmts) {
              const sig = yield* this._execStmt(s, scopes);
              if (sig?.type === 'break') return null;
              if (sig?.type === 'return' || sig?.type === 'continue') return sig;
            }
          }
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

  _getVar(scopes, name) {
    const sc = this._lookupScope(scopes, name);
    const val = sc.has(name) ? sc.get(name) : 0;
    if (val && typeof val === 'object' && val.__staticRef) {
      return this.staticVars.get(val.__staticRef) ?? 0;
    }
    return val;
  }

  _setVar(scopes, name, nextVal) {
    const sc = this._lookupScope(scopes, name);
    const cur = sc.get(name);
    if (cur && typeof cur === 'object' && cur.__staticRef) {
      this.staticVars.set(cur.__staticRef, nextVal);
    } else {
      sc.set(name, nextVal);
    }
  }

  *_evalExpr(expr, scopes) {
    switch (expr.kind) {
      case 'Literal':
        return expr.value;
      case 'Ident':
        return this._getVar(scopes, expr.name);
      case 'Index': {
        const arr = yield* this._evalExpr(expr.object, scopes);
        const idx = Math.trunc(Number(yield* this._evalExpr(expr.index, scopes)));
        if (Array.isArray(arr)) return arr[idx] ?? 0;
        if (typeof arr === 'string') return arr[idx] ?? '';
        return 0;
      }
      case 'Cast': {
        const v = yield* this._evalExpr(expr.argument, scopes);
        if (expr.castType === 'int' || expr.castType === 'long' || expr.castType.includes('int')) {
          return Math.trunc(Number(v) || 0);
        }
        if (expr.castType === 'float' || expr.castType === 'double') return Number(v) || 0;
        if (expr.castType === 'String') return String(v);
        return v;
      }
      case 'Unary': {
        if (expr.op === '++' || expr.op === '--') {
          if (expr.argument.kind === 'Ident') {
            const cur = Number(this._getVar(scopes, expr.argument.name)) || 0;
            const next = cur + (expr.op === '++' ? 1 : -1);
            this._setVar(scopes, expr.argument.name, next);
            return next;
          }
          if (expr.argument.kind === 'Index') {
            const arr = yield* this._evalExpr(expr.argument.object, scopes);
            const idx = Math.trunc(Number(yield* this._evalExpr(expr.argument.index, scopes)));
            if (Array.isArray(arr)) {
              const next = (Number(arr[idx]) || 0) + (expr.op === '++' ? 1 : -1);
              arr[idx] = next;
              return next;
            }
          }
        }
        const v = yield* this._evalExpr(expr.argument, scopes);
        if (expr.op === '-') return -Number(v);
        if (expr.op === '+') return +Number(v);
        if (expr.op === '!') return !v;
        if (expr.op === '~') return ~Math.trunc(Number(v));
        return v;
      }
      case 'Update': {
        if (expr.argument.kind === 'Ident') {
          const cur = Number(this._getVar(scopes, expr.argument.name)) || 0;
          this._setVar(scopes, expr.argument.name, cur + (expr.op === '++' ? 1 : -1));
          return cur;
        }
        if (expr.argument.kind === 'Index') {
          const arr = yield* this._evalExpr(expr.argument.object, scopes);
          const idx = Math.trunc(Number(yield* this._evalExpr(expr.argument.index, scopes)));
          if (Array.isArray(arr)) {
            const cur = Number(arr[idx]) || 0;
            arr[idx] = cur + (expr.op === '++' ? 1 : -1);
            return cur;
          }
        }
        return 0;
      }
      case 'Assign': {
        const val = yield* this._evalExpr(expr.right, scopes);
        const applyOp = (cur, op, v) => {
          if (op === '=') return v;
          if (op === '+=') return (typeof cur === 'string' || typeof v === 'string') ? String(cur) + String(v) : Number(cur) + Number(v);
          if (op === '-=') return Number(cur) - Number(v);
          if (op === '*=') return Number(cur) * Number(v);
          if (op === '/=') return Number(v) !== 0 ? Number(cur) / Number(v) : 0;
          if (op === '%=') return Number(v) !== 0 ? Number(cur) % Number(v) : 0;
          if (op === '&=') return Math.trunc(Number(cur)) & Math.trunc(Number(v));
          if (op === '|=') return Math.trunc(Number(cur)) | Math.trunc(Number(v));
          return v;
        };

        if (expr.left.kind === 'Ident') {
          const cur = this._getVar(scopes, expr.left.name);
          const next = applyOp(cur, expr.op, val);
          this._setVar(scopes, expr.left.name, next);
          return next;
        }
        if (expr.left.kind === 'Index') {
          const arr = yield* this._evalExpr(expr.left.object, scopes);
          const idx = Math.trunc(Number(yield* this._evalExpr(expr.left.index, scopes)));
          if (Array.isArray(arr)) {
            const next = applyOp(arr[idx] ?? 0, expr.op, val);
            arr[idx] = next;
            return next;
          }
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
          case '&': return Math.trunc(Number(l)) & Math.trunc(Number(r));
          case '|': return Math.trunc(Number(l)) | Math.trunc(Number(r));
          case '^': return Math.trunc(Number(l)) ^ Math.trunc(Number(r));
          case '<<': return Math.trunc(Number(l)) << Math.trunc(Number(r));
          case '>>': return Math.trunc(Number(l)) >> Math.trunc(Number(r));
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

        if (fnName === 'delay') {
          const ms = Math.max(0, Number(args[0]) || 0);
          if (ms > 0) yield { type: 'delay', ms };
          return 0;
        }
        if (fnName === 'delayMicroseconds') return 0;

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
      case 'random': {
        if (args.length >= 2) {
          const min = Math.trunc(Number(args[0]));
          const max = Math.trunc(Number(args[1]));
          if (max <= min) return min;
          return min + Math.floor(Math.random() * (max - min));
        }
        const max = Math.max(1, Math.trunc(Number(args[0]) || 1));
        return Math.floor(Math.random() * max);
      }
      case 'randomSeed': return 0;
      case 'abs': return Math.abs(Number(args[0]));
      case 'min': return Math.min(Number(args[0]), Number(args[1]));
      case 'max': return Math.max(Number(args[0]), Number(args[1]));
      case 'round': return Math.round(Number(args[0]));
      case 'sq': return Number(args[0]) * Number(args[0]);
      case 'sqrt': return Math.sqrt(Math.max(0, Number(args[0])));
      case 'pow': return Math.pow(Number(args[0]), Number(args[1]));
      case 'sin': return Math.sin(Number(args[0]));
      case 'cos': return Math.cos(Number(args[0]));
      case 'tan': return Math.tan(Number(args[0]));
      case 'floor': return Math.floor(Number(args[0]));
      case 'ceil': return Math.ceil(Number(args[0]));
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
    if (objName === 'Wire') {
      if (method === 'begin') return 1;
      return 0;
    }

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

    const val = this._getVar(scopes, objName);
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
      if (method === 'init' || method === 'begin') this.hw.lcdInit(obj.args[0] ?? 0x27);
      else if (method === 'backlight') this.hw.lcdBacklight(true);
      else if (method === 'noBacklight') this.hw.lcdBacklight(false);
      else if (method === 'clear') this.hw.lcdClear();
      else if (method === 'setCursor') this.hw.lcdSetCursor(Number(args[0]) || 0, Number(args[1]) || 0);
      else if (method === 'print') this.hw.lcdPrint(this._formatPrintArg(args[0], args[1]));
      return 0;
    }

    if (obj.className === 'Adafruit_SSD1306') {
      switch (method) {
        case 'begin': return this.hw.oledInit();
        case 'clearDisplay': this.hw.oledClear(); return 0;
        case 'display': this.hw.oledDisplay(); return 0;
        case 'setCursor': this.hw.oledSetCursor(Number(args[0]) || 0, Number(args[1]) || 0); return 0;
        case 'setTextSize': this.hw.oledSetTextSize(Number(args[0]) || 1); return 0;
        case 'setTextColor': this.hw.oledSetTextColor(args[0], args[1]); return 0;
        case 'setTextWrap': this.hw.oledSetTextWrap(args[0]); return 0;
        case 'invertDisplay': this.hw.oledInvertDisplay(args[0]); return 0;
        case 'print': this.hw.oledPrint(this._formatPrintArg(args[0], args[1]), false); return 0;
        case 'println': this.hw.oledPrint(args.length ? this._formatPrintArg(args[0], args[1]) : '', true); return 0;
        case 'drawPixel': this.hw.oledDrawPixel(args[0], args[1], args[2]); return 0;
        case 'drawLine': this.hw.oledDrawLine(args[0], args[1], args[2], args[3], args[4]); return 0;
        case 'drawFastHLine': this.hw.oledDrawFastHLine(args[0], args[1], args[2], args[3]); return 0;
        case 'drawFastVLine': this.hw.oledDrawFastVLine(args[0], args[1], args[2], args[3]); return 0;
        case 'drawRect': this.hw.oledDrawRect(args[0], args[1], args[2], args[3], args[4]); return 0;
        case 'fillRect': this.hw.oledFillRect(args[0], args[1], args[2], args[3], args[4]); return 0;
        case 'drawRoundRect': this.hw.oledDrawRoundRect(args[0], args[1], args[2], args[3], args[4], args[5]); return 0;
        case 'fillRoundRect': this.hw.oledFillRoundRect(args[0], args[1], args[2], args[3], args[4], args[5]); return 0;
        case 'drawCircle': this.hw.oledDrawCircle(args[0], args[1], args[2], args[3]); return 0;
        case 'fillCircle': this.hw.oledFillCircle(args[0], args[1], args[2], args[3]); return 0;
        case 'drawTriangle': this.hw.oledDrawTriangle(args[0], args[1], args[2], args[3], args[4], args[5], args[6]); return 0;
        case 'fillTriangle': this.hw.oledFillTriangle(args[0], args[1], args[2], args[3], args[4], args[5], args[6]); return 0;
        case 'drawBitmap': this.hw.oledDrawBitmap(args[0], args[1], args[2], args[3], args[4], args[5]); return 0;
        case 'width': return 128;
        case 'height': return 64;
        default: return 0;
      }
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
        this.simMillis += remaining;
        remaining = 0;
      }
    }
  }
}
