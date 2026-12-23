// MIDI キーボード: 鍵を、番号つきのキー (Midi60 = 真ん中のド) として、パソコンのキーと同じように扱う (割り当ては keymap.js)。
import {midiKey} from './input.js';
export {midiSupported, midiNames, startMidi, stopMidi};

const midiSupported = () => !!navigator.requestMIDIAccess;
let access = null;
const inputs = () => (access ? [...access.inputs.values()].filter(i => i.state == 'connected') : []);
const midiNames = () => inputs().map(i => i.name);

// 使い始める (ブラウザが許可をたずねる)。使えなければ false。changed: つないだ・外したときに呼ぶ
async function startMidi(changed) {
  try {
    access = await navigator.requestMIDIAccess();
  } catch (e) {
    return false;
  }
  const listen = () => {
    for (const i of inputs()) i.onmidimessage = onMessage;
  };
  access.onstatechange = () => {
    listen();
    changed();
  };
  listen();
  return true;
}
function stopMidi() {
  if (!access) return;
  access.onstatechange = null;
  for (const i of access.inputs.values()) i.onmidimessage = null;
  access = null;
}
// 0x9n: 押した (強さ 0 は離した)、0x8n: 離した。ほか (ペダルなど) は使わない
function onMessage(e) {
  const [status, note, velocity] = e.data,
    kind = status & 0xf0;
  if (kind == 0x90 || kind == 0x80) midiKey('Midi' + note, kind == 0x90 && velocity > 0, e.timeStamp);
}
