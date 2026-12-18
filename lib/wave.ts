import "server-only";

function readWave(data: Buffer) {
  if (data.length < 12 || data.toString("ascii", 0, 4) !== "RIFF" || data.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("Invalid speech audio.");
  }
  let format: Buffer | undefined;
  let audio: Buffer | undefined;
  for (let offset = 12; offset + 8 <= data.length;) {
    const id = data.toString("ascii", offset, offset + 4);
    const size = data.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (start + size > data.length) throw new Error("Incomplete speech audio.");
    if (id === "fmt ") format = data.subarray(start, start + size);
    if (id === "data") audio = data.subarray(start, start + size);
    offset = start + size + (size % 2);
  }
  if (!format || !audio) throw new Error("Invalid speech audio.");
  return { format, audio };
}

export function joinWaveSegments(segments: string[]) {
  if (segments.length === 1) return segments[0];
  const waves = segments.map((segment) => readWave(Buffer.from(segment, "base64")));
  const format = waves[0].format;
  if (waves.some((wave) => !wave.format.equals(format))) throw new Error("Speech audio formats differ.");
  const audio = Buffer.concat(waves.map((wave) => wave.audio));
  const formatPadding = format.length % 2;
  const audioPadding = audio.length % 2;
  const output = Buffer.alloc(12 + 8 + format.length + formatPadding + 8 + audio.length + audioPadding);
  output.write("RIFF", 0);
  output.writeUInt32LE(output.length - 8, 4);
  output.write("WAVEfmt ", 8);
  output.writeUInt32LE(format.length, 16);
  format.copy(output, 20);
  const dataOffset = 20 + format.length + formatPadding;
  output.write("data", dataOffset);
  output.writeUInt32LE(audio.length, dataOffset + 4);
  audio.copy(output, dataOffset + 8);
  return output.toString("base64");
}
