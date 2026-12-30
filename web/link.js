// The line between a phone and the screen. It starts through the server at once, then moves to a
// direct WebRTC channel when that channel has answered. If the direct channel goes quiet, the poses
// return to the server. Both paths carry the same packets, so the screen never has to know.

import { decodePose, encodePose, isNewer } from '/shared/packet.js';

const QUIET_MS = 300;
const CHANNEL = { ordered: false, maxRetransmits: 0, negotiated: true, id: 1 };
const ACK = 2;

const socketAddress = () => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;

class Line extends EventTarget {
  constructor(hello) {
    super();
    this.hello = hello;
    this.wait = 300;
    this.stopped = false;
  }

  open() {
    const socket = new WebSocket(socketAddress());
    socket.binaryType = 'arraybuffer';
    this.socket = socket;
    const late = setTimeout(() => socket.close(), 4000);
    socket.onopen = () => {
      clearTimeout(late);
      this.wait = 300;
      socket.send(JSON.stringify(this.hello()));
    };
    socket.onmessage = ({ data }) => (typeof data === 'string' ? this.onText(JSON.parse(data)) : this.onBinary?.(data));
    socket.onclose = ({ code }) => {
      clearTimeout(late);
      if (this.socket !== socket || this.stopped) return;
      this.emit('line', { open: false, code });
      if (code >= 4001 && code <= 4004) return void this.onRefused?.();
      setTimeout(() => this.open(), this.wait);
      this.wait = Math.min(4000, this.wait * 1.7);
    };
  }

  say(message) {
    if (this.socket?.readyState === 1) this.socket.send(JSON.stringify(message));
  }

  emit(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  close() {
    this.stopped = true;
    this.socket?.close();
  }
}

// --- Phone side ---------------------------------------------------------------

export class PhoneLine extends Line {
  // "memory" keeps the seat: the storage of the browser, so that a second scan gives back the same hand.
  constructor(room, secret, { direct = true, memory: storage = localStorage } = {}) {
    const memory = `seat-${room}`;
    super(() => ({ type: 'hand', room, secret, resume: storage.getItem(memory) ?? undefined }));
    Object.assign(this, { memory, storage, direct, seq: 0, lastAck: 0, lastProbe: 0, skip: false, trips: [], path: 'relay' });
    this.open();
  }

  onText(message) {
    if (message.type === 'seat') {
      this.storage.setItem(this.memory, message.resume);
      this.seat = message.seat;
      this.emit('seat', message);
      // After a cut of the server only, the direct channel is still good.
      if (message.screen && !(this.channel?.readyState === 'open' && performance.now() - this.lastAck < QUIET_MS)) this.#dial();
    }
    if (message.type === 'screen' && message.here) this.#dial();
    if (message.type === 'signal') this.#signal(message.data);
    if (message.type === 'tell') {
      if (message.data.ack !== undefined) this.#trip(message.data.ack);
      else this.emit('tell', message.data);
    }
  }

  onRefused() {
    this.peer?.close();
  }

  async #dial() {
    if (!this.direct || !window.RTCPeerConnection) return;
    this.peer?.close();
    clearTimeout(this.redial);
    const peer = new RTCPeerConnection({ iceServers: [] });
    this.peer = peer;
    this.early = [];
    const channel = peer.createDataChannel('pose', CHANNEL);
    channel.binaryType = 'arraybuffer';
    channel.onmessage = ({ data }) => {
      const view = new DataView(data);
      if (view.getUint8(0) !== ACK) return;
      this.lastAck = performance.now();
      this.#trip(view.getFloat64(4));
    };
    this.channel = channel;
    peer.onicecandidate = ({ candidate }) => candidate && this.say({ type: 'signal', data: { candidate } });
    peer.onconnectionstatechange = () => {
      if (peer === this.peer && peer.connectionState === 'failed') this.redial = setTimeout(() => this.#dial(), 5000);
    };
    await peer.setLocalDescription(await peer.createOffer());
    this.say({ type: 'signal', data: { description: peer.localDescription } });
  }

  async #signal({ description, candidate }) {
    const { peer } = this;
    if (!peer) return;
    try {
      if (description) {
        await peer.setRemoteDescription(description);
        for (const c of this.early.splice(0)) await peer.addIceCandidate(c);
      } else if (peer.remoteDescription) await peer.addIceCandidate(candidate);
      else this.early.push(candidate);
    } catch (e) {
      console.warn('signal ignored:', e.message);
    }
  }

  // Round trip measured with the clock of the phone only: sent, drawn on the screen, acknowledged.
  #trip(sentAt) {
    this.trips.push(performance.now() - sentAt);
    if (this.trips.length > 600) this.trips.shift();
  }

  // Called 60 times per second with the newest pose.
  pose(state) {
    const now = performance.now();
    const packet = encodePose({ ...state, seq: ++this.seq, t: now });
    const ready = this.channel?.readyState === 'open' && this.channel.bufferedAmount === 0;
    const alive = ready && now - this.lastAck < QUIET_MS;
    if (alive || (ready && now - this.lastProbe > 100)) {
      this.lastProbe = now;
      this.channel.send(packet);
    }
    const path = alive ? 'direct' : 'relay';
    if (path !== this.path) {
      this.path = path;
      this.emit('path', path);
    }
    if (alive) return;
    // Half the rate on the server path, and never behind an unsent packet.
    this.skip = !this.skip;
    if (!this.skip && this.socket?.readyState === 1 && this.socket.bufferedAmount === 0) this.socket.send(packet);
  }

  act(data) {
    this.say({ type: 'act', data });
  }

  delay() {
    const sorted = [...this.trips].sort((a, b) => a - b);
    const at = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
    return sorted.length ? { n: sorted.length, p50: at(0.5), p95: at(0.95), max: sorted.at(-1) } : null;
  }
}

// --- Screen side --------------------------------------------------------------

export class ScreenLine extends Line {
  constructor(room, owner) {
    super(() => ({ type: 'screen', room, owner }));
    this.hands = new Map();
    this.open();
  }

  #hand(seat, id) {
    let hand = this.hands.get(seat);
    if (!hand) this.hands.set(seat, (hand = { seat, id, pose: null, seq: null, at: 0, acks: [], n: 0, path: null }));
    return hand;
  }

  onText(message) {
    const { type, seat } = message;
    if (type === 'ready') for (const s of message.seats) this.#join(s.seat, s.id);
    if (type === 'joined') this.#join(seat, message.id);
    if (type === 'left') this.#left(seat, message.removed);
    if (type === 'signal') this.#signal(seat, message.data);
    if (type === 'draft') this.emit('draft', message.draft);
    if (type === 'act') this.emit('act', { seat, data: message.data });
  }

  // The server lost the phone. While its poses still arrive by the direct channel, the hand stays.
  #left(seat, now) {
    const hand = this.hands.get(seat);
    if (!hand) return;
    clearTimeout(hand.leaving);
    if (!now && hand.path === 'direct' && performance.now() - hand.at < 1000) {
      hand.leaving = setTimeout(() => this.#left(seat), 500);
      return;
    }
    hand.peer?.close();
    this.hands.delete(seat);
    this.emit('left', { seat });
  }

  #join(seat, id) {
    const old = this.hands.get(seat);
    clearTimeout(old?.leaving);
    if (old && old.id !== id) {
      old.peer?.close();
      this.hands.delete(seat);
    }
    this.#hand(seat, id);
    this.emit('joined', { seat });
  }

  onBinary(data) {
    const seat = new Uint8Array(data)[0];
    this.#pose(seat, data.slice(1), 'relay');
  }

  #pose(seat, data, path) {
    const hand = this.hands.get(seat);
    const pose = decodePose(data);
    if (!hand || !pose) return;
    // Every packet is acknowledged, even a late one: the silence of a path must mean that it is dead.
    hand.acks.push({ t: pose.t, seq: pose.seq, path });
    if (!isNewer(pose.seq, hand.seq) && performance.now() - hand.at < 1000) return;
    Object.assign(hand, { pose, seq: pose.seq, at: performance.now(), path });
  }

  // Called after each drawing, so the measured time includes the drawing.
  acknowledge() {
    for (const hand of this.hands.values()) {
      for (const { t, seq, path } of hand.acks.splice(0)) {
        if (path === 'direct') {
          const view = new DataView(new ArrayBuffer(12));
          view.setUint8(0, ACK);
          view.setUint16(2, seq);
          view.setFloat64(4, t);
          if (hand.channel?.readyState === 'open') hand.channel.send(view.buffer);
        } else if (++hand.n % 6 === 0) this.tell(hand.seat, { ack: t });
      }
    }
  }

  async #signal(seat, { description, candidate }) {
    const hand = this.hands.get(seat);
    if (!hand) return;
    try {
      if (description) {
        hand.peer?.close();
        const peer = new RTCPeerConnection({ iceServers: [] });
        Object.assign(hand, { peer, early: [] });
        hand.channel = peer.createDataChannel('pose', CHANNEL);
        hand.channel.binaryType = 'arraybuffer';
        hand.channel.onmessage = ({ data }) => this.#pose(seat, data, 'direct');
        peer.onicecandidate = (e) => e.candidate && this.say({ type: 'signal', seat, data: { candidate: e.candidate } });
        await peer.setRemoteDescription(description);
        for (const c of (hand.waiting ?? []).splice(0)) await peer.addIceCandidate(c);
        await peer.setLocalDescription(await peer.createAnswer());
        this.say({ type: 'signal', seat, data: { description: peer.localDescription } });
      } else if (hand.peer?.remoteDescription) await hand.peer.addIceCandidate(candidate);
      else (hand.waiting ??= []).push(candidate);
    } catch (e) {
      console.warn('signal ignored:', e.message);
    }
  }

  tell(seat, data) {
    if (this.hands.has(seat)) this.say({ type: 'tell', seat, data });
  }
}
