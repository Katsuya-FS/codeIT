import { createInteractiveProgram as interactive, evaluateJavaSubmission, interpretJavaSubset } from './java-subset.mjs';

// Translate only the supported classroom syntax. Keep literals out of all
// substitutions, including comment stripping and language-specific operators.
function protectedText(source, python, convert) {
  const pattern = python
    ? /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|#[^\n]*/g
    : /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
  if (source.includes('\u0001')) throw Error('Unexpected control character.');
  const strings = [];
  const masked = source.replace(pattern, token => {
    if (token.startsWith('#') || token.startsWith('/')) return ' ';
    strings.push(token);
    return '\u0001' + (strings.length - 1) + '\u0001';
  });
  return convert(masked).replace(/\u0001(\d+)\u0001/g, (_, i) => strings[i]);
}

function pythonToJava(source) {
  const methods = [], main = [], blocks = [];
  let output = main;
  let names = new Set();
  const expr = value => value
    .replace(/\b(\w+)\s*\[\s*:\s*:\s*-1\s*\]/g, 'new StringBuilder($1).reverse().toString()')
    .replace(/\bfloat\s*\(\s*input\(\s*\)\s*\)/g, '__input.nextDouble()')
    .replace(/\bint\s*\(\s*input\(\s*\)\s*\)/g, '__input.nextInt()')
    .replace(/\binput\(\s*\)/g, '__input.nextLine()')
    .replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false')
    .replace(/\band\b/g, '&&').replace(/\bor\b/g, '||').replace(/\bnot\b/g, '!')
    .replace(/(\x01\d+\x01|\d+)\s*(<=|<|>=|>)\s*(\w+)\s*(<=|<|>=|>)\s*(\x01\d+\x01|\d+)/g, '($1 $2 $3 && $3 $4 $5)')
    .replace(/\/\//g, '~');
  const closeBlock = () => {
    const block = blocks.pop();
    output.push('}');
    if (block.method) { output = main; names = block.outer; }
  };
  let lastIndent = 0, pending = false;
  for (const [i, raw] of source.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line) continue;
    const fail = message => { throw Error('Python line ' + (i + 1) + ': ' + message); };
    if (raw.includes('\t')) fail('use spaces for indentation.');
    const indent = raw.length - raw.trimStart().length;
    if (pending) {
      if (indent <= lastIndent) fail('expected an indented block.');
      blocks.at(-1).indent = indent;
    } else {
      while (blocks.length && indent < blocks.at(-1).indent) closeBlock();
      if (indent !== (blocks.at(-1)?.indent ?? 0)) fail('unexpected indentation.');
    }
    if (blocks.length > 64) fail('too many nested blocks.');
    lastIndent = indent;
    pending = line.endsWith(':');
    const method = line.match(/^def\s+(\w+)\(([^()]*)\):$/);
    if (method) {
      if (indent) fail('define helpers at the top level.');
      const args = method[2].trim() ? method[2].split(',').map(s => s.trim()) : [];
      if (args.some(name => !/^[a-zA-Z_]\w*$/.test(name))) fail('use simple parameter names.');
      blocks.push({ method: true, outer: names });
      names = new Set(args);
      output = methods;
      output.push('static var ' + method[1] + '(' + args.map(name => 'var ' + name).join(',') + ') {');
      continue;
    }
    if (pending) {
      blocks.push({});
      const conditional = line.match(/^(if|elif|while)\s+(.+):$/);
      const loop = line.match(/^for\s+(\w+)\s+in\s+(.+):$/);
      if (conditional) output.push((conditional[1] === 'elif' ? 'else if' : conditional[1]) + '(' + expr(conditional[2]) + '){');
      else if (line === 'else:') output.push('else {');
      else if (loop) {
        const [, name, iterable] = loop;
        const range = iterable.match(/^range\((.*)\)$/);
        names.add(name);
        if (range) {
          const args = range[1].split(',').map(expr);
          if (args.length > 3) fail('range expects a start, stop and optional step.');
          const start = args.length === 1 ? '0' : args[0], stop = args.length === 1 ? args[0] : args[1];
          const step = args[2]?.trim() ?? '1';
          if (!/^-?[1-9]\d*$/.test(step)) fail('use a nonzero integer literal for the step.');
          output.push('for(int ' + name + '=' + start + ';' + name + (step.startsWith('-') ? '>' : '<') + stop + ';' + name + '+=' + step + '){');
        } else if (/^\w+$/.test(iterable)) {
          const idx = '$index' + i;
          output.push('for(int ' + idx + '=0;' + idx + '<len(' + iterable + ');' + idx + '++){ var ' + name + '=' + iterable + '[' + idx + '];');
        } else fail('iterate over a named list, a string or range().');
      } else fail('unsupported block.');
      continue;
    }
    const print = line.match(/^print\((.*)\)$/);
    const assign = line.match(/^(\w+)(\[[^\]]+\])?\s*(\+=|-=|\*=|\/=|=)\s*(.+)$/);
    if (print) {
      const args = print[1];
      output.push('System.out.println(' + expr(args) + ');');
    }
    else if (assign) {
      const [, name, index, op, value] = assign;
      const declare = !index && op === '=' && !names.has(name);
      if (declare) names.add(name);
      output.push((declare ? 'var ' : '') + name + expr(index ?? '') + op + expr(value) + ';');
    } else if (/^return\b/.test(line) && output === methods) output.push(expr(line) + ';');
    else if (/^\w+(?:\.append)?\(.*\)$/.test(line)) output.push(expr(line) + ';');
    else if (line === 'pass') output.push(';');
    else fail('unsupported statement. Check the syntax and any missing colon.');
  }
  if (pending) throw Error('Expected an indented block.');
  while (blocks.length) closeBlock();
  return methods.join('\n') + '\nstatic void main(){\n' + main.join('\n') + '\n}';
}

function csharpToJava(source) {
  const body = source
    .replace(/^\s*using\s+System(?:\.Linq|\.Collections\.Generic)?\s*;\s*/gm, '')
    .replace(/\bvoid\s+Main\s*\(/g, 'void main(')
    .replace(/\b(?:int\.Parse|long\.Parse|Convert\.ToInt32)\(\s*Console\.ReadLine\(\)\s*!?\s*\)/g, '__input.nextInt()')
    .replace(/Console\.ReadLine\(\)!?/g, '__input.nextLine()')
    .replace(/new\s+string\(\s*(\w+)\.Reverse\(\)\.ToArray\(\)\s*\)/g, 'new StringBuilder($1).reverse().toString()')
    .replace(/Console\.WriteLine\s*\(/g, 'System.out.println(')
    .replace(/Console\.Write\s*\(/g, 'System.out.print(');
  return /\bstatic\s+void\s+main\s*\(/.test(body) ? body : 'static void main(){\n' + body + '\n}';
}

function prepare(language, code) {
  if (typeof code !== 'string' || code.length > 50_000) throw Error('Source code must be under 50,000 characters.');
  if (language === 'java') return code;
  if (language === 'python') return protectedText(code, true, pythonToJava);
  if (language === 'csharp') return protectedText(code, false, csharpToJava);
  throw Error('Choose Java, Python, or C# for this challenge.');
}

export function interpretCode(language, code, input = '') { return interpretJavaSubset(prepare(language, code), input, language); }
export function createInteractiveCodeProgram(language, code) { return interactive(prepare(language, code), language); }
export function evaluateCodeSubmission(language, code, customInput, cases) {
  return evaluateJavaSubmission(prepare(language, code), customInput, cases, language);
}
