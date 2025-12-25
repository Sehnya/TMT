// Run All Tests and Generate Report
// Run: node tests/run-all-tests.js

const fs = require('fs');
const path = require('path');

async function runAllTests() {
  const report = {
    timestamp: new Date().toISOString(),
    summary: { total: 0, passed: 0, failed: 0 },
    sections: [],
    bugs: [],
    recommendations: []
  };

  console.log('╔════════════════════════════════════════╗');
  console.log('║     TMT Test Suite - Full Report       ║');
  console.log('╚════════════════════════════════════════╝\n');

  // Run utility tests
  console.log('━━━ Frontend Utility Tests ━━━\n');
  try {
    const utilsResults = require('./utils.test.js');
    report.sections.push({
      name: 'Frontend Utilities',
      passed: utilsResults.passed,
      failed: utilsResults.failed,
      tests: utilsResults.results
    });
    report.summary.passed += utilsResults.passed;
    report.summary.failed += utilsResults.failed;
    report.summary.total += utilsResults.passed + utilsResults.failed;
  } catch (e) {
    console.error('Error running utils tests:', e.message);
    report.bugs.push({
      location: 'tests/utils.test.js',
      error: e.message,
      severity: 'HIGH'
    });
  }

  // Run API tests
  console.log('\n━━━ Backend API Tests ━━━\n');
  try {
    // Check if API is running
    const http = require('http');
    await new Promise((resolve, reject) => {
      const req = http.get('http://localhost:5001/api/todos', (res) => {
        resolve();
      });
      req.on('error', () => {
        console.log('⚠️  API server not running. Skipping API tests.');
        console.log('   Start with: cd TodoApi && dotnet watch run --urls "http://localhost:5001"\n');
        report.bugs.push({
          location: 'Backend API',
          error: 'API server not running on port 5001',
          severity: 'CRITICAL',
          fix: 'Run: cd TodoApi && dotnet watch run --urls "http://localhost:5001"'
        });
        resolve();
      });
      req.setTimeout(2000, () => {
        req.destroy();
        resolve();
      });
    });

    // Only run if server is up
    const apiResults = require('./api.test.js');
    if (apiResults.results) {
      report.sections.push({
        name: 'Backend API',
        passed: apiResults.passed,
        failed: apiResults.failed,
        tests: apiResults.results
      });
      report.summary.passed += apiResults.passed;
      report.summary.failed += apiResults.failed;
      report.summary.total += apiResults.passed + apiResults.failed;
    }
  } catch (e) {
    console.error('Error running API tests:', e.message);
  }

  // Analyze results and generate recommendations
  console.log('\n━━━ Analysis ━━━\n');

  // Check for common issues
  const failedTests = report.sections.flatMap(s => s.tests.filter(t => t.status === 'FAIL'));
  
  failedTests.forEach(test => {
    if (test.error.includes('date') || test.error.includes('Date')) {
      report.bugs.push({
        location: test.name,
        error: test.error,
        severity: 'MEDIUM',
        category: 'Date Handling',
        fix: 'Check timezone handling - use parseLocalDate() instead of new Date()'
      });
    } else if (test.error.includes('401') || test.error.includes('auth')) {
      report.bugs.push({
        location: test.name,
        error: test.error,
        severity: 'HIGH',
        category: 'Authentication',
        fix: 'Verify JWT token is being sent in Authorization header'
      });
    } else {
      report.bugs.push({
        location: test.name,
        error: test.error,
        severity: 'MEDIUM',
        category: 'General'
      });
    }
  });

  // Add recommendations
  report.recommendations = [
    {
      area: 'Recurring Tasks',
      issue: 'Tasks may not display correctly if dates dont match view range',
      suggestion: 'Ensure getRecurringDates generates dates starting from today, not a past date'
    },
    {
      area: 'Date Handling',
      issue: 'Timezone issues can cause off-by-one day errors',
      suggestion: 'Always use parseLocalDate() for string-to-date conversion'
    },
    {
      area: 'API Error Handling',
      issue: 'DELETE returns 204 No Content which can cause JSON parse errors',
      suggestion: 'Check for 204 status before calling response.json()'
    },
    {
      area: 'State Management',
      issue: 'New todos may not appear if state update is incorrect',
      suggestion: 'Verify setTodos spreads existing todos: setTodos([...todos, ...newTodos])'
    }
  ];

  // Generate report file
  const reportContent = `# TMT Test Report
Generated: ${report.timestamp}

## Summary
- **Total Tests:** ${report.summary.total}
- **Passed:** ${report.summary.passed} ✅
- **Failed:** ${report.summary.failed} ❌
- **Pass Rate:** ${report.summary.total > 0 ? ((report.summary.passed / report.summary.total) * 100).toFixed(1) : 0}%

## Test Results by Section

${report.sections.map(s => `### ${s.name}
- Passed: ${s.passed}
- Failed: ${s.failed}

| Test | Status | Error |
|------|--------|-------|
${s.tests.map(t => `| ${t.name} | ${t.status === 'PASS' ? '✅' : '❌'} | ${t.error || '-'} |`).join('\n')}
`).join('\n')}

## Bugs Found

${report.bugs.length === 0 ? 'No bugs detected! 🎉' : report.bugs.map((b, i) => `### Bug ${i + 1}: ${b.category || 'General'}
- **Location:** ${b.location}
- **Severity:** ${b.severity}
- **Error:** ${b.error}
${b.fix ? `- **Suggested Fix:** ${b.fix}` : ''}
`).join('\n')}

## Recommendations

${report.recommendations.map((r, i) => `### ${i + 1}. ${r.area}
- **Issue:** ${r.issue}
- **Suggestion:** ${r.suggestion}
`).join('\n')}

## How to Fix Common Issues

### Recurring Tasks Not Showing
1. Check browser console for "Creating recurring tasks with dates:" log
2. Verify dates array contains future dates (today onwards)
3. Ensure form.recurrence is set (not empty string)
4. Verify form.dueDate is set

### Tasks Showing on Wrong Day
1. Use \`parseLocalDate()\` instead of \`new Date(string)\`
2. Use \`toDateStr()\` for consistent date formatting
3. Check that dueDate comparison uses \`.split('T')[0]\`

### Delete Not Working
1. Check API returns 204 status
2. Verify handle() function checks for 204 before parsing JSON
3. Ensure Authorization header is sent

### Authentication Issues
1. Check localStorage for accessToken
2. Verify token refresh on 401 response
3. Clear localStorage and re-login if tokens are stale
`;

  fs.writeFileSync(path.join(__dirname, 'TEST_REPORT.md'), reportContent);
  console.log('📄 Report saved to tests/TEST_REPORT.md\n');

  // Print summary
  console.log('╔════════════════════════════════════════╗');
  console.log(`║  Total: ${report.summary.total}  Passed: ${report.summary.passed}  Failed: ${report.summary.failed}  ║`);
  console.log('╚════════════════════════════════════════╝\n');

  if (report.bugs.length > 0) {
    console.log(`⚠️  ${report.bugs.length} potential bug(s) found. See TEST_REPORT.md for details.\n`);
  }
}

runAllTests().catch(console.error);
