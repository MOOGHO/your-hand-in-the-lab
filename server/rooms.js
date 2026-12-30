// A room is one screen and up to four phones. The server introduces them (WebRTC signalling)
// and carries the poses itself until the direct link works, or when it breaks.

import { randomBytes, randomInt } from 'node:crypto';
import { SIZE } from '../shared/packet.js';

export const SEATS = 4;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const RESUME_MS = 120000;
const IDLE_MS = 3 * 3600000;
const POSES_PER_SECOND = 90;
const ACTIONS_PER_SECOND = 25;
const MAX_WAITING = 1024 * 1024;

const token = () => randomBytes(16).toString('base64url');

export class Rooms {
  #rooms = new Map();
  #answered = new Map();

  constructor({ lanAddress = null, memory = null } = {}) {
    this.lanAddress = lanAddress;
    this.memory = memory;
    this.stats = { poses: 0, dropped: 0, refused: 0 };
  }

  get size() {
    return this.#rooms.size;
  }

  // What must survive a restart: the secrets and who has which hand. Never the connections.
  #save(room) {
    this.memory?.save({
      code: room.code, owner: room.owner, secret: room.secret, closed: room.closed, used: room.used,
      seats: [...room.seats.values()].map(({ number, id, resume }) => ({ number, id, resume })),
    });
  }

  restore(saved, now = Date.now()) {
    for (const { seats, ...room } of saved) {
      if (now - room.used > IDLE_MS) this.memory?.forget(room.code);
      else this.#rooms.set(room.code, { ...room, screen: null, seats: new Map(seats.map((s) => [s.number, { ...s, socket: null, left: now }])) });
    }
  }

  create() {
    let code;
    do code = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
    while (this.#rooms.has(code));
    const room = { code, owner: token(), secret: token(), screen: null, seats: new Map(), closed: false, used: Date.now() };
    this.#rooms.set(code, room);
    this.#save(room);
    return { room: code, owner: room.owner, secret: room.secret };
  }

  owned(code, owner) {
    const room = this.#rooms.get(code);
    if (!room || !owner || room.owner !== owner) return null;
    room.used = Date.now();
    return room;
  }

  joined(code, secret) {
    const room = this.#rooms.get(code);
    return room && secret && room.secret === secret ? room : null;
  }

  show(room, draft) {
    send(room.screen, { type: 'draft', draft });
  }

  // Called once per WebSocket. "here" is the address of this PC on the network of the caller.
  connect(socket, address, here = null) {
    let role = null;
    this.#answered.set(socket, true);
    socket.on('pong', () => this.#answered.set(socket, true));
    const late = setTimeout(() => role || socket.close(4000, 'hello expected'), 5000);
    const budget = { second: 0, poses: 0, actions: 0 };
    socket.on('message', (data, binary) => {
      const second = Math.floor(Date.now() / 1000);
      if (budget.second !== second) Object.assign(budget, { second, poses: 0, actions: 0 });
      if (binary) {
        if (!role?.seat || data.length !== SIZE || ++budget.poses > POSES_PER_SECOND) this.stats.refused++;
        else this.#pose(role, data);
        return;
      }
      if (++budget.actions > ACTIONS_PER_SECOND * (role?.seat ? 1 : 8)) return void this.stats.refused++;
      let message;
      try {
        message = JSON.parse(data);
      } catch {
        return;
      }
      if (!message || typeof message !== 'object') return;
      if (role) this.#message(role, message);
      else {
        role = this.#hello(socket, message, address, here);
        if (!role) socket.close(4001, 'refused');
      }
    });
    socket.on('close', () => {
      clearTimeout(late);
      this.#answered.delete(socket);
      if (role) this.#leave(role, socket);
    });
    socket.on('error', () => socket.terminate());
  }

  #hello(socket, message, address, here) {
    const room = this.#rooms.get(message?.room);
    if (!room) return null;
    room.used = Date.now();
    if (message.type === 'screen' && message.owner === room.owner) {
      room.screen?.close(4002, 'opened elsewhere');
      room.screen = socket;
      room.screenAddress = address;
      send(socket, { type: 'ready', seats: [...room.seats.values()].filter((s) => s.socket).map(({ number, id }) => ({ seat: number, id })) });
      for (const seat of room.seats.values()) send(seat.socket, { type: 'screen', here: true });
      return { room, screen: true };
    }
    if (message.type !== 'hand' || message.secret !== room.secret) return null;
    this.#forget(room);
    // The same phone comes back: it gets the same hand.
    let seat = [...room.seats.values()].find((s) => s.resume === message.resume);
    if (!seat) {
      if (room.closed) return null;
      const number = Array.from({ length: SEATS }, (_, i) => i + 1).find((n) => !room.seats.has(n));
      if (!number) {
        socket.close(4004, 'four hands already');
        return null;
      }
      seat = { number, id: token(), resume: token() };
      room.seats.set(number, seat);
      this.#save(room);
    }
    seat.socket?.close(4002, 'opened elsewhere');
    Object.assign(seat, { socket, address, here, left: null });
    send(socket, { type: 'seat', seat: seat.number, resume: seat.resume, screen: Boolean(room.screen) });
    send(room.screen, { type: 'joined', seat: seat.number, id: seat.id });
    return { room, seat };
  }

  #pose({ room, seat }, data) {
    const { screen } = room;
    if (!screen) return;
    // An old pose is worthless: when the line is slow, it is dropped instead of queued.
    if (screen.bufferedAmount > 2048) return void this.stats.dropped++;
    this.stats.poses++;
    const out = Buffer.allocUnsafe(SIZE + 1);
    out[0] = seat.number;
    data.copy(out, 1);
    screen.send(out);
  }

  #message(role, message) {
    const { room, seat } = role;
    room.used = Date.now();
    if (seat) {
      // The seat number comes from the connection, never from the message.
      if (message.type === 'signal') send(room.screen, { type: 'signal', seat: seat.number, data: this.#reveal(message.data, seat.address, null) });
      if (message.type === 'act') send(room.screen, { type: 'act', seat: seat.number, data: message.data });
      return;
    }
    const target = room.seats.get(message.seat);
    if (message.type === 'signal' && target) send(target.socket, { type: 'signal', data: this.#reveal(message.data, room.screenAddress, target.here) });
    if (message.type === 'tell' && target) send(target.socket, { type: 'tell', data: message.data });
    if (message.type === 'close') {
      room.closed = Boolean(message.closed);
      this.#save(room);
    }
    if (message.type === 'remove' && target) {
      room.seats.delete(target.number);
      this.#save(room);
      target.socket?.close(4003, 'removed by the teacher');
      send(room.screen, { type: 'left', seat: target.number, removed: true });
    }
  }

  // Browsers hide the local address behind a ".local" name that some networks cannot resolve.
  // On the classroom PC, the server knows the real address and writes it back. A page opened on "localhost"
  // is on this PC: the other side must use the address by which it found the PC.
  #reveal(data, address, here) {
    if (!this.lanAddress || typeof data?.candidate?.candidate !== 'string') return data;
    const ip = ([address, here].find((a) => a && !isLoopback(a)) ?? this.lanAddress).replace(/^::ffff:/, '');
    const candidate = data.candidate.candidate.replace(/ [0-9a-f-]+\.local /i, ` ${ip} `);
    return { ...data, candidate: { ...data.candidate, candidate } };
  }

  #leave({ room, seat, screen }, socket) {
    if (screen && room.screen === socket) {
      room.screen = null;
      for (const s of room.seats.values()) send(s.socket, { type: 'screen', here: false });
    }
    if (seat && seat.socket === socket) {
      seat.socket = null;
      seat.left = Date.now();
      send(room.screen, { type: 'left', seat: seat.number });
    }
  }

  #forget(room) {
    for (const seat of room.seats.values()) {
      if (!seat.socket && seat.left && Date.now() - seat.left > RESUME_MS) room.seats.delete(seat.number);
    }
  }

  // A phone that loses the Wi-Fi says nothing: without a ping, it keeps one of the four hands.
  beat() {
    for (const [socket, answered] of this.#answered) {
      if (!answered) socket.terminate();
      else {
        this.#answered.set(socket, false);
        socket.ping();
      }
    }
  }

  sweep(now = Date.now()) {
    for (const room of this.#rooms.values()) {
      this.#forget(room);
      // A class that stays open all day must not look abandoned after a restart.
      if (room.screen && now - room.used > IDLE_MS / 2) {
        room.used = now;
        this.#save(room);
      }
      if (room.screen || now - room.used <= IDLE_MS) continue;
      this.#rooms.delete(room.code);
      this.memory?.forget(room.code);
    }
  }
}

const isLoopback = (a) => /^(::1|127\.|::ffff:127\.)/.test(a);

function send(socket, message) {
  if (socket?.readyState !== 1) return;
  // A browser that no longer reads would fill the memory of the server: it is cut, and it comes back alone.
  if (socket.bufferedAmount > MAX_WAITING) socket.terminate();
  else socket.send(JSON.stringify(message));
}
