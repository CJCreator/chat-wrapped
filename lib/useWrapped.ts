'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { WrapOptions } from '@/types/chat';
import { applyAnonymization } from './anonymize';
import { ERROR_COPY } from './errors';
import { sampleStats, samplePersonal } from './sample';
import type { AnonymizeMode, ChatStatsView, DateOrder, DateRange, ParseReport, WorkerIn, WorkerOut } from './types';

export type WrappedStatus = 'idle' | 'parsing' | 'ready' | 'error';

const createWorker = () => new Worker(new URL('../workers/parse.worker.ts', import.meta.url), { type: 'module' });

export function useWrapped() {
  const [status, setStatus] = useState<WrappedStatus>('idle');
  const [pct, setPct] = useState(0);
  const [count, setCount] = useState(0);
  const [stats, setStats] = useState<ChatStatsView | null>(null);
  const [report, setReport] = useState<ParseReport | null>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [person, setPersonState] = useState<number | null>(null);
  const [version, setVersion] = useState(0);
  const workerRef = useRef<Worker | null>(null);
  const fromSample = useRef(false);
  const sampleMode = useRef<AnonymizeMode>('off');
  const samplePerson = useRef<number | null>(null);
  const requestId = useRef(0);

  const showStats = useCallback((next: ChatStatsView | null) => {
    setStats(next);
    setVersion((v) => v + 1);
  }, []);

  const fail = useCallback((message: string) => {
    setError(message);
    setPending(false);
    setStatus('error');
  }, []);

  const startWorker = useCallback(() => {
    workerRef.current?.terminate();
    const worker = createWorker();
    worker.onmessage = (event: MessageEvent<WorkerOut>) => {
      const out = event.data;
      if (out.requestId !== requestId.current) return;
      if (out.type === 'progress') {
        setPct(out.pct);
        setCount(out.count);
      } else if (out.type === 'done') {
        showStats(out.stats);
        setReport(out.report);
        setCount(out.messages);
        setPending(false);
        setStatus('ready');
      } else {
        fail(out.message);
      }
    };
    worker.onmessageerror = () => fail(ERROR_COPY.unknown);
    worker.onerror = () => fail(ERROR_COPY.unknown);
    workerRef.current = worker;
    return worker;
  }, [fail, showStats]);

  useEffect(() => {
    startWorker();
    return () => workerRef.current?.terminate();
  }, [startWorker]);

  const clearPerson = useCallback(() => {
    samplePerson.current = null;
    setPersonState(null);
  }, []);

  const showSample = useCallback((mode: AnonymizeMode, id: number | null) => {
    sampleMode.current = mode;
    showStats(applyAnonymization({ ...sampleStats, personal: id === null ? null : samplePersonal(id) }, mode));
  }, [showStats]);

  const loadFile = useCallback((file: File, options: WrapOptions) => {
    fromSample.current = false;
    clearPerson();
    setReport(null);
    setPct(0);
    setCount(0);
    setError('');
    setPending(false);
    setStatus('parsing');
    workerRef.current?.postMessage({
      type: 'parse',
      requestId: ++requestId.current,
      file,
      range: options.dateRange,
      anonymizeMode: options.anonymizeMode,
    } satisfies WorkerIn);
  }, [clearPerson]);

  const loadSample = useCallback((options: WrapOptions) => {
    fromSample.current = true;
    clearPerson();
    setReport(null);
    setError('');
    setPending(false);
    showSample(options.anonymizeMode, null);
    setStatus('ready');
  }, [clearPerson, showSample]);

  const setRange = useCallback((range: DateRange) => {
    if (fromSample.current) return;
    setPending(true);
    workerRef.current?.postMessage({ type: 'range', requestId: ++requestId.current, range } satisfies WorkerIn);
  }, []);

  const setAnonymize = useCallback((mode: AnonymizeMode) => {
    if (fromSample.current) {
      showSample(mode, samplePerson.current);
      return;
    }
    setPending(true);
    workerRef.current?.postMessage({ type: 'anonymize', requestId: ++requestId.current, mode } satisfies WorkerIn);
  }, [showSample]);

  const setPerson = useCallback((id: number | null) => {
    setPersonState(id);
    if (fromSample.current) {
      samplePerson.current = id;
      showSample(sampleMode.current, id);
      return;
    }
    setPending(true);
    workerRef.current?.postMessage({ type: 'member', requestId: ++requestId.current, memberId: id } satisfies WorkerIn);
  }, [showSample]);

  const setDateOrder = useCallback((dateOrder: DateOrder) => {
    if (fromSample.current) return;
    setPending(true);
    workerRef.current?.postMessage({ type: 'reparse', requestId: ++requestId.current, dateOrder } satisfies WorkerIn);
  }, []);

  const reset = useCallback(() => {
    startWorker();
    requestId.current += 1;
    fromSample.current = false;
    clearPerson();
    setStats(null);
    setReport(null);
    setError('');
    setPending(false);
    setPct(0);
    setCount(0);
    setStatus('idle');
  }, [clearPerson, startWorker]);

  return { status, pct, count, stats, report, person, error, pending, version, loadFile, loadSample, setRange, setAnonymize, setPerson, setDateOrder, cancel: reset, reset };
}
