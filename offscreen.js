let context;
let gain;
let audio;

async function play(volume) {
  if (!context) {
    context = new AudioContext();
    audio = new Audio(chrome.runtime.getURL("assets/cash1.wav"));
    const source = context.createMediaElementSource(audio);
    gain = context.createGain();
    source.connect(gain).connect(context.destination);
  }

  await context.resume();
  // The slider goes up to 300% because the original extension amplified
  // the sound well past the recording's normal level.
  gain.gain.value = Math.min(3, Math.max(0, volume / 100));
  audio.currentTime = 0;
  await audio.play();
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === "play-sound") play(msg.volume ?? 100).catch(() => {});
});
