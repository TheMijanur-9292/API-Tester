import { useRef, useState } from 'react';
import { runResponseTests } from './responseTests';

const WAITING = { state: 'waiting', tests: [] };

// A request without tests passes on any status below 400.
const runOne = async (request, send, resolveEnvVars, signal) => {
  try {
    const response = await send(request, signal);
    const tests = runResponseTests(request.tests, response, resolveEnvVars);
    const passed = tests.length > 0 ? tests.every((t) => t.passed) : response.status < 400;
    return { state: passed ? 'passed' : 'failed', status: response.status, time: response.time, tests };
  } catch (err) {
    if (signal.aborted) return { ...WAITING, state: 'skipped' };
    return { state: 'failed', error: err.message, tests: [] };
  }
};

// Sends saved requests one after another and collects a pass/fail report.
// `send(request, signal)` resolves to a response.
export function useCollectionRunner({ send, resolveEnvVars }) {
  const [report, setReport] = useState(null); // { running, results: [{ request, state, status, time, error, tests }] }
  const controllerRef = useRef(null);

  const run = async (requests) => {
    if (controllerRef.current || requests.length === 0) return;
    const controller = new AbortController();
    controllerRef.current = controller;

    const setResult = (index, result) => setReport((prev) => ({
      ...prev,
      results: prev.results.map((item, i) => (i === index ? { request: item.request, ...result } : item))
    }));

    setReport({ running: true, results: requests.map((request) => ({ request, ...WAITING })) });
    for (const [index, request] of requests.entries()) {
      if (controller.signal.aborted) {
        setResult(index, { ...WAITING, state: 'skipped' });
        continue;
      }
      setResult(index, { ...WAITING, state: 'running' });
      setResult(index, await runOne(request, send, resolveEnvVars, controller.signal));
    }
    controllerRef.current = null;
    setReport((prev) => ({ ...prev, running: false }));
  };

  return {
    report,
    run,
    stop: () => controllerRef.current?.abort(),
    close: () => setReport(null)
  };
}
