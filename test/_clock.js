// _clock.js — a clock the tests move by hand: the timers (setTimeout, setInterval and their clears), Date,
// performance.now and a queue of frames (requestAnimationFrame). A test that waited on the wall clock asks this one: the
// code it drives sets its timers as ever, and they run when the test moves the time past them, in the order they fall
// due (a tie in the order they were set), so a timer fires exactly when its time comes and never late on a busy machine.
//
//   const clock = fakeClock().install(['timers']);   // those globals are the clock's until clock.uninstall()
//   clock.tick(260);                                  // 260 ms go by: every timer due by then runs, in time order
//   await clock.run(30);                              // the same, and what each timer started settles before the next
//   clock.frame();                                    // one frame: the time moves on by frameMs, the frames asked for run
//
// The parts install() takes (all four when it is given none): 'timers' (setTimeout, clearTimeout, setInterval,
// clearInterval), 'Date' (Date.now and new Date() with no argument), 'performance' (performance.now) and 'frames'
// (requestAnimationFrame, cancelAnimationFrame). A delay under 1 ms, or not a number, is 1 ms, and a timer is a handle
// (ref, unref, its number), as in Node. Nothing here waits: tick() runs the due timers at once, and run() yields to the
// event loop (setImmediate) between them, not to time.

const realImmediate = setImmediate;
const PARTS = {
  timers: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'],
  Date: ['Date'],
  frames: ['requestAnimationFrame', 'cancelAnimationFrame'],
};

/** A clock at `now` ms (performance.now's reading), whose Date reads `epoch` + that. */
export function fakeClock({ now = 0, epoch = Date.UTC(2026, 11, 13), frameMs = 1000 / 60 } = {}) {
  let t = now, seq = 0, frames = new Map(), saved = null;
  const timers = new Map();                                  // id -> { at, every, fn, args }
  const delay = (ms) => { const d = Number(ms); return d >= 1 ? d : 1; };
  // (a timer is what Node gives: a handle with ref, unref and hasRef, read as its number; a clear takes either)
  const handle = (id) => ({ ref() { return this; }, unref() { return this; }, hasRef: () => true, [Symbol.toPrimitive]: () => id });
  const idOf = (h) => (h && typeof h === 'object' ? +h : h);
  const next = (until) => {
    let id = 0, best = null;
    for (const [k, x] of timers) if (x.at <= until && (!best || x.at < best.at)) { id = k; best = x; }   // (a Map keeps the order they were set)
    return best && { id, x: best };
  };
  const fire = ({ id, x }) => {
    t = Math.max(t, x.at);
    if (x.every) x.at += x.every; else timers.delete(id);
    x.fn(...x.args);
  };
  const settle = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => realImmediate(r)); };
  const RealDate = Date;
  // (Date as the page knows it: new Date() is now, Date() the string of now, Date.now() its number; a Date made either way is a Date)
  function ClockDate(...a) {
    if (!new.target) return new RealDate(epoch + t).toString();
    return Reflect.construct(RealDate, a.length ? a : [epoch + t], new.target);
  }
  ClockDate.prototype = RealDate.prototype;
  Object.assign(ClockDate, { now: () => epoch + t, parse: RealDate.parse, UTC: RealDate.UTC });
  const clock = {
    now: () => t,
    setTimeout(fn, ms, ...args) { timers.set(++seq, { at: t + delay(ms), every: 0, fn, args }); return handle(seq); },
    clearTimeout(h) { timers.delete(idOf(h)); },
    setInterval(fn, ms, ...args) { const d = delay(ms); timers.set(++seq, { at: t + d, every: d, fn, args }); return handle(seq); },
    clearInterval(h) { timers.delete(idOf(h)); },
    requestAnimationFrame(cb) { frames.set(++seq, cb); return seq; },
    cancelAnimationFrame(id) { frames.delete(id); },
    Date: ClockDate,
    /** How many timers are set, and how many frames asked for. */
    pending: () => ({ timers: timers.size, frames: frames.size }),
    /** `ms` go by: every timer due by then runs, in time order (one set meanwhile that falls due in time too). */
    tick(ms = 0) {
      const until = t + ms;
      for (let n; (n = next(until)); ) fire(n);
      t = until;
      return clock;
    },
    /** The same as tick(), for code that awaits: what each timer started (promises, their callbacks) settles before the next. */
    async run(ms = 0) {
      const until = t + ms;
      await settle();
      for (let n; (n = next(until)); ) { fire(n); await settle(); }
      t = until;
      await settle();
      return clock;
    },
    /** One frame: the time moves on by `ms`, then the frames asked for before it run with its time; those they ask for wait for the next. */
    frame(ms = frameMs) {
      clock.tick(ms);
      const list = frames;
      frames = new Map();
      for (const cb of list.values()) cb(t);
      return clock;
    },
    /** Make the globals of these parts the clock's: 'timers', 'Date', 'performance', 'frames' (all of them when none are named). */
    install(parts = ['timers', 'Date', 'performance', 'frames']) {
      if (saved) throw new Error('the clock is installed already');
      saved = { names: [], perf: null };
      for (const part of parts) {
        if (part === 'performance') {
          saved.perf = Object.getOwnPropertyDescriptor(performance, 'now') || 'none';
          Object.defineProperty(performance, 'now', { value: () => t, configurable: true, writable: true });
          continue;
        }
        if (!PARTS[part]) throw new Error(`no part ${part} of the clock`);
        for (const name of PARTS[part]) { saved.names.push([name, Object.getOwnPropertyDescriptor(globalThis, name)]); globalThis[name] = clock[name]; }
      }
      return clock;
    },
    /** Put back what install() took. */
    uninstall() {
      if (!saved) return clock;
      for (const [name, d] of saved.names) { if (d) Object.defineProperty(globalThis, name, d); else delete globalThis[name]; }
      if (saved.perf === 'none') delete performance.now;
      else if (saved.perf) Object.defineProperty(performance, 'now', saved.perf);
      saved = null;
      return clock;
    },
  };
  return clock;
}
