// Recurring Tasks Test Suite
// Run with: npx ts-node tests/recurring-tasks.test.ts

const toDateStr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const parseLocalDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const getNextDate = (date: string, recurrence: string) => {
  const d = parseLocalDate(date);
  if (recurrence === 'daily') d.setDate(d.getDate() + 1);
  else if (recurrence === 'weekly') d.setDate(d.getDate() + 7);
  else if (recurrence === 'monthly') d.setMonth(d.getMonth() + 1);
  else if (recurrence === 'yearly') d.setFullYear(d.getFullYear() + 1);
  return toDateStr(d);
};

const getRecurringDates = (startDate: string, recurrence: string, count: number) => {
  const dates: string[] = [startDate];
  let current = startDate;
  for (let i = 1; i < count; i++) {
    current = getNextDate(current, recurrence);
    dates.push(current);
  }
  return dates;
};

// Tests
console.log('=== Recurring Tasks Tests ===\n');

// Test 1: Daily recurrence
console.log('Test 1: Daily recurrence from 2024-12-25');
const dailyDates = getRecurringDates('2024-12-25', 'daily', 5);
console.log('Expected: 2024-12-25, 2024-12-26, 2024-12-27, 2024-12-28, 2024-12-29');
console.log('Got:     ', dailyDates.join(', '));
console.log('Pass:', dailyDates.join(',') === '2024-12-25,2024-12-26,2024-12-27,2024-12-28,2024-12-29' ? '✅' : '❌');
console.log();

// Test 2: Weekly recurrence
console.log('Test 2: Weekly recurrence from 2024-12-25');
const weeklyDates = getRecurringDates('2024-12-25', 'weekly', 4);
console.log('Expected: 2024-12-25, 2025-01-01, 2025-01-08, 2025-01-15');
console.log('Got:     ', weeklyDates.join(', '));
console.log('Pass:', weeklyDates.join(',') === '2024-12-25,2025-01-01,2025-01-08,2025-01-15' ? '✅' : '❌');
console.log();

// Test 3: Monthly recurrence
console.log('Test 3: Monthly recurrence from 2024-12-25');
const monthlyDates = getRecurringDates('2024-12-25', 'monthly', 4);
console.log('Expected: 2024-12-25, 2025-01-25, 2025-02-25, 2025-03-25');
console.log('Got:     ', monthlyDates.join(', '));
console.log('Pass:', monthlyDates.join(',') === '2024-12-25,2025-01-25,2025-02-25,2025-03-25' ? '✅' : '❌');
console.log();

// Test 4: Yearly recurrence
console.log('Test 4: Yearly recurrence from 2024-12-25');
const yearlyDates = getRecurringDates('2024-12-25', 'yearly', 3);
console.log('Expected: 2024-12-25, 2025-12-25, 2026-12-25');
console.log('Got:     ', yearlyDates.join(', '));
console.log('Pass:', yearlyDates.join(',') === '2024-12-25,2025-12-25,2026-12-25' ? '✅' : '❌');
console.log();

// Test 5: Month boundary (daily)
console.log('Test 5: Daily across month boundary from 2024-12-30');
const boundaryDates = getRecurringDates('2024-12-30', 'daily', 5);
console.log('Expected: 2024-12-30, 2024-12-31, 2025-01-01, 2025-01-02, 2025-01-03');
console.log('Got:     ', boundaryDates.join(', '));
console.log('Pass:', boundaryDates.join(',') === '2024-12-30,2024-12-31,2025-01-01,2025-01-02,2025-01-03' ? '✅' : '❌');
console.log();

// Test 6: toDateStr
console.log('Test 6: toDateStr formatting');
const testDate = new Date(2024, 0, 5); // Jan 5, 2024
const formatted = toDateStr(testDate);
console.log('Expected: 2024-01-05');
console.log('Got:     ', formatted);
console.log('Pass:', formatted === '2024-01-05' ? '✅' : '❌');
console.log();

// Test 7: parseLocalDate
console.log('Test 7: parseLocalDate parsing');
const parsed = parseLocalDate('2024-12-25');
console.log('Expected: Dec 25, 2024 (local)');
console.log('Got:     ', parsed.toDateString());
console.log('Pass:', parsed.getFullYear() === 2024 && parsed.getMonth() === 11 && parsed.getDate() === 25 ? '✅' : '❌');
console.log();

console.log('=== Tests Complete ===');
