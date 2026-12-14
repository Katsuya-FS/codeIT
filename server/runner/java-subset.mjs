const tokenPattern = /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\d+(?:\.\d+)?|[A-Za-z_$][\w$]*|==|!=|<=|>=|&&|\|\||\+\+|--|\+=|-=|\*=|\/=|[{}()[\];,.=+\-*/%!<>~]/y;

function tokenize(source) {
  const tokens = [];
  let offset = 0;
  while (offset < source.length) {
    tokenPattern.lastIndex = offset;
    const match = tokenPattern.exec(source);
    if (!match) throw new Error(`Unsupported Java character near: ${source.slice(offset, offset + 12)}`);
    offset = tokenPattern.lastIndex;
    const token = match[0];
    if (!/^\s+$/.test(token) && !token.startsWith('//') && !token.startsWith('/*')) tokens.push(token);
    if (tokens.length > 20_000) throw new Error('The program is too large for this learning interpreter.');
  }
  return tokens;
}

const precedence = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '<=': 4, '>': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6, '~': 6 };
const javaTypes = new Set(['int', 'long', 'double', 'float', 'boolean', 'String', 'char', 'string', 'bool', 'var', 'StringBuilder']);

class Parser {
  constructor(tokens) { this.tokens = tokens; this.index = 0; }
  peek(ahead = 0) { return this.tokens[this.index + ahead]; }
  take(expected) {
    const token = this.tokens[this.index++];
    if (token === undefined) throw new Error('Unexpected end of program. Check closing braces and parentheses.');
    if (expected && token !== expected) throw new Error(`Expected "${expected}" but found "${token ?? 'end of program'}".`);
    return token;
  }
  is(value) { return this.peek() === value; }
  typeName() {
    const type = this.take();
    if (this.is('[')) { this.take(); this.take(']'); return type + '[]'; }
    return type;
  }
  program() {
    const methods = new Map();
    while (this.peek()) {
      if (!this.is('static')) { this.take(); continue; }
      this.take();
      const kind = this.typeName();
      const name = this.take();
      this.take('(');
      const params = [];
      while (!this.is(')')) {
        this.typeName();
        params.push(this.take());
        if (!this.is(')')) this.take(',');
      }
      this.take(')');
      if (!this.is('{')) throw Error('Add a method body for ' + name + '.');
      const body = this.statement();
      if (methods.has(name)) throw Error('Duplicate method ' + name);
      methods.set(name, { body, kind, params });
    }
    if (!methods.has('main')) throw Error('Add a static main entry point.');
    return methods;
  }
  arguments(end = ')') {
    const args = [];
    while (!this.is(end)) {
      args.push(this.expression());
      if (!this.is(end)) this.take(',');
    }
    this.take(end);
    return args;
  }
  statement() {
    if (this.is(';')) { this.take(';'); return { type: 'empty' }; }
    if (this.is('{')) {
      this.take('{'); const body = [];
      while (!this.is('}') && this.index < this.tokens.length) body.push(this.statement());
      this.take('}'); return { type: 'block', body };
    }
    if (this.is('if')) {
      this.take('if'); this.take('('); const test = this.expression(); this.take(')');
      const yes = this.statement(); const no = this.is('else') ? (this.take('else'), this.statement()) : null;
      return { type: 'if', test, yes, no };
    }
    if (this.is('while')) {
      this.take('while'); this.take('('); const test = this.expression(); this.take(')');
      return { type: 'while', test, body: this.statement() };
    }
    if (this.is('for')) return this.forStatement();
    if (this.is('return')) {
      this.take();
      const value = this.is(';') ? null : this.expression();
      this.take(';');
      return { type: 'return', value };
    }
    if (this.is('System') && this.peek(1) === '.' && this.peek(2) === 'out' && this.peek(3) === '.') return this.printStatement();
    if (this.is('Scanner')) return this.scannerDeclaration();
    if (/^[A-Za-z_$][\w$]*$/.test(this.peek() ?? '') && this.peek(1) === '.' && this.peek(2) === 'close' && this.peek(3) === '(' && this.peek(4) === ')' && this.peek(5) === ';') {
      const name = this.take(); this.take('.'); this.take('close'); this.take('('); this.take(')'); this.take(';');
      return { type: 'closeScanner', name };
    }
    if (this.peek(1) === '.' || this.peek(1) === '(') {
      const value = this.expression();
      this.take(';');
      return { type: 'invoke', value };
    }
    return this.simpleStatement(';');
  }
  scannerDeclaration() {
    this.take('Scanner'); const name = this.take(); this.take('='); this.take('new'); this.take('Scanner');
    this.take('('); this.take('System'); this.take('.'); this.take('in'); this.take(')'); this.take(';');
    return { type: 'declareScanner', name };
  }
  printStatement() {
    this.take('System'); this.take('.'); this.take('out'); this.take('.');
    const method = this.take(); if (method !== 'print' && method !== 'println') throw new Error('Only System.out.print and println are supported.');
    this.take('('); const args = this.arguments(); this.take(';');
    return { type: 'print', args, newline: method === 'println' };
  }
  forStatement() {
    this.take('for'); this.take('(');
    const init = this.is(';') ? null : this.simpleStatement(null); this.take(';');
    const test = this.is(';') ? { type: 'literal', value: true } : this.expression(); this.take(';');
    const update = this.is(')') ? null : this.simpleStatement(null); this.take(')');
    return { type: 'for', init, test, update, body: this.statement() };
  }
  simpleStatement(terminator) {
    if (javaTypes.has(this.peek()) && this.peek(1) && this.peek(1) !== '(') {
      const kind = this.typeName(); const name = this.take(); this.take('=');
      const value = this.expression();
      if (terminator === ';') this.take(';');
      return { type: 'declare', kind, name, value };
    }
    const name = this.take();
    let index;
    if (this.is('[')) { this.take(); index = this.expression(); this.take(']'); }
    let op;
    if (['++', '--', '+=', '-=', '*=', '/=', '='].includes(this.peek())) op = this.take();
    else throw new Error(`Unsupported statement near "${name}".`);
    const value = op === '++' ? { type: 'literal', value: 1 } : op === '--' ? { type: 'literal', value: 1 } : this.expression();
    if (terminator === ';') this.take(';');
    return { type: 'assign', name, index, op, value };
  }
  expression(min = 0) {
    let left = this.unary();
    while (Object.hasOwn(precedence, this.peek()) && precedence[this.peek()] >= min) {
      const op = this.take(); const level = precedence[op]; const right = this.expression(level + 1);
      left = { type: 'binary', op, left, right };
    }
    return left;
  }
  unary() {
    if (['!', '-', '+'].includes(this.peek())) { const op = this.take(); return { type: 'unary', op, value: this.unary() }; }
    let value = this.primary();
    while (this.is('.') || this.is('[')) {
      if (this.is('[')) {
        this.take(); const index = this.expression(); this.take(']');
        value = { type: 'index', target: value, index };
      } else {
        this.take('.'); const method = this.take();
        const args = !this.is('(') && ['length', 'Length'].includes(method) ? [] : (this.take('('), this.arguments());
        value = { type: 'memberCall', target: value, method, args };
      }
    }
    return value;
  }
  primary() {
    const token = this.take();
    if (token === '(') { const value = this.expression(); this.take(')'); return value; }
    if (token === '[' || token === '{') return { type: 'array', items: this.arguments(token === '[' ? ']' : '}') };
    if (token === 'new') {
      const className = this.take();
      if (javaTypes.has(className) && this.is('[')) {
        this.take();
        if (this.is(']')) { this.take(); this.take('{'); return { type: 'array', items: this.arguments('}') }; }
        const size = this.expression(); this.take(']');
        return { type: 'array', size };
      }
      if (className !== 'StringBuilder') throw new Error(`The class ${className} is outside the supported Java subset.`);
      this.take('('); const value = this.is(')') ? null : this.expression(); this.take(')');
      return { type: 'newStringBuilder', value };
    }
    if (token === 'true' || token === 'false') return { type: 'literal', value: token === 'true' };
    if (/^\d+(?:\.\d+)?$/.test(token)) return { type: 'literal', value: Number(token) };
    if (token.startsWith('"')) return { type: 'literal', value: JSON.parse(token) };
    if (token.startsWith("'")) return { type: 'literal', value: token.slice(1, -1).replace(/\\'/g, "'") };
    if (/^[A-Za-z_$][\w$]*$/.test(token)) {
      if (!this.is('(')) return { type: 'variable', name: token };
      this.take();
      return { type: 'call', name: token, args: this.arguments() };
    }
    throw new Error(`Unsupported expression near "${token}".`);
  }
}

const collectionLimit = 10_000;
class ReturnValue { constructor(value) { this.value = value; } }

function* runProgram(methods, language) {
  const python = language === 'python';
  const input = { kind: 'scanner' };
  let variables = new Map([['__input', input]]);
  let depth = 0, allocated = 0; let output = ''; let steps = 0;
  const tick = () => { if (++steps > 150_000) throw new Error('The program exceeded the instruction limit.'); };
  function reserve(length) {
    if (!Number.isInteger(length) || length < 0 || length > collectionLimit || (allocated += length) > 100_000)
      throw Error('Invalid collection size or allocation limit reached.');
  }
  function position(target, index) {
    if (python && index < 0) index += target.length;
    if ((!Array.isArray(target) && typeof target !== 'string') || !Number.isInteger(index) || index < 0 || index >= target.length)
      throw Error('Index is out of range. Check the collection length.');
    return index;
  }
  function checkValue(value) {
    if (typeof value === 'string' && value.length > 20_000) throw Error('String exceeds the learning limit.');
    return value;
  }
  function* evaluate(node) { return checkValue(yield* expression(node)); }
  function* values(args) {
    const result = [];
    for (const arg of args) result.push(yield* evaluate(arg));
    return result;
  }
  function* expression(node) {
    tick();
    if (node.type === 'literal') return node.value;
    if (node.type === 'index') {
      const target = yield* evaluate(node.target);
      return target[position(target, yield* evaluate(node.index))];
    }
    if (node.type === 'array') {
      const length = node.items ? node.items.length : yield* evaluate(node.size);
      reserve(length);
      const items = node.items ? yield* values(node.items) : Array(length).fill(0);
      if (items.some(v => typeof v === 'object')) throw Error('Use one-dimensional collections only.');
      return items;
    }
    if (node.type === 'call') {
      const args = yield* values(node.args);
      if (python && args.length === 1) {
        if (node.name === 'len' && (Array.isArray(args[0]) || typeof args[0] === 'string')) return args[0].length;
        if (node.name === 'str') return String(args[0]);
        if (node.name === 'int') return Math.trunc(Number(args[0]));
        if (node.name === 'max' && Array.isArray(args[0]) && args[0].length) return Math.max(...args[0]);
      }
      const method = methods.get(node.name);
      if (!method || node.name === 'main') throw Error('Unknown helper ' + node.name + '.');
      if (method.params.length !== args.length) throw Error('Check argument count for ' + node.name + '.');
      if (++depth > 32) throw Error('Function call depth exceeded 32.');
      const caller = variables;
      variables = new Map([['__input', input]]);
      method.params.forEach((name, i) => variables.set(name, args[i]));
      try { yield* execute(method.body); }
      catch (result) {
        if (result instanceof ReturnValue) return result.value;
        throw result;
      } finally { variables = caller; depth--; }
      if (!python && method.kind !== 'void') throw Error('Missing return value in ' + node.name + '.');
      return null;
    }
    if (node.type === 'newStringBuilder') return { kind: 'stringBuilder', value: node.value ? String(yield* evaluate(node.value)) : '' };
    if (node.type === 'variable') {
      if (!variables.has(node.name)) throw new Error(`Variable "${node.name}" is not defined.`);
      return variables.get(node.name);
    }
    if (node.type === 'unary') { const value = yield* evaluate(node.value); return node.op === '!' ? !value : node.op === '-' ? -Number(value) : Number(value); }
    if (node.type === 'memberCall') {
      const target = yield* evaluate(node.target);
      if (Array.isArray(target) && node.method === 'append' && python && node.args.length === 1) {
        const item = yield* evaluate(node.args[0]);
        if (typeof item === 'object' || target.length >= collectionLimit) throw Error('Use a flat list of up to 10,000 values.');
        reserve(1); target.push(item); return null;
      }
      if ((Array.isArray(target) || typeof target === 'string') && ['length', 'Length'].includes(node.method) && !node.args.length) return target.length;
      if (typeof target === 'string' && !node.args.length) {
        if (['upper', 'toUpperCase', 'ToUpper'].includes(node.method)) return target.toUpperCase();
        if (['lower', 'toLowerCase', 'ToLower'].includes(node.method)) return target.toLowerCase();
        if (['strip', 'trim', 'Trim'].includes(node.method)) return target.trim();
        if (node.method === 'isupper') return /^[A-Z]+$/.test(target);
      }
      if (target?.kind === 'scanner' && (node.method === 'nextInt' || node.method === 'nextDouble' || node.method === 'next' || node.method === 'nextLine')) {
        if (target.closed) throw new Error('This Scanner is closed.');
        const token = yield { type: 'input', method: node.method };
        if (typeof token !== 'string' || (node.method !== 'nextLine' && !token.length)) throw new Error('The program requested more input than provided.');
        if (node.method === 'nextDouble') {
          if (!Number.isFinite(Number(token))) throw Error('Expected a decimal number in program input.');
          return Number(token);
        }
        if (node.method === 'nextInt') { if (!/^[+-]?\d+$/.test(token)) throw new Error('Expected a whole number in program input.'); return Number.parseInt(token, 10); }
        return token;
      }
      if (target?.kind === 'stringBuilder') {
        if (node.method === 'reverse' && node.args.length === 0) { target.value = [...target.value].reverse().join(''); return target; }
        if (node.method === 'toString' && node.args.length === 0) return target.value;
        if (node.method === 'append' && node.args.length === 1) { target.value = checkValue(target.value + String(yield* evaluate(node.args[0]))); return target; }
        if (node.method === 'length' && node.args.length === 0) return target.value.length;
        throw new Error(`The StringBuilder method ${node.method}() is outside the supported Java subset.`);
      }
      if (node.method === 'charAt' && node.args.length === 1 && typeof target === 'string') {
        const index = Number(yield* evaluate(node.args[0])); if (!Number.isInteger(index) || index < 0 || index >= target.length) throw new Error('String index is out of range.'); return target[index];
      }
      throw new Error(`The method ${node.method}() is outside the supported Java subset.`);
    }
    const left = yield* evaluate(node.left);
    if (node.op === '&&' && !left) return false;
    if (node.op === '||' && left) return true;
    const right = yield* evaluate(node.right);
    switch (node.op) {
      case '+': return typeof left === 'string' || typeof right === 'string' ? String(left) + String(right) : Number(left) + Number(right);
      case '-': return Number(left) - Number(right);
      case '*': return Number(left) * Number(right);
      case '~': if (!python || right === 0) throw Error('Invalid floor division.'); return Math.floor(left / right);
      case '/': if (Number(right) === 0) throw new Error('Division by zero.'); return !python && Number.isInteger(left) && Number.isInteger(right) ? Math.trunc(left / right) : Number(left) / Number(right);
      case '%': if (Number(right) === 0) throw new Error('Division by zero.'); return python ? left - Math.floor(left / right) * right : Number(left) % Number(right);
      case '==': return left === right;
      case '!=': return left !== right;
      case '<': return left < right;
      case '<=': return left <= right;
      case '>': return left > right;
      case '>=': return left >= right;
      case '&&': return Boolean(left) && Boolean(right);
      case '||': return Boolean(left) || Boolean(right);
      default: throw new Error('Unsupported operator.');
    }
  };
  const execute = function* (node) {
    tick();
    switch (node.type) {
      case 'return': throw new ReturnValue(node.value ? yield* evaluate(node.value) : null);
      case 'invoke': yield* evaluate(node.value); break;
      case 'empty': break;
      case 'block': for (const child of node.body) yield* execute(child); break;
      case 'declareScanner': variables.set(node.name, { kind: 'scanner' }); break;
      case 'closeScanner': { const scanner = variables.get(node.name); if (scanner?.kind !== 'scanner') throw new Error(`Variable "${node.name}" is not a Scanner.`); scanner.closed = true; break; }
      case 'declare': variables.set(node.name, yield* evaluate(node.value)); break;
      case 'assign': {
        if (!variables.has(node.name) && !(python && !node.index && node.op === '=')) throw new Error(`Variable "${node.name}" is not defined.`);
        const target = variables.get(node.name);
        if (node.index && !Array.isArray(target)) throw Error('Only arrays and lists support indexed assignment.');
        const index = node.index && position(target, yield* evaluate(node.index));
        const old = node.index ? target[index] : target;
        const value = yield* evaluate(node.value);
        let next = value;
        if (node.op === '++' || node.op === '+=') next = old + value;
        if (node.op === '--' || node.op === '-=') next = old - value;
        if (node.op === '*=') next = old * value;
        if (node.op === '/=') {
          if (!value) throw Error('Division by zero.');
          next = python ? old / value : Math.trunc(old / value);
        }
        if (node.index) {
          if (typeof next === 'object') throw Error('Use one-dimensional collections only.');
          target[index] = checkValue(next);
        } else variables.set(node.name, checkValue(next));
        break;
      }
      case 'print': {
        if (!python && node.args.length > 1) throw Error('Print a single expression at a time.');
        const args = yield* values(node.args);
        let text = args.map(value => {
          if (typeof value === 'boolean' && language !== 'java') return value ? 'True' : 'False';
          return String(value);
        }).join(' ');
        if (node.newline) text += '\n';
        output += text;
        if (output.length > 20_000) throw Error('Program output exceeded 20,000 characters.');
        if (text) yield { type: 'output', text };
        break;
      }
      case 'if': yield* execute((yield* evaluate(node.test)) ? node.yes : node.no ?? { type: 'empty' }); break;
      case 'while': { let loops = 0; while (yield* evaluate(node.test)) { yield* execute(node.body); if (++loops > 10_000) throw new Error('Loop exceeded 10,000 iterations.'); } break; }
      case 'for': { if (node.init) yield* execute(node.init); let loops = 0; while (yield* evaluate(node.test)) { yield* execute(node.body); if (node.update) yield* execute(node.update); if (++loops > 10_000) throw new Error('Loop exceeded 10,000 iterations.'); } break; }
      default: throw new Error('Unsupported Java statement.');
    }
  };
  try { yield* execute(methods.get('main').body); }
  catch (result) { if (!(result instanceof ReturnValue)) throw result; }
  return output;
}

function validateCode(code) {
  if (typeof code !== 'string' || code.length > 50_000) throw new Error('Source code must be under 50,000 characters.');
  return new Parser(tokenize(code)).program();
}

export function interpretJavaSubset(code, input = '', language = 'java') {
  if (typeof input !== 'string' || input.length > 10_000) throw new Error('Standard input must be under 10,000 characters.');
  let inputIndex = 0; let output = '';
  const readToken = () => {
    const tokenMatcher = /\S+/g; tokenMatcher.lastIndex = inputIndex; const match = tokenMatcher.exec(input);
    if (!match) throw new Error('The program requested more input than provided.');
    inputIndex = tokenMatcher.lastIndex;
    if (language !== 'java') {
      // ReadLine and input consume their newline. Continue to accept legacy
      // whitespace-separated numeric exercises, too.
      const newline = /^[ \t]*\r?\n/.exec(input.slice(inputIndex));
      if (newline) inputIndex += newline[0].length;
    }
    return match[0];
  };
  const readLine = () => {
    if (inputIndex >= input.length) throw new Error('The program requested more input than provided.');
    const end = input.indexOf('\n', inputIndex);
    if (end < 0) { const line = input.slice(inputIndex).replace(/\r$/, ''); inputIndex = input.length; return line; }
    const line = input.slice(inputIndex, end).replace(/\r$/, ''); inputIndex = end + 1; return line;
  };
  const program = runProgram(validateCode(code), language); let step = program.next();
  while (!step.done) {
    if (step.value.type === 'output') output += step.value.text;
    else {
      const token = step.value.method === 'nextLine' ? readLine() : readToken();
      if (step.value.method === 'nextInt' && !/^[+-]?\d+$/.test(token)) throw new Error('Expected a whole number in program input.');
      step = program.next(token); continue;
    }
    step = program.next();
  }
  return output;
}

export function createInteractiveProgram(code, language = 'java') { return runProgram(validateCode(code), language); }


export function evaluateJavaSubmission(code, customInput, cases, language = 'java') {
  if (!Array.isArray(cases) || cases.length < 1 || cases.length > 50) throw new Error('The challenge test set is invalid.');
  let output = '', sampleError;
  // Validate syntax once before collecting per-case runtime failures.
  validateCode(code);
  try { output = interpretJavaSubset(code, customInput, language); }
  catch (error) { sampleError = error.message.slice(0, 240); }
  const checks = cases.map((test) => {
    try { return interpretJavaSubset(code, test.input, language).replace(/\r\n/g, '\n').trimEnd() === String(test.expected).replace(/\r\n/g, '\n').trimEnd(); }
    catch { return false; }
  });
  return { output, checks, sampleError };
}
