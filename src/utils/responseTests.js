// Checks saved with a request and run against its response.
// A test is { source, target, op, expected, active }.

export const TEST_SOURCES = [
  { value: 'status', label: 'Status code' },
  { value: 'json', label: 'JSON value', target: 'Path, e.g. data.items[0].id' },
  { value: 'body', label: 'Body text' },
  { value: 'header', label: 'Header', target: 'Header name' },
  { value: 'time', label: 'Time (ms)' }
];

export const TEST_OPERATORS = [
  { value: 'equals', label: 'equals' },
  { value: 'notEquals', label: 'does not equal' },
  { value: 'contains', label: 'contains' },
  { value: 'lessThan', label: 'is less than' },
  { value: 'greaterThan', label: 'is greater than' },
  { value: 'exists', label: 'exists', noExpected: true },
  { value: 'notExists', label: 'does not exist', noExpected: true }
];

export const NEW_TEST = { source: 'status', target: '', op: 'equals', expected: '200', active: true };

const findSource = (test) => TEST_SOURCES.find((s) => s.value === test.source);
const findOperator = (test) => TEST_OPERATORS.find((o) => o.value === test.op);

export const needsTarget = (test) => Boolean(findSource(test)?.target);
export const needsExpected = (test) => !findOperator(test)?.noExpected;

// "data.items[0].id", "$.data" and 'data["odd.key"]' become lists of keys.
// Returns null when the path cannot be read.
export function parseJsonPath(path) {
  let rest = path.trim();
  if (rest === '$') return [];
  rest = rest.replace(/^\$(?=[.[])/, '').replace(/^\./, '');

  const keys = [];
  const segment = /^(?:\[(\d+)\]|\["([^"]*)"\]|\['([^']*)'\]|\.?([^.[\]]+))/;
  while (rest) {
    const match = rest.match(segment);
    if (!match) return null;
    keys.push(match[1] ?? match[2] ?? match[3] ?? match[4]);
    rest = rest.slice(match[0].length);
  }
  return keys;
}

const readPath = (data, keys) => {
  let value = data;
  for (const key of keys) {
    if (value === null || typeof value !== 'object' || !Object.hasOwn(value, key)) return undefined;
    value = value[key];
  }
  return value;
};

const isSame = (a, b) => {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && isSame(a[k], b[k]));
};

// The expected box is always text, so read it as JSON when the response value is not a string.
const matchesText = (actual, expected) => {
  if (actual === expected) return true;
  try {
    return isSame(actual, JSON.parse(expected));
  } catch {
    return false;
  }
};

const containsText = (actual, expected) => {
  if (Array.isArray(actual)) return actual.some((item) => matchesText(item, expected));
  return (typeof actual === 'string' ? actual : JSON.stringify(actual)).includes(expected);
};

const toNumber = (value) => {
  if (typeof value === 'number') return value;
  return typeof value === 'string' && value.trim() ? Number(value) : NaN;
};

const show = (value) => {
  if (value === undefined) return 'nothing';
  const text = JSON.stringify(value);
  return text.length > 120 ? `${text.slice(0, 120)}…` : text;
};

// Returns { value } or { problem } when the value cannot be read at all.
const readActual = (test, target, response) => {
  switch (test.source) {
    case 'status':
      return { value: response.status };
    case 'time':
      return { value: response.time };
    case 'body':
      return { value: typeof response.data === 'string' ? response.data : JSON.stringify(response.data) };
    case 'header': {
      if (!target) return { problem: 'Header name is empty' };
      const entry = Object.entries(response.headers || {}).find(([key]) => key.toLowerCase() === target.toLowerCase());
      return { value: entry?.[1] };
    }
    case 'json': {
      if (!target) return { problem: 'JSON path is empty. Use $ for the whole body' };
      if (!response.isJson) return { problem: 'Response is not JSON' };
      const keys = parseJsonPath(target);
      return keys ? { value: readPath(response.data, keys) } : { problem: 'JSON path is not valid' };
    }
    default:
      return { problem: 'Unknown test type' };
  }
};

const compare = (op, actual, expected) => {
  if (op === 'exists') return { passed: actual !== undefined };
  if (op === 'notExists') return { passed: actual === undefined };
  if (actual === undefined) return { passed: false, problem: 'Value was not found in the response' };

  switch (op) {
    case 'equals':
      return { passed: matchesText(actual, expected) };
    case 'notEquals':
      return { passed: !matchesText(actual, expected) };
    case 'contains':
      if (!expected) return { passed: false, problem: 'Expected value is empty' };
      return { passed: containsText(actual, expected) };
    case 'lessThan':
    case 'greaterThan': {
      const a = toNumber(actual);
      const b = toNumber(expected);
      if (Number.isNaN(b)) return { passed: false, problem: 'Expected value is not a number' };
      if (Number.isNaN(a)) return { passed: false, problem: `Got ${show(actual)}, which is not a number` };
      return { passed: op === 'lessThan' ? a < b : a > b };
    }
    default:
      return { passed: false, problem: 'Unknown comparison' };
  }
};

// Run the active tests. Returns [{ name, passed, detail }], where detail explains a failure.
export function runResponseTests(tests, response, resolveEnvVars = (text) => text) {
  return (tests || []).filter((test) => test.active).map((test) => {
    const target = needsTarget(test) ? (resolveEnvVars(test.target) || '').trim() : '';
    const expected = resolveEnvVars(test.expected) ?? '';
    const name = [
      findSource(test)?.label ?? test.source,
      target,
      findOperator(test)?.label ?? test.op,
      needsExpected(test) ? expected || '(empty)' : ''
    ].filter(Boolean).join(' ');

    const { value, problem: readProblem } = readActual(test, target, response);
    if (readProblem) return { name, passed: false, detail: readProblem };

    const { passed, problem } = compare(test.op, value, expected);
    return { name, passed, detail: passed ? '' : problem || `Got ${show(value)}` };
  });
}
