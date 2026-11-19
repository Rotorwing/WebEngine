const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!#$%&()*+,./:;<=>?@[]^_`{|}~"';
const DECODE_MAP = new Map([...ALPHABET].map((char, index) => [char, index]));

function decodeBase91(text) {
  let v = -1;
  let b = 0;
  let n = 0;
  const out = [];

  for (const ch of text) {
    const d = DECODE_MAP.get(ch);
    if (d === undefined) {
      throw new Error(`Invalid Base91 character: ${ch}`);
    }
    if (v < 0) {
      v = d;
      continue;
    }
    v += d * 91;
    b |= v << n;
    n += (v & 8191) > 88 ? 13 : 14;

    do {
      out.push(b & 255);
      b >>= 8;
      n -= 8;
    } while (n > 7);

    v = -1;
  }

  if (v !== -1) {
    out.push((b | (v << n)) & 255);
  }

  return new Uint8Array(out);
}

async function decompressGzip(compressedUint8Array){
    // Pipe the Uint8Array through a gzip DecompressionStream
    const stream = new Blob([compressedUint8Array])
        .stream()
        .pipeThrough(new DecompressionStream('gzip'));

    // Convert the resulting stream back into a Uint8Array
    const buffer = await new Response(stream).arrayBuffer();
    return new Uint8Array(buffer);
}

async function decompressZlib(compressedUint8Array){
    // Pipe the Uint8Array through a gzip DecompressionStream
    const stream = new Blob([compressedUint8Array])
        .stream()
        .pipeThrough(new DecompressionStream('deflate'));

    // Convert the resulting stream back into a Uint8Array
    const buffer = await new Response(stream).arrayBuffer();
    return new Uint8Array(buffer);
}

async function decodeGzipBase91(data){
    return await decompressGzip(decodeBase91(data))
}

async function decodeZlibBase91(data){
    return await decompressZlib(decodeBase91(data))
}