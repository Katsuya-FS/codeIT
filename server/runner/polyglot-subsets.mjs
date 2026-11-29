import { createInteractiveProgram as createJavaInteractiveProgram, evaluateJavaSubmission, interpretJavaSubset } from './java-subset.mjs';

function pythonToJava(source) {
  if (typeof source !== 'string' || source.length > 50_000) throw new Error('Source code must be under 50,000 characters.');
  const lines = source.split(/\r?\n/).map((raw, line) => {
    if (raw.includes('\t')) throw new Error(`Python line ${line + 1}: use spaces for indentation.`);
    const text = raw.trim();
    if (!text || text.startsWith('#')) return null;
    return { indent: raw.length - raw.trimStart().length, text, line: line + 1 };
  }).filter(Boolean);
  const names = new Set();
  let cursor = 0;
  const nextMeaningful = (from) => { let index = from; while (index < lines.length && !lines[index]) index++; return index; };
  const expression = (value, line) => {
    let result = value.trim().replace(/\b([A-Za-z_]\w*)\s*\[\s*:\s*:\s*-1\s*\]/g, 'new StringBuilder($1).reverse().toString()').replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\band\b/g, '&&').replace(/\bor\b/g, '||').replace(/\bnot\b/g, '!');
    if (!result || /\b(?:import|exec|eval|open|__import__)\b|\b(?:lambda|class|def|try|with|yield)\b/.test(result)) throw new Error(`Python line ${line}: this expression is outside the supported learning subset.`);
    return result;
  };
  const simple = (text, line) => {
    const print = text.match(/^print\((.*)\)$/);
    if (print) return `System.out.println(${expression(print[1], line)});`;
    const input = text.match(/^([A-Za-z_]\w*)\s*=\s*(int|float)?\s*\(\s*input\(\s*\)\s*\)$/);
    if (input) {
      const [, name, kind] = input; const type = kind === 'float' ? 'double' : kind ? 'int' : 'String';
      const value = kind === 'float' ? '__input.nextInt()' : kind ? '__input.nextInt()' : '__input.nextLine()';
      if (names.has(name)) return `${name} = ${value};`;
      names.add(name); return `${type} ${name} = ${value};`;
    }
    const assign = text.match(/^([A-Za-z_]\w*)\s*(\+=|-=|\*=|=)\s*(.+)$/);
    if (assign) {
      const [, name, op, raw] = assign; const value = expression(raw, line);
      if (names.has(name) || op !== '=') return `${name} ${op} ${value};`;
      names.add(name);
      const type = /^"/.test(value) ? 'String' : /^(?:true|false)$/.test(value) ? 'boolean' : value.includes('.') && /^\d/.test(value) ? 'double' : 'int';
      return `${type} ${name} = ${value};`;
    }
    if (/^pass$/.test(text)) return ';';
    throw new Error(`Python line ${line}: unsupported statement.`);
  };
  const block = (indent) => {
    const output = [];
    while (cursor < lines.length) {
      const index = nextMeaningful(cursor);
      if (index >= lines.length) { cursor = index; break; }
      const item = lines[index];
      if (item.indent < indent) { cursor = index; break; }
      if (item.indent > indent) throw new Error(`Python line ${item.line}: unexpected indentation.`);
      cursor = index + 1;
      const compound = item.text.match(/^(if|while)\s+(.+):$/);
      const loop = item.text.match(/^for\s+([A-Za-z_]\w*)\s+in\s+range\((.*)\):$/);
      if (compound || loop) {
        const bodyStart = nextMeaningful(cursor);
        if (bodyStart >= lines.length || lines[bodyStart].indent <= item.indent) throw new Error(`Python line ${item.line}: expected an indented block.`);
        const childIndent = lines[bodyStart].indent;
        let head;
        if (compound) head = `${compound[1] === 'if' ? 'if' : 'while'} (${expression(compound[2], item.line)})`;
        else {
          const parts = loop[2].split(',').map((part) => part.trim());
          if (parts.length < 1 || parts.length > 2 || parts.some((part) => !part)) throw new Error(`Python line ${item.line}: range() supports one or two arguments.`);
          const start = parts.length === 1 ? '0' : expression(parts[0], item.line);
          const stop = expression(parts.at(-1), item.line); const variable = loop[1];
          names.add(variable); head = `for (int ${variable} = ${start}; ${variable} < ${stop}; ${variable}++)`;
        }
        output.push(`${head} {`, ...block(childIndent), '}');
        if (compound?.[1] === 'if') {
          const elseIndex = nextMeaningful(cursor);
          if (elseIndex < lines.length && lines[elseIndex].indent === item.indent && lines[elseIndex].text === 'else:') {
            cursor = elseIndex + 1; const elseStart = nextMeaningful(cursor);
            if (elseStart >= lines.length || lines[elseStart].indent <= item.indent) throw new Error(`Python line ${lines[elseIndex].line}: expected an indented block.`);
            output.push('else {', ...block(lines[elseStart].indent), '}');
          }
        }
      } else output.push(simple(item.text, item.line));
    }
    return output;
  };
  if (!lines.length) throw new Error('Enter a Python program to run.');
  const body = block(lines[0].indent);
  if (cursor < lines.length) throw new Error(`Python line ${lines[cursor].line}: could not parse this block.`);
  return `import java.util.*; public class Main { public static void main(String[] args) { Scanner __input = new Scanner(System.in); ${body.join('\n')} } }`;
}

function csharpToJava(source) {
  if (typeof source !== 'string' || source.length > 50_000) throw new Error('Source code must be under 50,000 characters.');
  let body = source.replace(/^\s*using\s+(?:System(?:\.Linq)?|System\.Collections\.Generic)\s*;\s*/gm, '');
  const main = /\b(?:static\s+)?void\s+Main\s*\([^)]*\)\s*\{/m.exec(body);
  if (main) {
    const open = body.indexOf('{', main.index + main[0].length - 1); let depth = 0; let quote = ''; let escaped = false; let close = -1;
    for (let i = open; i < body.length; i++) {
      const char = body[i];
      if (quote) { if (escaped) escaped = false; else if (char === '\\') escaped = true; else if (char === quote) quote = ''; continue; }
      if (char === '"' || char === "'") { quote = char; continue; }
      if (char === '{') depth++;
      if (char === '}' && --depth === 0) { close = i; break; }
    }
    if (close < 0) throw new Error('C# Main method has an unclosed block.');
    body = body.slice(open + 1, close);
  }
  body = body
    .replace(/\b(?:int|long)\.Parse\(\s*Console\.ReadLine\(\)\s*\??\s*\)/g, '__input.nextInt()')
    .replace(/\bConvert\.ToInt32\(\s*Console\.ReadLine\(\)\s*\??\s*\)/g, '__input.nextInt()')
    .replace(/Console\.ReadLine\(\)\s*\??/g, '__input.nextLine()')
    .replace(/new\s+string\(\s*([A-Za-z_]\w*)\.Reverse\(\)\.ToArray\(\)\s*\)/g, 'new StringBuilder($1).reverse().toString()')
    .replace(/Console\.WriteLine\s*\(/g, 'System.out.println(')
    .replace(/Console\.Write\s*\(/g, 'System.out.print(');
  if (/\b(?:namespace|unsafe|Process|File|Directory|Environment|Assembly|Reflection)\b/.test(body)) throw new Error('This C# feature is outside the supported learning subset.');
  return `import java.util.*; public class Main { public static void main(String[] args) { Scanner __input = new Scanner(System.in); ${body} } }`;
}

function prepare(language, code) {
  if (language === 'java') return code;
  if (language === 'python') return pythonToJava(code);
  if (language === 'csharp') return csharpToJava(code);
  throw new Error('Choose Java, Python, or C# for this challenge.');
}

export function interpretCode(language, code, input = '') { return interpretJavaSubset(prepare(language, code), input); }
export function createInteractiveCodeProgram(language, code) { return createJavaInteractiveProgram(prepare(language, code)); }
export function evaluateCodeSubmission(language, code, customInput, cases) {
  if (language === 'java') return evaluateJavaSubmission(code, customInput, cases);
  return evaluateJavaSubmission(prepare(language, code), customInput, cases);
}
