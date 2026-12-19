// JSON exactly as Python writes json.dumps(obj, sort_keys=True, separators=(",", ":")):
// keys sorted by code point, ASCII-only strings with Python's escapes, null for None,
// true and false, integers in full, floats as Python's repr (shortest round-trip digits,
// exponent form below 1e-4 or from 1e16 on, ".0" on integral values), NaN and Infinity
// as Python spells them.
//
// JavaScript numbers do not say whether they were ints or floats. Integral numbers are
// written as ints; wrap a value in pyFloat() to write it as a Python float (1 -> "1.0").
// BigInts are written as ints. No dependencies; runs unchanged in browsers and in Node.

export class PyFloat {
  constructor(value) {
    this.value = Number(value);
  }
}
export const pyFloat = (value) => new PyFloat(value);

// repr(float) of CPython: float_repr_style 'short', mode 'r'.
export function floatRepr(x) {
  if (Number.isNaN(x)) return 'NaN';
  if (x === Infinity) return 'Infinity';
  if (x === -Infinity) return '-Infinity';
  if (x === 0) return Object.is(x, -0) ? '-0.0' : '0.0';
  const sign = x < 0 ? '-' : '';
  // Shortest round-trip digits, closest to x (Number::toString), and the decimal exponent.
  const s = String(Math.abs(x));
  let digits;
  let point; // value = 0.d1d2...dn * 10**point
  const e = s.indexOf('e');
  const mantissa = e < 0 ? s : s.slice(0, e);
  const exp10 = e < 0 ? 0 : Number(s.slice(e + 1));
  const dot = mantissa.indexOf('.');
  const intPart = dot < 0 ? mantissa : mantissa.slice(0, dot);
  const fracPart = dot < 0 ? '' : mantissa.slice(dot + 1);
  digits = intPart + fracPart;
  point = intPart.length + exp10;
  const lead = digits.length - digits.replace(/^0+/, '').length;
  digits = digits.slice(lead);
  point -= lead;
  digits = digits.replace(/0+$/, '');
  if (point <= -4 || point > 16) {
    const exponent = point - 1;
    const head = digits.length > 1 ? digits[0] + '.' + digits.slice(1) : digits;
    const absExp = String(Math.abs(exponent)).padStart(2, '0');
    return sign + head + 'e' + (exponent < 0 ? '-' : '+') + absExp;
  }
  if (point <= 0) return sign + '0.' + '0'.repeat(-point) + digits;
  if (point >= digits.length) return sign + digits + '0'.repeat(point - digits.length) + '.0';
  return sign + digits.slice(0, point) + '.' + digits.slice(point);
}

const ESC = { 0x22: '\\"', 0x5c: '\\\\', 0x0a: '\\n', 0x0d: '\\r', 0x09: '\\t', 0x08: '\\b', 0x0c: '\\f' };
export function stringRepr(text) {
  let out = '"';
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (ESC[c]) out += ESC[c];
    else if (c < 0x20 || c > 0x7e) out += '\\u' + c.toString(16).padStart(4, '0');
    else out += text[i];
  }
  return out + '"';
}

function codePointCompare(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; ) {
    const x = a.codePointAt(i);
    const y = b.codePointAt(i);
    if (x !== y) return x < y ? -1 : 1;
    i += x > 0xffff ? 2 : 1;
  }
  return a.length - b.length;
}

function intRepr(x) {
  return Number.isSafeInteger(x) ? String(x) : BigInt(x).toString();
}

export function canonical(value) {
  if (value === null) return 'null';
  switch (typeof value) {
    case 'boolean':
      return value ? 'true' : 'false';
    case 'bigint':
      return value.toString();
    case 'number':
      return Number.isInteger(value) && !Object.is(value, -0) ? intRepr(value) : floatRepr(value);
    case 'string':
      return stringRepr(value);
    case 'object':
      break;
    default:
      throw new TypeError('cannot write ' + typeof value + ' as JSON');
  }
  if (value instanceof PyFloat) return floatRepr(value.value);
  if (Array.isArray(value) || ArrayBuffer.isView(value)) {
    const parts = [];
    for (let i = 0; i < value.length; i++) parts.push(canonical(value[i]));
    return '[' + parts.join(',') + ']';
  }
  const keys = Object.keys(value).sort(codePointCompare);
  const parts = [];
  for (const k of keys) {
    if (value[k] === undefined) throw new TypeError('undefined value for key ' + k);
    parts.push(stringRepr(k) + ':' + canonical(value[k]));
  }
  return '{' + parts.join(',') + '}';
}
