// Reverse the lines of a file, byte for byte.
//
// Reads the single *.in file from the input directory
// (MAKEFUN_INPUT_DIR, or /input) and writes the lines in reverse
// order to the output directory (MAKEFUN_OUTPUT_DIR, or /output)
// under the same id with a .out suffix.
//
// Line rules (only LF, byte 0x0A, ends a line):
//   - a trailing LF ends the last line; no empty line follows it
//   - a last line without a trailing LF is still a line and gains
//     one LF in the output
//   - an empty input produces an empty output file (still written)
//   - CR, NUL, BOM and every other byte belong to their line and
//     are copied unchanged
//
// The work is done on raw bytes, never decoded to text, so no
// character can be split, dropped or re-encoded.

const fs = require("node:fs");
const path = require("node:path");

const inputDir = process.env.MAKEFUN_INPUT_DIR || "/input";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

const inputFiles = fs
  .readdirSync(inputDir)
  .filter((name) => name.endsWith(".in"));
if (inputFiles.length !== 1) {
  throw new Error(`expected exactly one .in file in ${inputDir}, found ${inputFiles.length}`);
}
const inputName = inputFiles[0];
const id = inputName.slice(0, -".in".length);
const data = fs.readFileSync(path.join(inputDir, inputName));

// Collect the [start, end) byte ranges of the lines, LF excluded,
// with indexOf so the scan stays linear on million-line files.
const lineStarts = [];
const lineEnds = [];
let start = 0;
let lf = data.indexOf(0x0a, start);
while (lf !== -1) {
  lineStarts.push(start);
  lineEnds.push(lf);
  start = lf + 1;
  lf = data.indexOf(0x0a, start);
}
// The piece after the final LF is a line only when the file does
// not end with a LF (and is non-empty when the file is empty).
if (start < data.length) {
  lineStarts.push(start);
  lineEnds.push(data.length);
}
const lineCount = lineStarts.length;

// Emit the lines in reverse order into one preallocated buffer, so
// the output is built with a single pass and no per-line allocation:
// each line keeps its bytes and gains exactly one LF.
const outSize = data.length + (data.length === 0 || data[data.length - 1] === 0x0a ? 0 : 1);
const out = Buffer.allocUnsafe(outSize);
let pos = 0;
for (let i = lineCount - 1; i >= 0; i--) {
  const len = lineEnds[i] - lineStarts[i];
  data.copy(out, pos, lineStarts[i], lineEnds[i]);
  pos += len;
  out[pos++] = 0x0a;
}

fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(path.join(outputDir, `${id}.out`), out);
