// One pose = 20 bytes, the same on WebRTC and on WebSocket.
// The buttons travel in every pose, so a lost packet can never leave an object stuck in a hand.

export const SIZE = 20;

export function encodePose({ seq, t, x, y, tilt, grab, grabCount }) {
  const view = new DataView(new ArrayBuffer(SIZE));
  view.setUint8(0, 1);
  view.setUint8(1, grab ? 1 : 0);
  view.setUint16(2, seq & 0xffff);
  view.setUint8(4, grabCount & 0xff);
  view.setUint8(5, 0);
  view.setInt16(6, Math.round(tilt * 50));
  view.setInt16(8, Math.round(x * 16000));
  view.setInt16(10, Math.round(y * 16000));
  view.setFloat64(12, t);
  return view.buffer;
}

export function decodePose(buffer, offset = 0) {
  const view = buffer instanceof ArrayBuffer ? new DataView(buffer, offset) : new DataView(buffer.buffer, buffer.byteOffset + offset);
  if (view.byteLength < SIZE || view.getUint8(0) !== 1) return null;
  return {
    grab: view.getUint8(1) === 1,
    seq: view.getUint16(2),
    grabCount: view.getUint8(4),
    tilt: view.getInt16(6) / 50,
    x: view.getInt16(8) / 16000,
    y: view.getInt16(10) / 16000,
    t: view.getFloat64(12),
  };
}

// True when "seq" is newer than "last", even after the counter wraps at 65536.
export const isNewer = (seq, last) => last === null || ((seq - last) << 16) >> 16 > 0;
