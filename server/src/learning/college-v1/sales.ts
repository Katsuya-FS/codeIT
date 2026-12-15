import { BadRequestException } from '../../http/errors';

type Order = [customerId: number, amount: number, status: string, month: number];
type Store = { customers: [number, string][]; orders: Order[] };
export const store: Store = {
  customers: [
    [1, 'Mia'],
    [2, 'Leo'],
    [3, 'Mia'],
  ],
  orders: [
    [1, 20, 'paid', 5],
    [2, 40, 'pending', 5],
    [1, 50, 'paid', 5],
    [3, 10, 'paid', 5],
    [2, 25, 'paid', 4],
  ],
};
export const stores: Store[] = [
  store,
  { customers: [], orders: [] },
  {
    customers: [[10, 'Sam']],
    orders: [
      [10, 9, 'paid', 5],
      [10, 9, 'paid', 5],
      [10, 4, 'pending', 5],
    ],
  },
  {
    customers: [
      [3, 'Jo'],
      [4, 'Jo'],
    ],
    orders: [
      [3, 20, 'paid', 5],
      [4, 30, 'paid', 5],
    ],
  },
  { customers: [[1, 'Sam']], orders: [[2, 99, 'paid', 5]] },
  {
    customers: [[3, 'Liu']],
    orders: [
      [3, 10, 'paid', 6],
      [3, 3, 'paid', 5],
    ],
  },
  { customers: [[2, 'Ray']], orders: [[2, 10, 'pending', 5]] },
  { customers: [[4, 'Kim']], orders: [[4, 0, 'paid', 5]] },
  {
    customers: [
      [3, 'Ben'],
      [1, 'Jan'],
    ],
    orders: [
      [1, 42, 'paid', 5],
      [3, 15, 'paid', 5],
      [1, 10, 'paid', 5],
    ],
  },
];

function format(rows: Map<number, number>) {
  return (
    [...rows]
      .sort(([a], [b]) => a - b)
      .map(([id, total]) => id + ' | ' + total)
      .join('\n') || '(no rows)'
  );
}
export function expectedSales(data: Store) {
  const rows = new Map<number, number>();
  for (const [id] of data.customers) {
    const paid = data.orders.filter(([key, , status, m]) => key === id && status === 'paid' && m === 5);
    if (paid.length)
      rows.set(
        id,
        paid.reduce((sum, row) => sum + row[1], 0),
      );
  }
  return format(rows);
}

// Parse only the documented reporting grammar. No database connection,
// embedded expressions, user-defined functions, dynamic evaluation or joins beyond this pair.
export function parseReport(sql: string) {
  const tokens =
    sql.match(/'[a-zA-Z]+'|[a-zA-Z_]\w*|\d+|[^\s]/g)?.map((t) => (t.startsWith("'") ? t : t.toLowerCase())) ?? [];
  let i = 0;
  const fail = (message: string): never => {
    throw new BadRequestException(message + ' (token ' + (i + 1) + ').');
  };
  if (tokens.length > 120) fail('Use a single short query');
  const take = (s: string) => tokens[i] === s && !!++i;
  function need(s: string) {
    if (!take(s)) fail('Expected ' + s.toUpperCase());
  }
  function name() {
    if (!/^[a-z_]\w*$/.test(tokens[i] ?? '')) fail('Expected a column, alias or table');
    return tokens[i++];
  }
  function col() {
    const first = name();
    return take('.') ? first + '.' + name() : first;
  }
  const alias = () =>
    take('as') || (/^[a-z_]/.test(tokens[i] ?? '') && !['from', 'join', 'inner', 'on'].includes(tokens[i]))
      ? name()
      : undefined;
  need('select');
  const key = col();
  alias();
  need(',');
  need('sum');
  need('(');
  const field = col();
  need(')');
  alias();
  need('from');
  const tables = new Map<string, string>();
  function table() {
    const t = name();
    if (!['orders', 'customers'].includes(t) || [...tables.values()].includes(t))
      fail('Join customers and orders once each');
    const label = alias() ?? t;
    if (tables.has(label)) fail('Use distinct aliases');
    tables.set(label, t);
  }
  function resolve(s: string) {
    const parts = s.split('.'),
      column = parts.pop()!;
    const owner =
      column === 'id' ? 'customers' : ['amount', 'customer_id', 'status', 'month'].includes(column) ? 'orders' : '';
    if (!owner || (parts.length && tables.get(parts[0]) !== owner)) fail('Unknown column ' + s);
    return column;
  }
  table();
  take('inner');
  need('join');
  table();
  need('on');
  const left = resolve(col());
  need('=');
  const right = resolve(col());
  if ([left, right].sort().join() !== 'customer_id,id') fail('Join the customer key to its order reference');
  const ids = ['id', 'customer_id'];
  if (!ids.includes(resolve(key)) || resolve(field) !== 'amount') fail('Select a customer key and sum order amounts');
  const filters = new Map<string, string>();
  if (take('where'))
    do {
      const value = () => (/^['\d]/.test(tokens[i] ?? '') ? tokens[i++] : resolve(col()));
      let a = value();
      need('=');
      let b = value();
      if (/^['\d]/.test(a)) [a, b] = [b, a];
      if (filters.has(a) || !((a === 'status' && /^'[a-zA-Z]+'$/.test(b)) || (a === 'month' && /^\d+$/.test(b))))
        fail('Use one equality per filter on status or month');
      filters.set(a, b);
    } while (take('and'));
  need('group');
  need('by');
  if (!ids.includes(resolve(col()))) fail('Group by customer key');
  if (take('order')) {
    need('by');
    if (!ids.includes(resolve(col()))) fail('Sort by customer key');
    take('asc');
  }
  take(';');
  if (i !== tokens.length) fail('Unexpected input after the report');
  return (data: Store) => {
    const rows = new Map<number, number>();
    for (const [id, amount, status, m] of data.orders) {
      if (!data.customers.some(([c]) => c === id)) continue;
      if (filters.has('month') && Number(filters.get('month')) !== m) continue;
      if (filters.has('status') && filters.get('status') !== "'" + status + "'") continue;
      rows.set(id, (rows.get(id) ?? 0) + amount);
    }
    return format(rows);
  };
}
