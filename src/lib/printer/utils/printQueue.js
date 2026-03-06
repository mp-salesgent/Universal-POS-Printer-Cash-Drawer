/**
 * @fileoverview Print job queue with retry logic and exponential back-off.
 */

const MAX_RETRIES = 3;
const RETRY_DELAYS = [1000, 2000, 4000]; // ms

/**
 * @callback PrintExecutor
 * @param {import('../types.js').ReceiptData} receiptData
 * @returns {Promise<void>}
 */

/**
 * @callback QueueStateCallback
 * @param {{ pending: number, processing: boolean, lastError: string|null }} state
 */

export class PrintQueue {
  /**
   * @param {PrintExecutor} executor - Function that actually prints
   * @param {QueueStateCallback} [onStateChange] - Called when queue state changes
   */
  constructor(executor, onStateChange) {
    /** @type {Array<{ id: string, receiptData: import('../types.js').ReceiptData, retries: number, resolve: Function, reject: Function }>} */
    this._queue     = [];
    this._executor  = executor;
    this._running   = false;
    this._onState   = onStateChange || (() => {});
    this._lastError = null;
  }

  /**
   * Enqueue a print job.
   * @param {import('../types.js').ReceiptData} receiptData
   * @returns {Promise<void>}
   */
  enqueue(receiptData) {
    return new Promise((resolve, reject) => {
      this._queue.push({
        id:          `job-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        receiptData,
        retries:     0,
        resolve,
        reject,
      });
      this._notify();
      this._process();
    });
  }

  /**
   * Number of pending jobs in the queue.
   * @returns {number}
   */
  get pending() {
    return this._queue.length;
  }

  /** Cancel all pending jobs. */
  clear() {
    const cancelled = this._queue.splice(0);
    cancelled.forEach(j => j.reject(new Error('Queue cleared')));
    this._notify();
  }

  /** @private */
  _notify() {
    this._onState({
      pending:    this._queue.length,
      processing: this._running,
      lastError:  this._lastError,
    });
  }

  /** @private */
  async _process() {
    if (this._running || this._queue.length === 0) return;

    this._running   = true;
    this._lastError = null;
    this._notify();

    const job = this._queue[0];

    try {
      await this._executor(job.receiptData);
      this._queue.shift();
      job.resolve();
      this._running = false;
      this._notify();
      // Process next job
      this._process();
    } catch (err) {
      if (job.retries < MAX_RETRIES - 1) {
        job.retries++;
        this._lastError = err?.message || 'Print failed, retrying…';
        this._notify();
        const delay = RETRY_DELAYS[job.retries - 1] || 4000;
        await new Promise(r => setTimeout(r, delay));
        this._running = false;
        this._process();
      } else {
        this._queue.shift();
        this._lastError = err?.message || 'Print failed after max retries';
        this._running   = false;
        this._notify();
        job.reject(new Error(this._lastError));
        // Continue with next
        this._process();
      }
    }
  }
}

export default PrintQueue;
