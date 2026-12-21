'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { WrapOptions } from '@/types/chat';
import { applyAnonymization } from './anonymize';
import { sampleStats } from './sample';
import type { AnonymizeMode, ChatStatsView, DateRange, WorkerIn, WorkerOut } from './types';

export type WrappedStatus = 'idle' | 'parsing' | 'ready' | 'error';

const createWorker = () => new Worker(new URL('../workers/parse.worker.ts', import.meta.url), { type: 'module' });

export function useWrapped() {
  const [status, setStatus] = useState<WrappedStatus>('idle');
  const [pct, setPct] = useState(0);
  const [count, setCount] = useState(0);
  const [stats, setStats] = useState<ChatStatsView | null>(null);
  const [error, setError] = useState('');
  const workerRef = useRef<Worker | null>(null);
  const fromSample = useRef(false);

  const startWorker = useCallback(() => {
    workerRef.current?.terminate();
    const worker = createWorker();
    worker.onmessage = (event: MessageEvent<WorkerOut>) => {
      const out = event.data;
      if (out.type === 'progress') {
        setPct(out.pct);
        setCount(out.count);
      } else if (out.type === 'done') {
        setStats(out.stats);
        setCount(out.messages);
        setStatus('ready');
      } else {
        setError(out.message);
        setStatus('error');
      }
    };
    worker.onerror = () => {
      setError('Something went wrong while reading this file. Please try again.');
      setStatus('error');
    };
    workerRef.current = worker;
    return worker;
  }, []);

  useEffect(() => {
    startWorker();
    return () => workerRef.current?.terminate();
  }, [startWorker]);

  const loadFile = useCallback((file: File, options: WrapOptions) => {
    fromSample.current = false;
    setPct(0);
    setCount(0);
    setError('');
    setStatus('parsing');
    workerRef.current?.postMessage({
      type: 'parse',
      file,
      range: options.dateRange,
      anonymizeMode: options.anonymizeMode,
    } satisfies WorkerIn);
  }, []);

  const loadSample = useCallback((options: WrapOptions) => {
    fromSample.current = true;
    setError('');
    setStats(applyAnonymization(sampleStats, options.anonymizeMode));
    setStatus('ready');
  }, []);

  const setRange = useCallback((range: DateRange) => {
    if (!fromSample.current) workerRef.current?.postMessage({ type: 'range', range } satisfies WorkerIn);
  }, []);

  const setAnonymize = useCallback((mode: AnonymizeMode) => {
    if (fromSample.current) setStats(applyAnonymization(sampleStats, mode));
    else workerRef.current?.postMessage({ type: 'anonymize', mode } satisfies WorkerIn);
  }, []);

  const cancel = useCallback(() => {
    startWorker();
    setPct(0);
    setCount(0);
    setStatus('idle');
  }, [startWorker]);

  const reset = useCallback(() => {
    setStats(null);
    setError('');
    setStatus('idle');
  }, []);

  return { status, pct, count, stats, error, loadFile, loadSample, setRange, setAnonymize, cancel, reset };
}
