/** A small Bases expression interpreter. Never executes JavaScript. */
const safeName = (name) => !['__proto__', 'prototype', 'constructor'].includes(name);

function tokenize(source) {
  const tokens = [];
  let i = 0;
  while (i < source.length) {
    const rest = source.slice(i);
    if (/^\s/.test(rest)) { i++; continue; }
    const char = source[i];
    if (char === '"' || char === "'") {
      const quote = char; let value = ''; let closed = false; i++;
      while (i < source.length) {
        const c = source[i++];
        if (c === quote) { closed = true; break; }
        if (c === '\\') {
          const next = source[i++];
          if (next === undefined) throw new Error('字符串未闭合');
          value += ({ n: '\n', r: '\r', t: '\t' })[next] ?? next;
        } else value += c;
      }
      if (!closed) throw new Error('字符串未闭合');
      tokens.push({ type: 'literal', value }); continue;
    }
    const number = rest.match(/^\d+(?:\.\d+)?/);
    if (number) { tokens.push({ type: 'literal', value: Number(number[0]) }); i += number[0].length; continue; }
    const name = rest.match(/^[\p{L}_$][\p{L}\p{N}_$]*/u);
    if (name) {
      const value = name[0];
      if (!safeName(value)) throw new Error('不允许访问该属性');
      tokens.push(['true', 'false', 'null'].includes(value)
        ? { type: 'literal', value: value === 'null' ? null : value === 'true' }
        : { type: 'name', value });
      i += value.length; continue;
    }
    const operator = rest.match(/^(==|!=|>=|<=|&&|\|\||[!><().,\[\]-])/);
    if (!operator) throw new Error(`暂不支持的表达式符号：${char}`);
    tokens.push({ type: operator[0], value: operator[0] }); i += operator[0].length;
  }
  tokens.push({ type: 'end' }); return tokens;
}

const methods = new Set(['file.inFolder', 'file.hasTag', 'contains', 'isEmpty']);
const fileProperties = new Set(['name', 'basename', 'path', 'folder', 'ext', 'size', 'tags']);

export function compileExpression(source) {
  if (typeof source !== 'string' || source.length > 4000) throw new Error('查询表达式必须是长度有限的字符串');
  const tokens = tokenize(source); let cursor = 0;
  const peek = () => tokens[cursor];
  const take = (type) => { if (peek().type === type) return tokens[cursor++]; return null; };
  const expect = (type) => { const t = take(type); if (!t) throw new Error(`需要 ${type}，实际为 ${peek().type}`); return t; };

  function primary() {
    if (take('(')) { const result = expression(); expect(')'); return result; }
    if (peek().type === 'literal') return { type: 'literal', value: tokens[cursor++].value };
    const parts = [expect('name').value];
    while (peek().type === '.' || peek().type === '[') {
      if (take('.')) parts.push(expect('name').value);
      else {
        expect('['); const key = expect('literal').value; expect(']');
        if (typeof key !== 'string' || !safeName(key)) throw new Error('属性名无效');
        parts.push(key);
      }
    }
    if (parts[0] === 'formula' || parts[0] === 'this') throw new Error(`首版暂不支持 ${parts[0]} 上下文`);
    if (take('(')) {
      const args = [];
      if (peek().type !== ')') { do { args.push(expression()); } while (take(',')); }
      expect(')');
      const full = parts.join('.'); const method = parts.at(-1);
      if (!methods.has(full) && !['contains', 'isEmpty'].includes(method)) throw new Error(`暂不支持函数 ${full}`);
      if (['file.inFolder', 'file.hasTag'].includes(full) && args.length !== 1) throw new Error(`${full} 需要一个参数`);
      if (method === 'contains' && args.length !== 1) throw new Error('contains 需要一个参数');
      if (method === 'isEmpty' && args.length !== 0) throw new Error('isEmpty 不接受参数');
      return { type: 'call', parts, args };
    }
    if (parts[0] === 'file' && (parts.length !== 2 || !fileProperties.has(parts[1]))) throw new Error(`暂不支持文件属性 ${parts.join('.')}`);
    return { type: 'property', parts };
  }
  function unary() {
    if (take('!')) return { type: 'not', child: unary() };
    if (take('-')) return { type: 'negative', child: unary() };
    return primary();
  }
  function compare() {
    let left = unary();
    while (['==', '!=', '>', '<', '>=', '<='].includes(peek().type)) {
      const operator = tokens[cursor++].type; left = { type: 'binary', operator, left, right: unary() };
    }
    return left;
  }
  function and() { let left = compare(); while (take('&&')) left = { type: 'binary', operator: '&&', left, right: compare() }; return left; }
  function expression() { let left = and(); while (take('||')) left = { type: 'binary', operator: '||', left, right: and() }; return left; }
  const tree = expression(); expect('end');
  return (note) => evaluate(tree, note);
}

export function propertyValue(note, property) {
  const parts = Array.isArray(property) ? property : property.split('.');
  if (parts[0] === 'file') return note.file?.[parts[1]] ?? null;
  const keys = parts[0] === 'note' ? parts.slice(1) : parts;
  let result = note.data;
  for (const key of keys) {
    if (!safeName(key) || !result || typeof result !== 'object' || !Object.hasOwn(result, key)) return null;
    result = result[key];
  }
  return result ?? null;
}

function evaluate(node, note) {
  if (node.type === 'literal') return node.value;
  if (node.type === 'property') return propertyValue(note, node.parts);
  if (node.type === 'not') return !evaluate(node.child, note);
  if (node.type === 'negative') return -Number(evaluate(node.child, note));
  if (node.type === 'call') {
    const full = node.parts.join('.'); const arg = node.args[0] && evaluate(node.args[0], note);
    if (full === 'file.inFolder') return typeof arg === 'string' && (note.file.folder === arg.replace(/\/$/, '') || note.file.folder.startsWith(arg.replace(/\/$/, '') + '/'));
    if (full === 'file.hasTag') return typeof arg === 'string' && note.tags.some((tag) => tag === arg.replace(/^#/, '') || tag.startsWith(arg.replace(/^#/, '') + '/'));
    const value = propertyValue(note, node.parts.slice(0, -1));
    if (node.parts.at(-1) === 'contains') return (Array.isArray(value) || typeof value === 'string') && value.includes(arg);
    if (node.parts.at(-1) === 'isEmpty') return value == null || value === '' || (Array.isArray(value) && value.length === 0);
  }
  const left = evaluate(node.left, note);
  if (node.operator === '&&') return Boolean(left && evaluate(node.right, note));
  if (node.operator === '||') return Boolean(left || evaluate(node.right, note));
  const right = evaluate(node.right, note);
  if (node.operator === '==') return left === right;
  if (node.operator === '!=') return left !== right;
  if (left == null || right == null) return false;
  if (node.operator === '>') return left > right;
  if (node.operator === '<') return left < right;
  if (node.operator === '>=') return left >= right;
  if (node.operator === '<=') return left <= right;
  return false;
}

export function compileFilter(filter) {
  if (filter == null) return () => true;
  if (typeof filter === 'string') { const fn = compileExpression(filter); return (note) => Boolean(fn(note)); }
  if (typeof filter !== 'object' || Array.isArray(filter)) throw new Error('筛选必须是表达式或 and/or/not 对象');
  const keys = Object.keys(filter);
  if (keys.length !== 1 || !['and', 'or', 'not'].includes(keys[0]) || !Array.isArray(filter[keys[0]])) throw new Error('筛选对象只接受一个 and/or/not 数组');
  const key = keys[0]; const children = filter[key].map(compileFilter);
  if (key === 'and') return (note) => children.every((fn) => fn(note));
  if (key === 'or') return (note) => children.some((fn) => fn(note));
  return (note) => children.every((fn) => !fn(note));
}

export function queryBase(base, view, notes) {
  if (!['cards', 'table', 'list'].includes(view.type)) throw new Error(`暂不支持视图 ${view.type}`);
  if (view.groupOrder !== undefined) throw new Error('首版暂不支持 groupOrder，请使用简单 groupBy');
  if (base.formulas || base.summaries || view.summaries) throw new Error('首版暂不支持公式与聚合，请移除相关定义或使用另一视图');
  const global = compileFilter(base.filters); const local = compileFilter(view.filters);
  const sort = view.sort ?? [];
  if (!Array.isArray(sort) || sort.some((item) => !item || typeof item.property !== 'string' || !['ASC', 'DESC'].includes(item.direction))) throw new Error('排序格式无效');
  const result = notes.filter((note) => global(note) && local(note));
  result.sort((a, b) => {
    for (const item of sort) {
      const av = propertyValue(a, item.property); const bv = propertyValue(b, item.property);
      if (av == null && bv == null) continue;
      if (av == null) return 1;
      if (bv == null) return -1;
      const comparison = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv), 'zh-CN', { numeric: true });
      if (comparison) return item.direction === 'DESC' ? -comparison : comparison;
    }
    return a.path.localeCompare(b.path, 'zh-CN', { numeric: true });
  });
  if (view.limit !== undefined && (!Number.isInteger(view.limit) || view.limit < 0)) throw new Error('limit 必须是非负整数');
  return view.limit === undefined ? result : result.slice(0, view.limit);
}
