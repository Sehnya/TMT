// Frontend Utility Functions Tests
// Run: node tests/utils.test.js

const results = [];
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    results.push({ name, status: 'PASS' });
    passed++;
  } catch (e) {
    results.push({ name, status: 'FAIL', error: e.message });
    failed++;
  }
}

function expect(actual) {
  return {
    toBe: (expected) => {
      if (actual !== expected) throw new Error(`Expected ${expected}, got ${actual}`);
    },
    toEqual: (expected) => {
      if (JSON.stringify(actual) !== JSON.stringify(expected)) 
        throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
    },
    toBeTruthy: () => {
      if (!actual) throw new Error(`Expected truthy, got ${actual}`);
    },
    toBeFalsy: () => {
      if (actual) throw new Error(`Expected falsy, got ${actual}`);
    }
  };
}

// === Utility Functions (copied from App.tsx) ===
const toDateStr = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
const parseLocalDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const getMonthDays = (year, month) => {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const days = [];
  for (let i = 0; i < first.getDay(); i++) days.push(null);
  for (let i = 1; i <= last.getDate(); i++) days.push(new Date(year, month, i));
  return days;
};
const to12Hour = (time) => {
  if (!time) return '';
  const [h, m] = time.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return `${hour}:${m.toString().padStart(2, '0')} ${period}`;
};
const getNextDate = (date, recurrence) => {
  const d = parseLocalDate(date);
  if (recurrence === 'daily') d.setDate(d.getDate() + 1);
  else if (recurrence === 'weekly') d.setDate(d.getDate() + 7);
  else if (recurrence === 'monthly') d.setMonth(d.getMonth() + 1);
  else if (recurrence === 'yearly') d.setFullYear(d.getFullYear() + 1);
  return toDateStr(d);
};
const getRecurringDates = (startDate, recurrence, count) => {
  const dates = [startDate];
  let current = startDate;
  for (let i = 1; i < count; i++) {
    current = getNextDate(current, recurrence);
    dates.push(current);
  }
  return dates;
};

// === Tests ===

console.log('Running Frontend Utility Tests...\n');

// toDateStr tests
test('toDateStr: formats date correctly', () => {
  expect(toDateStr(new Date(2024, 11, 25))).toBe('2024-12-25');
});

test('toDateStr: pads single digit month', () => {
  expect(toDateStr(new Date(2024, 0, 5))).toBe('2024-01-05');
});

test('toDateStr: pads single digit day', () => {
  expect(toDateStr(new Date(2024, 5, 3))).toBe('2024-06-03');
});

// parseLocalDate tests
test('parseLocalDate: parses date string correctly', () => {
  const d = parseLocalDate('2024-12-25');
  expect(d.getFullYear()).toBe(2024);
  expect(d.getMonth()).toBe(11);
  expect(d.getDate()).toBe(25);
});

test('parseLocalDate: handles single digit month/day', () => {
  const d = parseLocalDate('2024-01-05');
  expect(d.getMonth()).toBe(0);
  expect(d.getDate()).toBe(5);
});

// addDays tests
test('addDays: adds days correctly', () => {
  const d = new Date(2024, 11, 25);
  const result = addDays(d, 3);
  expect(result.getDate()).toBe(28);
});

test('addDays: handles month boundary', () => {
  const d = new Date(2024, 11, 30);
  const result = addDays(d, 5);
  expect(result.getMonth()).toBe(0);
  expect(result.getFullYear()).toBe(2025);
});

test('addDays: does not mutate original date', () => {
  const d = new Date(2024, 11, 25);
  addDays(d, 5);
  expect(d.getDate()).toBe(25);
});

// to12Hour tests
test('to12Hour: converts morning time', () => {
  expect(to12Hour('09:30')).toBe('9:30 AM');
});

test('to12Hour: converts afternoon time', () => {
  expect(to12Hour('14:45')).toBe('2:45 PM');
});

test('to12Hour: handles noon', () => {
  expect(to12Hour('12:00')).toBe('12:00 PM');
});

test('to12Hour: handles midnight', () => {
  expect(to12Hour('00:00')).toBe('12:00 AM');
});

test('to12Hour: returns empty for empty input', () => {
  expect(to12Hour('')).toBe('');
});

// getNextDate tests
test('getNextDate: daily adds 1 day', () => {
  expect(getNextDate('2024-12-25', 'daily')).toBe('2024-12-26');
});

test('getNextDate: daily crosses month boundary', () => {
  expect(getNextDate('2024-12-31', 'daily')).toBe('2025-01-01');
});

test('getNextDate: weekly adds 7 days', () => {
  expect(getNextDate('2024-12-25', 'weekly')).toBe('2025-01-01');
});

test('getNextDate: monthly adds 1 month', () => {
  expect(getNextDate('2024-12-25', 'monthly')).toBe('2025-01-25');
});

test('getNextDate: yearly adds 1 year', () => {
  expect(getNextDate('2024-12-25', 'yearly')).toBe('2025-12-25');
});

// getRecurringDates tests
test('getRecurringDates: generates correct daily dates', () => {
  const dates = getRecurringDates('2024-12-25', 'daily', 5);
  expect(dates).toEqual(['2024-12-25', '2024-12-26', '2024-12-27', '2024-12-28', '2024-12-29']);
});

test('getRecurringDates: generates correct weekly dates', () => {
  const dates = getRecurringDates('2024-12-25', 'weekly', 3);
  expect(dates).toEqual(['2024-12-25', '2025-01-01', '2025-01-08']);
});

test('getRecurringDates: generates correct monthly dates', () => {
  const dates = getRecurringDates('2024-12-25', 'monthly', 3);
  expect(dates).toEqual(['2024-12-25', '2025-01-25', '2025-02-25']);
});

test('getRecurringDates: generates single date for count 1', () => {
  const dates = getRecurringDates('2024-12-25', 'daily', 1);
  expect(dates).toEqual(['2024-12-25']);
});

// getMonthDays tests
test('getMonthDays: returns correct number of days for December 2024', () => {
  const days = getMonthDays(2024, 11);
  const actualDays = days.filter(d => d !== null);
  expect(actualDays.length).toBe(31);
});

test('getMonthDays: includes padding for first week', () => {
  const days = getMonthDays(2024, 11); // Dec 2024 starts on Sunday
  expect(days[0]).toBeTruthy(); // Dec 1 is Sunday, no padding needed
});

// Output results
console.log('\n=== Test Results ===\n');
results.forEach(r => {
  const icon = r.status === 'PASS' ? '✅' : '❌';
  console.log(`${icon} ${r.name}`);
  if (r.error) console.log(`   Error: ${r.error}`);
});

console.log(`\n${passed} passed, ${failed} failed\n`);

// Export for report
module.exports = { results, passed, failed };
