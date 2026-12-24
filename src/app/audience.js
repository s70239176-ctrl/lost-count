// Passes the round to the viewer's screen, which is another window on this computer. While that window is closed, nothing is passed.
const NAME = 'lost-count', FORGET = 5000;   // milliseconds without a word from the viewer's screen before we stop

/** In the game. Gives back tell(state): state() is only worked out if someone is watching. */
export function audience() {
  const channel = new BroadcastChannel(NAME);
  let heard = -Infinity;
  channel.onmessage = ({ data }) => { if (data === 'watching') heard = performance.now(); };
  return (state) => { if (performance.now() - heard < FORGET) channel.postMessage(state()); };
}

/** In the viewer's screen. see(state): called each time the game passes one. */
export function watch(see) {
  const channel = new BroadcastChannel(NAME);
  channel.onmessage = ({ data }) => { if (data && typeof data === 'object') see(data); };
  const here = () => channel.postMessage('watching');
  here();
  setInterval(here, 1000);
}
