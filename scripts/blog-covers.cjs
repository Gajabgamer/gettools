// Original illustrations drawn in canvas. Run with node scripts/blog-covers.cjs.
const { chromium } = require('@playwright/test'),
  fs = require('node:fs');
(async () => {
  const browser = await chromium.launch(
    process.env.TEST_CHROME ? { channel: 'chrome' } : {}
  );
  const p = await browser.newPage();
  fs.mkdirSync('public/images/journal', { recursive: true });
  try {
    for (const [i, name] of [
      'tables',
      'photos',
      'browser',
      'transfer',
      'code',
      'agents',
      'drive'
    ].entries()) {
      const data = await p.evaluate((i) => {
        const cvs = document.createElement('canvas');
        cvs.width = 1200;
        cvs.height = 690;
        const c = cvs.getContext('2d');
        const [bg, ink, a, b, d] = [
          ['#ccdbff', '#192762', '#4c59dc', '#fe784d', '#fffcee'],
          ['#f8d8b9', '#482244', '#e55335', '#ffb416', '#fffcf1'],
          ['#bbefdf', '#113b39', '#17866e', '#ffab29', '#fffdf1'],
          ['#c5c4fa', '#201d4c', '#5542d1', '#ff7545', '#fffdf3'],
          ['#fbdf99', '#242358', '#474fc9', '#fd6b48', '#fffdef'],
          ['#fad2d7', '#4a193b', '#be3473', '#ff772d', '#fff7de'],
          ['#b4e4fc', '#0d3259', '#2466c1', '#f9be3e', '#fffcf0']
        ][i];
        const rect = (x, y, w, h, color, r = 0) => {
          c.fillStyle = color;
          c.beginPath();
          c.roundRect(x, y, w, h, r);
          c.fill();
        };
        const circ = (x, y, r, color) => {
          c.fillStyle = color;
          c.beginPath();
          c.arc(x, y, r, 0, 7);
          c.fill();
        };
        const line = (pts, color = ink, w = 6, fill = false) => {
          c.beginPath();
          for (const [x, y] of pts) c.lineTo(x, y);
          c.strokeStyle = c.fillStyle = color;
          c.lineWidth = w;
          fill ? c.fill() : c.stroke();
        };
        const rot = (x, y, t, f) => {
          c.save();
          c.translate(x, y);
          c.rotate(t);
          f();
          c.restore();
        };
        const paper = (x, y, w, h, color = d) => {
          rect(x + 14, y + 18, w, h, ink, 17);
          rect(x - 4, y - 4, w + 8, h + 8, ink, 19);
          rect(x, y, w, h, color, 16);
        };
        const title = (t, x, y, size, color = ink) => {
          c.fillStyle = color;
          c.font = 'bold ' + size + 'px monospace';
          c.fillText(t, x, y);
        };
        const star = (x, y, size, col) => {
          for (let j = 0; j < 4; j++)
            rot(x, y, (j * Math.PI) / 4, () =>
              rect(-size, -size / 10, 2 * size, size / 5, col, 4)
            );
        };
        rect(0, 0, 1200, 690, bg);
        for (let j = 0; j < 24; j++) {
          c.beginPath();
          c.ellipse(530, 360, 450 + j * 24, 130 + j * 11, -0.37, 0, 7);
          c.strokeStyle = ink + '44';
          c.lineWidth = 1.5;
          c.stroke();
        }
        for (let x = 40; x < 1160; x += 18)
          for (let y = 44; y < 660; y += 18)
            if (
              Math.hypot(x - 112, y - 530) < 125 ||
              Math.hypot(x - 1100, y - 120) < 110
            )
              circ(x, y, 2, ink + '72');
        if (i === 0) {
          rot(420, 320, -0.21, () => {
            paper(-220, -205, 440, 410, a);
            title('{', -184, -102, 87, d);
            title('}', -182, 170, 87, d);
            for (let j = 0; j < 5; j++) {
              rect(-132, -80 + j * 42, 85, 18, j % 2 ? b : bg, 4);
              rect(-30, -80 + j * 42, 106 + j * 14, 18, d, 4);
            }
          });
          rot(758, 362, 0.13, () => {
            paper(-235, -185, 470, 370);
            rect(-211, -161, 422, 60, ink, 8);
            for (let j = 0; j < 3; j++) {
              circ(-180 + 29 * j, -132, 8, [b, bg, d][j]);
              for (let k = 0; k < 5; k++)
                rect(
                  -211 + j * 144,
                  -87 + k * 51,
                  132,
                  40,
                  k === 2 ? b : j === 0 ? a : bg,
                  4
                );
            }
            rect(-231, 10, 470, 60, ink, 4);
            rect(-225, 16, 458, 48, b, 3);
            title('001   002   003', -187, 52, 34, d);
          });
          star(954, 119, 51, ink);
          star(241, 560, 28, b);
        } else if (i === 1) {
          rot(564, 358, -0.14, () => {
            paper(-300, -212, 600, 424);
            rect(-269, -180, 538, 330, a);
            circ(110, -76, 69, b);
            line(
              [
                [-269, 67],
                [-132, -100],
                [60, 150],
                [-269, 150]
              ],
              ink,
              1,
              true
            );
            line(
              [
                [-152, 150],
                [60, -42],
                [269, 109],
                [269, 150]
              ],
              bg,
              1,
              true
            );
            rect(-265, 171, 186, 13, ink, 6);
          });
          rot(813, 423, 0.15, () => {
            paper(-126, -108, 252, 215, b);
            title('50', -85, 21, 107);
            title('KB', -28, 79, 50);
          });
          for (let j = 0; j < 4; j++)
            rot(580, 343, (j * Math.PI) / 2, () => {
              const x = j % 2 ? 260 : 401,
                y = j % 2 ? 396 : 256;
              line(
                [
                  [x - 56, y],
                  [x, y],
                  [x, y - 56]
                ],
                ink,
                12
              );
            });
          star(974, 156, 38, a);
        } else if (i === 2) {
          for (let j = 2; j >= 0; j--)
            rot(585, 315 + j * 62, -0.09, () => {
              paper(-296, -210, 592, 340, [d, a, b][j]);
              if (j) return;
              rect(-296, -162, 592, 7, ink);
              for (let k = 0; k < 3; k++)
                circ(-260 + k * 29, -185, 8, [b, a, ink][k]);
              rect(-260, -119, 203, 211, a, 6);
              circ(-121, -57, 27, b);
              line(
                [
                  [-260, 51],
                  [-182, -46],
                  [-57, 92],
                  [-260, 92]
                ],
                bg,
                0,
                true
              );
              for (let k = 0; k < 5; k++)
                rect(-17, -104 + k * 40, k === 4 ? 131 : 245, 16, ink, 4);
            });
          rot(862, 415, 0.17, () => {
            paper(-98, -91, 196, 182, b);
            title('PDF', -73, 22, 74);
          });
          star(212, 187, 56, a);
          star(967, 145, 31, ink);
        } else if (i === 3) {
          for (let j = 0; j < 2; j++)
            rot(314 + 574 * j, 333, j ? 0.15 : -0.15, () => {
              paper(-139, -216, 278, 432, ink);
              rect(-123, -201, 246, 402, j ? a : d, 16);
              rect(-50, -193, 100, 18, ink, 9);
              rect(-75, -66, 150, 160, j ? d : a, 10);
              rect(-41, -84, 82, 33, b, 6);
              for (let k = 0; k < 3; k++)
                rect(-46, -11 + 30 * k, 91, 11, j ? ink : d, 5);
            });
          rot(600, 333, -0.095, () => {
            paper(-206, -55, 412, 110, b);
            title('4 8 2 1 0 6', -168, 18, 50);
          });
          line(
            [
              [505, 172],
              [683, 172],
              [648, 139]
            ],
            ink,
            10
          );
          line(
            [
              [695, 492],
              [516, 492],
              [548, 526]
            ],
            ink,
            10
          );
          star(758, 111, 30, d);
        } else if (i === 4) {
          rot(565, 323, -0.105, () => {
            paper(-320, -197, 640, 394, ink);
            title('{', -265, 53, 171, d);
            title('}', 161, 53, 171, d);
            for (let j = 0; j < 6; j++) {
              rect(-128, -113 + j * 43, 68, 19, b, 6);
              rect(
                -46,
                -113 + j * 43,
                j % 2 ? 143 : 181,
                19,
                j % 2 ? a : bg,
                6
              );
            }
          });
          rot(819, 421, 0.2, () => {
            c.beginPath();
            c.arc(0, -48, 64, Math.PI, Math.PI * 2);
            c.lineWidth = 34;
            c.strokeStyle = ink;
            c.stroke();
            paper(-106, -58, 212, 159, b);
            circ(0, 8, 25, ink);
            rect(-12, 12, 24, 51, ink);
          });
          star(301, 106, 38, b);
        } else if (i === 5) {
          const pts = [
            [585, 338],
            [215, 214],
            [423, 114],
            [775, 135],
            [971, 299],
            [816, 512],
            [512, 553],
            [241, 455]
          ];
          pts.forEach((v, j) => {
            line([v, pts[0]], ink, 6);
            if (j > 0) line([v, pts[j === 7 ? 1 : j + 1]], ink, 4);
          });
          pts.forEach(([x, y], j) =>
            rot(x, y, Math.sin(j) * 0.29, () => {
              c.scale(j ? 0.65 : 1.26, j ? 0.65 : 1.26);
              paper(-108, -72, 216, 144, [a, d, b][j % 3]);
              rect(-83, -47, 166, 94, ink, 45);
              for (const dx of [-32, 32]) rect(dx - 10, -23, 20, 47, d, 10);
            })
          );
          star(986, 495, 32, a);
        } else {
          rot(589, 359, -0.12, () => {
            paper(-300, -169, 590, 368, a);
            rect(-300, -210, 229, 84, a, 18);
            paper(-241, -131, 474, 272);
            for (let j = 0; j < 3; j++)
              circ(-204 + 32 * j, -97, 10, [a, b, ink][j]);
            title('</>', -95, 12, 95);
            line(
              [
                [-330, -19],
                [327, -19],
                [271, 214],
                [-276, 214]
              ],
              ink,
              1,
              true
            );
            line(
              [
                [-330, -37],
                [327, -37],
                [265, 194],
                [-272, 194]
              ],
              b,
              1,
              true
            );
            rect(-80, 4, 160, 24, ink, 10);
          });
          star(863, 116, 64, a);
          star(223, 416, 36, ink);
        }
        let seed = i + 12;
        const pixels = c.getImageData(0, 0, 1200, 690);
        for (let k = 0; k < pixels.data.length; k += 4) {
          seed = (seed * 16807) % 2147483647;
          const noise = (seed / 2147483647) * 21 - 10;
          for (let m = 0; m < 3; m++) pixels.data[k + m] += noise;
        }
        c.putImageData(pixels, 0, 0);
        return cvs.toDataURL('image/jpeg', 0.89).split(',')[1];
      }, i);
      fs.writeFileSync(
        'public/images/journal/' + name + '.jpg',
        Buffer.from(data, 'base64')
      );
    }
  } finally {
    await browser.close();
  }
})();
