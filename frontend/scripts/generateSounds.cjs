const fs = require("fs");
const path = require("path");

const sampleRate = 44100;
const outputDir = path.join(__dirname, "../public/sounds");

fs.mkdirSync(outputDir, { recursive: true });

function generateTone(filename, frequencies, duration, gap, volume) {
  const samples = [];

  frequencies.forEach((frequency) => {
    const count = Math.floor(sampleRate * duration);

    for (let i = 0; i < count; i++) {
      const t = i / sampleRate;

      const attack = Math.min(1, t / 0.018);
      const release = Math.min(1, (duration - t) / 0.035);
      const envelope = Math.max(0, Math.min(attack, release));

      const sound =
        Math.sin(2 * Math.PI * frequency * t) +
        0.22 * Math.sin(2 * Math.PI * frequency * 2 * t);

      samples.push(
        Math.round(32767 * volume * envelope * sound)
      );
    }

    for (let i = 0; i < sampleRate * gap; i++) {
      samples.push(0);
    }
  });

  const dataSize = samples.length * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataSize, 40);

  samples.forEach((sample, index) => {
    buffer.writeInt16LE(sample, 44 + index * 2);
  });

  fs.writeFileSync(
    path.join(outputDir, filename),
    buffer
  );

  console.log(`Created: ${filename}`);
}

generateTone("message.wav", [880, 1175], 0.14, 0.045, 0.18);
generateTone("call.wav", [523, 659, 784], 0.28, 0.08, 0.20);
generateTone("social.wav", [988, 784], 0.18, 0.05, 0.17);

console.log("HEYCHAM notification sounds generated!");