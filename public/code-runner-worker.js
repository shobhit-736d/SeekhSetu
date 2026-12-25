/* Isolated Web Worker sandbox for SeekhSetu Coding Arena JavaScript execution.
 * Runs off the main UI thread with zero access to window, document, localStorage, or cookies. */

function ListNode(val, next) {
  this.val = val === undefined ? 0 : val;
  this.next = next === undefined ? null : next;
}

function TreeNode(val, left, right) {
  this.val = val === undefined ? 0 : val;
  this.left = left === undefined ? null : left;
  this.right = right === undefined ? null : right;
}

function arrayToListNode(arr) {
  if (!Array.isArray(arr) || !arr.length) return null;
  var head = { val: arr[0], next: null };
  var curr = head;
  for (var i = 1; i < arr.length; i++) {
    curr.next = { val: arr[i], next: null };
    curr = curr.next;
  }
  return head;
}

function listNodeToArray(node) {
  var result = [];
  var curr = node;
  var count = 0;
  while (curr && count < 1000) {
    result.push(curr.val);
    curr = curr.next;
    count++;
  }
  return result;
}

function arrayToTree(arr) {
  if (!Array.isArray(arr) || !arr.length) return null;
  var root = { val: arr[0], left: null, right: null };
  var queue = [root];
  var i = 1;
  while (queue.length > 0 && i < arr.length) {
    var node = queue.shift();
    if (arr[i] !== null && arr[i] !== undefined) {
      node.left = { val: arr[i], left: null, right: null };
      queue.push(node.left);
    }
    i++;
    if (i < arr.length && arr[i] !== null && arr[i] !== undefined) {
      node.right = { val: arr[i], left: null, right: null };
      queue.push(node.right);
    }
    i++;
  }
  return root;
}

function treeToArray(root) {
  if (!root) return [];
  var result = [];
  var queue = [root];
  while (queue.length > 0 && result.length < 1000) {
    var node = queue.shift();
    if (node) {
      result.push(node.val);
      queue.push(node.left);
      queue.push(node.right);
    } else {
      result.push(null);
    }
  }
  while (result.length > 0 && result[result.length - 1] === null) {
    result.pop();
  }
  return result;
}

self.onmessage = function (event) {
  var payload = event.data || {};
  var code = String(payload.code || '');
  var testCases = Array.isArray(payload.testCases) ? payload.testCases : [];
  var isLinkedList = Boolean(payload.isLinkedList);
  var isTree = Boolean(payload.isTree);
  var startTime = performance.now();

  try {
    var sandboxFn = new Function(
      'ListNode',
      'TreeNode',
      '"use strict";\n' +
        code +
        '\n' +
        'if (typeof twoSum === "function") return twoSum;\n' +
        'if (typeof maxProfit === "function") return maxProfit;\n' +
        'if (typeof maxSubArray === "function") return maxSubArray;\n' +
        'if (typeof isAnagram === "function") return isAnagram;\n' +
        'if (typeof lengthOfLongestSubstring === "function") return lengthOfLongestSubstring;\n' +
        'if (typeof reverseList === "function") return reverseList;\n' +
        'if (typeof isValid === "function") return isValid;\n' +
        'if (typeof invertTree === "function") return invertTree;\n' +
        'if (typeof climbStairs === "function") return climbStairs;\n' +
        'if (typeof search === "function") return search;\n' +
        'if (typeof secondHighestSalary === "function") return secondHighestSalary;\n' +
        'if (typeof secondHighest === "function") return secondHighest;\n' +
        'if (typeof coinChange === "function") return coinChange;\n' +
        'return null;'
    )(ListNode, TreeNode);

    if (!sandboxFn) {
      self.postMessage({
        status: 'Compilation Error',
        error: 'Could not find solution entry-point function. Ensure your function name matches the problem signature.',
        testCasesPassed: 0,
        totalTestCases: testCases.length,
        runtimeMs: 0
      });
      return;
    }

    var details = [];
    var passedCount = 0;

    for (var i = 0; i < testCases.length; i++) {
      var tc = testCases[i];
      var actual = '';
      var isPass = false;

      try {
        var parsedArgs = JSON.parse(JSON.stringify(tc.parsedArgs || []));
        var argsToPass = parsedArgs;

        if (isLinkedList && Array.isArray(parsedArgs[0])) {
          argsToPass = [arrayToListNode(parsedArgs[0])].concat(parsedArgs.slice(1));
        } else if (isTree && Array.isArray(parsedArgs[0])) {
          argsToPass = [arrayToTree(parsedArgs[0])].concat(parsedArgs.slice(1));
        }

        var rawResult = sandboxFn.apply(null, argsToPass);

        if (isLinkedList && rawResult && typeof rawResult === 'object' && 'val' in rawResult) {
          rawResult = listNodeToArray(rawResult);
        } else if (isTree && rawResult && typeof rawResult === 'object' && ('val' in rawResult || rawResult === null)) {
          rawResult = treeToArray(rawResult);
        }

        actual = rawResult === undefined ? 'undefined' : JSON.stringify(rawResult);
        var expectedNormalized = String(tc.expectedOutput || '').replace(/\s+/g, '');
        var actualNormalized = String(actual || '').replace(/\s+/g, '');
        isPass = expectedNormalized === actualNormalized;
      } catch (runErr) {
        actual = 'Runtime Error: ' + (runErr && runErr.message ? runErr.message : 'Execution error');
        isPass = false;
      }

      if (isPass) passedCount++;
      details.push({
        caseNumber: i + 1,
        input: tc.input,
        expected: tc.expectedOutput,
        actual: actual,
        passed: isPass
      });
    }

    var totalTime = Math.round(performance.now() - startTime);
    var failureMessage = '';
    var failureStatus = 'Accepted';

    if (passedCount < testCases.length) {
      var firstFailed = details.find(function (d) { return !d.passed; });
      if (firstFailed) {
        if (firstFailed.actual.indexOf('Runtime Error:') === 0) {
          failureStatus = 'Runtime Error';
          failureMessage = 'Runtime Error on Case ' + firstFailed.caseNumber + ': ' + firstFailed.actual.replace('Runtime Error: ', '');
        } else if (firstFailed.actual === 'undefined') {
          failureStatus = 'Wrong Answer';
          failureMessage = "Wrong Answer on Case " + firstFailed.caseNumber + ": Your function returned 'undefined' instead of expected '" + firstFailed.expected + "'. Make sure your code computes and returns the solution.";
        } else {
          failureStatus = 'Wrong Answer';
          failureMessage = "Wrong Answer on Case " + firstFailed.caseNumber + ": Value mismatch for input (" + firstFailed.input + "). Expected output '" + firstFailed.expected + "', but your code returned '" + firstFailed.actual + "'.";
        }
      }
    }

    self.postMessage({
      status: passedCount === testCases.length ? 'Accepted' : failureStatus,
      error: failureMessage || undefined,
      testCasesPassed: passedCount,
      totalTestCases: testCases.length,
      runtimeMs: Math.max(1, totalTime),
      memoryKb: 41200,
      details: details
    });
  } catch (compileErr) {
    self.postMessage({
      status: 'Compilation Error',
      error: 'SyntaxError: ' + (compileErr && compileErr.message ? compileErr.message : 'Compilation failed'),
      testCasesPassed: 0,
      totalTestCases: testCases.length,
      runtimeMs: 0
    });
  }
};
