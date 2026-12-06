interface ReadyMessage {
  type: 'ready';
  count: number;
}

interface PositionsMessage {
  type: 'positions';
  requestId: number;
  positions: Float32Array;
  valid: Uint8Array;
}

export class Propagator {
  private worker: Worker;
  private requestId = 0;
  private pending = false;
  private queuedTime: number | null = null;
  private ready: Promise<number>;
  onPositions: ((positions: Float32Array, valid: Uint8Array) => void) | null = null;

  constructor(objects: { l1: string; l2: string }[]) {
    let resolveReady: (count: number) => void = () => {};
    this.ready = new Promise((resolve) => {
      resolveReady = resolve;
    });
    this.worker = new Worker(new URL('./propagate.worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (event: MessageEvent<ReadyMessage | PositionsMessage>) => {
      const message = event.data;
      if (message.type === 'ready') {
        resolveReady(message.count);
        return;
      }
      this.pending = false;
      if (message.requestId === this.requestId) {
        this.onPositions?.(message.positions, message.valid);
      }
      if (this.queuedTime !== null) {
        const time = this.queuedTime;
        this.queuedTime = null;
        this.request(time);
      }
    };
    this.worker.postMessage({
      type: 'init',
      objects: objects.map((object) => ({ l1: object.l1, l2: object.l2 })),
    });
  }

  whenReady(): Promise<number> {
    return this.ready;
  }

  request(timeMs: number): void {
    if (this.pending) {
      this.queuedTime = timeMs;
      return;
    }
    this.pending = true;
    this.requestId += 1;
    this.worker.postMessage({ type: 'propagate', requestId: this.requestId, timeMs });
  }

  destroy(): void {
    this.worker.terminate();
  }
}
