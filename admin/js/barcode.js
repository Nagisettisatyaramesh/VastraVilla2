/* Barcode drawing (SVG): EAN-13 for numeric 13-digit codes, Code 128 (set B) for anything else; QR via qrcode-generator. */
(function () {
  const L = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
  const G = ["0100111", "0110011", "0011011", "0100001", "0011101", "0111001", "0000101", "0010001", "0001001", "0010111"];
  const R = ["1110010", "1100110", "1101100", "1000010", "1011100", "1001110", "1010000", "1000100", "1001000", "1110100"];
  const PARITY = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];

  function ean13Bits(code) {
    const d = code.split("").map(Number);
    let bits = "101";
    for (let i = 1; i <= 6; i++) bits += (PARITY[d[0]][i - 1] === "L" ? L : G)[d[i]];
    bits += "01010";
    for (let i = 7; i <= 12; i++) bits += R[d[i]];
    return bits + "101";
  }
  const C128 = ["212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213", "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132", "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211", "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313", "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331", "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111", "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214", "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111", "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141", "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141", "114131", "311141", "411131", "211412", "211214", "211232", "2331112"];
  function code128Bits(text) {
    const vals = [104, ...[...text].map((c) => Math.max(0, Math.min(94, c.charCodeAt(0) - 32)))];
    const check = vals.reduce((s, v, i) => s + v * (i || 1), 0) % 103;
    let bits = "";
    for (const v of [...vals, check, 106]) {
      const w = C128[v];
      for (let i = 0; i < w.length; i++) bits += (i % 2 ? "0" : "1").repeat(Number(w[i]));
    }
    return bits;
  }

  /** SVG barcode with human-readable text under it. */
  VV.barcodeSvg = (code, { height = 50, text = true } = {}) => {
    code = String(code || "");
    const isEan = /^\d{13}$/.test(code);
    const bits = isEan ? ean13Bits(code) : code128Bits(code);
    const quiet = 9, w = bits.length + quiet * 2, th = text ? 11 : 0;
    let rects = "", x = 0;
    while (x < bits.length) {
      if (bits[x] === "1") { let n = 1; while (bits[x + n] === "1") n++; const guard = isEan && (x < 3 || (x >= 45 && x < 50) || x >= 92); rects += `<rect x="${x + quiet}" y="0" width="${n}" height="${height - th + (guard ? 5 : 0)}"/>`; x += n; } else x++;
    }
    const label = text ? `<text x="${w / 2}" y="${height + 4}" font-family="monospace" font-size="10" text-anchor="middle" letter-spacing="1.5">${VV.esc(code)}</text>` : "";
    return `<svg viewBox="0 0 ${w} ${height + 6}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Barcode ${VV.esc(code)}"><g fill="#000">${rects}</g>${label}</svg>`;
  };

  /** QR code as SVG (needs the qrcode-generator script). */
  VV.qrSvg = (text, cell = 3) => {
    if (!window.qrcode) return "";
    const q = window.qrcode(0, "M");
    q.addData(String(text));
    q.make();
    return q.createSvgTag({ cellSize: cell, margin: 0, scalable: true });
  };
})();
