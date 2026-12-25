import vm from 'node:vm';

let rawInput = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  rawInput += chunk;
  if (rawInput.length > 100_000) {
    process.exit(1);
  }
});

process.stdin.on('end', () => {
  try {
    const payload = JSON.parse(rawInput);
    const { code, testCases } = payload;

    const context = vm.createContext(
      Object.freeze({
        Math,
        Number,
        String,
        Boolean,
        Array,
        Object,
        Map,
        Set,
        JSON,
        Date,
        RegExp,
        Error,
        TypeError,
        RangeError,
        Infinity,
        NaN,
        undefined,
        parseInt,
        parseFloat,
        isNaN,
        isFinite
      }),
      {
        codeGeneration: {
          strings: false,
          wasm: false
        }
      }
    );

    const bootstrap = `
      "use strict";
      function ListNode(val, next) {
        this.val = (val === undefined ? 0 : val);
        this.next = (next === undefined ? null : next);
      }
      function TreeNode(val, left, right) {
        this.val = (val === undefined ? 0 : val);
        this.left = (left === undefined ? null : left);
        this.right = (right === undefined ? null : right);
      }
      ${code}
      (function() {
        if (typeof twoSum === 'function') return twoSum;
        if (typeof maxProfit === 'function') return maxProfit;
        if (typeof maxSubArray === 'function') return maxSubArray;
        if (typeof isAnagram === 'function') return isAnagram;
        if (typeof lengthOfLongestSubstring === 'function') return lengthOfLongestSubstring;
        if (typeof reverseList === 'function') return reverseList;
        if (typeof isValid === 'function') return isValid;
        if (typeof invertTree === 'function') return invertTree;
        if (typeof climbStairs === 'function') return climbStairs;
        if (typeof search === 'function') return search;
        if (typeof secondHighestSalary === 'function') return secondHighestSalary;
        if (typeof secondHighest === 'function') return secondHighest;
        if (typeof coinChange === 'function') return coinChange;
        return null;
      })();
    `;

    const fn = vm.runInContext(bootstrap, context, { timeout: 500 });
    if (typeof fn !== 'function') {
      process.stdout.write(JSON.stringify({
        status: 'Compilation Error',
        error: 'Entry function not found. Ensure function name matches problem signature.',
        testCasesPassed: 0,
        totalTestCases: Array.isArray(testCases) ? testCases.length : 0,
        runtimeMs: 0
      }));
      return;
    }

    const startTime = performance.now();
    const details = [];
    let passedCount = 0;

    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      let actual = '';
      let isPass = false;

      try {
        const clonedArgs = JSON.parse(JSON.stringify(tc.args || []));
        const rawResult = fn(...clonedArgs);
        actual = rawResult === undefined ? 'undefined' : JSON.stringify(rawResult);
        const expectedNorm = String(tc.expectedOutput || '').replace(/\s+/g, '');
        const actualNorm = String(actual || '').replace(/\s+/g, '');
        isPass = expectedNorm === actualNorm;
      } catch (err) {
        actual = `Runtime Error: ${err?.message || 'Execution failed'}`;
        isPass = false;
      }

      if (isPass) passedCount++;
      details.push({
        caseNumber: i + 1,
        input: tc.input,
        expected: tc.expectedOutput,
        actual,
        passed: isPass
      });
    }

    const elapsed = Math.max(1, Math.round(performance.now() - startTime));
    const allPassed = details.length > 0 && passedCount === details.length;

    let failureError = '';
    if (!allPassed && details.length > 0) {
      const firstFail = details.find((d) => !d.passed);
      failureError = `Test Case ${firstFail.caseNumber} Failed: Expected '${firstFail.expected}' but code returned '${firstFail.actual}'.`;
    }

    process.stdout.write(JSON.stringify({
      status: allPassed ? 'Accepted' : 'Wrong Answer',
      error: failureError || undefined,
      testCasesPassed: passedCount,
      totalTestCases: details.length,
      runtimeMs: elapsed,
      memoryKb: 41800,
      details
    }));
  } catch (err) {
    process.stdout.write(JSON.stringify({
      status: 'Compilation Error',
      error: `SyntaxError: ${err?.message || 'Compilation failed'}`,
      testCasesPassed: 0,
      totalTestCases: 0,
      runtimeMs: 0
    }));
  }
});
