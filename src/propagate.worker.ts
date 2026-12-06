import * as satellite from 'satellite.js';
import type { SatRec } from 'satellite.js';

interface InitMessage {
  type: 'init';
  objects: { l1: string; l2: string }[];
}

interface PropagateMessage {
  type: 'propagate';
  requestId: number;
  timeMs: number;
}

type InMessage = InitMessage | PropagateMessage;

let satrecs: SatRec[] = [];

function isVector(value: unknown): value is { x: number; y: number; z: number } {
  return typeof value === 'object' && value !== null && 'x' in value;
}

self.onmessage = (event: MessageEvent<InMessage>) => {
  const message = event.data;
  if (message.type === 'init') {
    satrecs = message.objects.map((object) => satellite.twoline2satrec(object.l1, object.l2));
    self.postMessage({ type: 'ready', count: satrecs.length });
    return;
  }

  const date = new Date(message.timeMs);
  const count = satrecs.length;
  const positions = new Float32Array(count * 3);
  const valid = new Uint8Array(count);
  for (let i = 0; i < count; i += 1) {
    const satrec = satrecs[i];
    try {
      const pv = satellite.propagate(satrec, date);
      if (!isVector(pv.position)) continue;
      positions[i * 3] = pv.position.x;
      positions[i * 3 + 1] = pv.position.z;
      positions[i * 3 + 2] = -pv.position.y;
      valid[i] = 1;
    } catch {
      valid[i] = 0;
    }
  }
  self.postMessage(
    { type: 'positions', requestId: message.requestId, positions, valid },
    [positions.buffer, valid.buffer],
  );
};
