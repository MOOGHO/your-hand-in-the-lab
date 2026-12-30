// Plays the role of a phone: real page, real WebRTC line, but the movement sensors are imitated.

export const SIXTY = `(() => {
  // A headless browser can draw 240 times per second. A classroom screen draws 60 times.
  const step = 1000 / 60;
  window.requestAnimationFrame = (f) => {
    const now = performance.now();
    return setTimeout(() => f(performance.now()), Math.ceil((now + 0.5) / step) * step - now);
  };
})()`;

// Where the phone must point so that the hand goes to (x, y) on the bench, in cm.
export const pointAt = (x, y, tilt = 0) => `dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: ${100 - (x / 44) * 26}, beta: ${10 + ((y - 23) / 21) * 20}, gamma: ${tilt} }))`;

export async function openPair(browser, server, { lab = 'titration-hcl', phone = '', w = 1600, h = 900, sixty = true, lang = 'en' } = {}) {
  const screen = await browser.page(`${server.url}/screen/?lang=${lang}&lab=${lab}`, { w, h, before: sixty && SIXTY });
  await screen.until('window.labScreen?.frames > 5');
  const link = (await screen.run(`document.querySelector('#simulator').href`)).replace('?touch&auto', phone);
  const hand = await browser.page(link, { w: 390, h: 780, mobile: true, before: `try { localStorage.lang = '${lang}' } catch {}` });
  await hand.until(`document.querySelector('#open')?.textContent`);
  await hand.run(`${pointAt(0, 23)}; window.keep = setInterval(() => ${pointAt(0, 23)}, 50); document.querySelector('#open').click()`);
  await hand.until('window.handLine?.seat');
  // The first press says where the middle of the screen is.
  await touch(hand, true);
  await touch(hand, false);
  await hand.run('clearInterval(window.keep)');
  return { screen, hand };
}

export async function touch(hand, on) {
  await hand.run(`(() => {
    const pad = document.querySelector('#pad');
    const box = pad.getBoundingClientRect();
    pad.dispatchEvent(new PointerEvent('${on ? 'pointerdown' : 'pointerup'}', { pointerId: 7, pointerType: 'touch', bubbles: true, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2 }));
  })()`);
}
