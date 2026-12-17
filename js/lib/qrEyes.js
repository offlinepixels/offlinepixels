// Why: the three corner squares of a QR code (the "eyes" phones look for first) sit at fixed places; drawing them whole, apart from the dots, keeps styled codes easy to scan.
export function qrEyes(size) {
  return [[0, 0], [0, size - 7], [size - 7, 0]];
}
