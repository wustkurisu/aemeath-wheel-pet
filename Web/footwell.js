(() => {
  "use strict";

  const palette = {
    edge: "#231b31", upper: "#59496c", lower: "#30263f", floor: "#201928",
    rim: "#8873a4", shadow: "#17111e", metal: "#827694", type: "#f8ecff"
  };
  const pedals = [
    { label: "BRAKE", accent: "#ffa7be", atlasX: 179, direction: -1 },
    { label: "THROTTLE", accent: "#93e9cb", atlasX: 826, direction: 1 }
  ];
  const layout = { center: 250, spread: 47, baseY: 481, pitch: .68, depth: .14, restAngle: 72,
    taper: .09, convergence: 1, widths: [55, 40], lengths: [39, 42], toes: [48, 44], toeHeight: 50,
    toeClip: 429, hudY: 501 };

  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = value => Math.min(1, Math.max(0, Number(value) || 0));

  function paint(ctx, fill, edge, width) {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = width; ctx.stroke(); }
  }

  function polygon(ctx, points, fill, edge, width = 1) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    paint(ctx, fill, edge, width);
  }

  function round(ctx, x, y, width, height, radius, fill, edge, strokeWidth = 1) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    paint(ctx, fill, edge, strokeWidth);
  }

  function line(ctx, points, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function dot(ctx, x, y, radius, fill) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    paint(ctx, fill);
  }

  function gradient(ctx, y1, y2, top, bottom) {
    const result = ctx.createLinearGradient(0, y1, 0, y2);
    result.addColorStop(0, top);
    result.addColorStop(1, bottom);
    return result;
  }

  function seatCushion(ctx) {
    ctx.beginPath();
    ctx.moveTo(148, 402);
    ctx.quadraticCurveTo(167, 379, 193, 375);
    ctx.bezierCurveTo(207, 371, 224, 367, 235, 376);
    ctx.quadraticCurveTo(250, 387, 265, 376);
    ctx.bezierCurveTo(276, 367, 293, 371, 307, 375);
    ctx.quadraticCurveTo(333, 379, 352, 402);
    ctx.quadraticCurveTo(353, 411, 345, 412);
    ctx.lineTo(155, 412);
    ctx.quadraticCurveTo(147, 411, 148, 402);
    ctx.closePath();
    paint(ctx, gradient(ctx, 370, 412, "#66547e", "#423653"), "#342742", 2);
    ctx.beginPath();
    ctx.moveTo(169, 393);
    ctx.quadraticCurveTo(208, 373, 230, 381);
    ctx.quadraticCurveTo(250, 392, 270, 381);
    ctx.quadraticCurveTo(292, 373, 331, 393);
    ctx.strokeStyle = "#85719b";
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  function integratedBase(ctx) {
    polygon(ctx, [[151, 414], [349, 414], [367, 432], [372, 492],
      [366, 513], [359, 519], [141, 519], [134, 513], [128, 492], [133, 432]],
      gradient(ctx, 413, 519, palette.upper, palette.lower), palette.edge, 3);
    round(ctx, 146, 426, 208, 66, 16, palette.floor, "#766388", 1.2);
    line(ctx, [[250, 446], [250, 484]], "#372d46", 1.4);
    line(ctx, [[137, 495], [144, 512], [356, 512], [363, 495]], "#514361", 1.25);
  }

  function integratedCover(ctx) {
    polygon(ctx, [[145, 403], [355, 403], [366, 417], [362, 432], [345, 438],
      [323, 429], [282, 429], [271, 436], [229, 436], [218, 429],
      [177, 429], [155, 438], [138, 432], [134, 417]],
      gradient(ctx, 403, 436, "#695784", "#382b48"), palette.edge, 2.6);
    line(ctx, [[150, 408], [350, 408], [359, 418]], palette.rim, 1.5);
  }

  function pose(spec, index, amount) {
    const bottomX = layout.center + spec.direction * layout.spread;
    const length = layout.lengths[index];
    const angle = lerp(layout.restAngle, 16, amount) * Math.PI / 180;
    const rise = length * (Math.sin(angle) * layout.pitch + Math.cos(angle) * layout.depth);
    const topX = bottomX - spec.direction * layout.convergence * Math.cos(angle);
    const topY = layout.baseY - rise;
    const upperHalf = layout.widths[index] * (1 - layout.taper) / 2;
    const lowerHalf = layout.widths[index] / 2;
    return { topX, topY, bottomX, bottomY: layout.baseY, upperHalf, lowerHalf };
  }

  function plate(ctx, spec, position, amount) {
    const { topX, topY, bottomX, bottomY, upperHalf, lowerHalf } = position;
    round(ctx, bottomX - lowerHalf - 5, bottomY - 10, lowerHalf * 2 + 10, 17, 5,
      palette.shadow, "#514463", 1.2);
    polygon(ctx, [[topX - upperHalf, topY + 4], [topX + upperHalf, topY + 4],
      [bottomX + lowerHalf + 3, bottomY + 5], [bottomX - lowerHalf - 3, bottomY + 5]], "#110d17");
    polygon(ctx, [[topX - upperHalf + 3, topY], [topX + upperHalf - 3, topY],
      [topX + upperHalf, topY + 3], [bottomX + lowerHalf, bottomY - 2],
      [bottomX + lowerHalf - 3, bottomY], [bottomX - lowerHalf + 3, bottomY],
      [bottomX - lowerHalf, bottomY - 2], [topX - upperHalf, topY + 3]],
      gradient(ctx, topY, bottomY, "#8b7b9c", "#453a59"), palette.edge, 2);
    ctx.globalAlpha = .68 + .32 * amount;
    line(ctx, [[topX - upperHalf + 5, topY + 2], [topX + upperHalf - 5, topY + 2]], spec.accent, 1.5);
    ctx.globalAlpha = 1;
    for (const fraction of [.42, .62, .8]) {
      const x = lerp(topX, bottomX, fraction);
      const y = lerp(topY, bottomY, fraction);
      const half = lerp(upperHalf, lowerHalf, fraction) - 6;
      line(ctx, [[x - half, y], [x + half, y]], palette.metal, 1.65);
    }
    line(ctx, [[bottomX - lowerHalf + 3, bottomY + 2], [bottomX + lowerHalf - 3, bottomY + 2]], "#a28cb3", 2.4);
    dot(ctx, bottomX + lowerHalf - 1, bottomY + 1, 2.6, "#655175");
    dot(ctx, bottomX - lowerHalf + 1, bottomY + 1, 2.6, "#655175");
  }

  function shoeToe(ctx, boots, spec, index, position, amount, rebound) {
    const width = layout.toes[index];
    const x = lerp(position.topX, position.bottomX, .27);
    const y = lerp(position.topY, position.bottomY, .34);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, layout.toeClip, 500, 532 - layout.toeClip);
    ctx.clip();
    ctx.translate(x, y - 3.4 * rebound);
    ctx.rotate(-spec.direction * (.075 + .08 * rebound));
    ctx.scale(1, 1 - .09 * amount);
    if (boots.naturalWidth) {
      const fx = boots.naturalWidth / 1254;
      const fy = boots.naturalHeight / 1254;
      ctx.drawImage(boots, spec.atlasX * fx, 674 * fy, 246 * fx, 272 * fy,
        -width / 2, -layout.toeHeight, width, layout.toeHeight);
    } else {
      round(ctx, -width * .34, -41, width * .68, 32, 9, "#f9d9e9", "#42334f", 2);
      round(ctx, -width * .39, -24, width * .78, 22, 10, "#fff3fa", "#42334f", 2);
      round(ctx, -width * .25, -24, width * .50, 5, 2, spec.accent);
    }
    ctx.restore();
  }

  function hud(ctx, amounts) {
    const y = layout.hudY;
    round(ctx, 143, y - 8, 214, 24, 6, "#261e34", "#6d5782", 1.1);
    const both = amounts.every(amount => amount >= .32);
    line(ctx, [[250, y - 3], [250, y + 12]], both ? "#dba0eb" : "#493958", both ? 2 : 1);
    pedals.forEach((spec, index) => {
      const x = 151 + index * 105;
      const pressed = clamp((amounts[index] - .94) / .04);
      if (pressed > 0) {
        ctx.globalAlpha = .45 * pressed;
        round(ctx, x - 4, y - 6, 99, 20, 4, null, spec.accent, 1.35);
        ctx.globalAlpha = 1;
      }
      if (index === 0) {
        ctx.beginPath();
        ctx.arc(x + 4, y, 3.7, 0, 2 * Math.PI);
        paint(ctx, null, spec.accent, 1.25);
        dot(ctx, x + 4, y, 1.15, spec.accent);
      } else {
        line(ctx, [[x, y + 2], [x + 4, y - 1], [x + 8, y + 2]], spec.accent, 1.25);
        line(ctx, [[x, y - 1], [x + 4, y - 4], [x + 8, y - 1]], spec.accent, 1.25);
      }
      ctx.fillStyle = palette.type;
      ctx.font = '700 10.5px Bahnschrift, "Segoe UI", sans-serif';
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillText(spec.label, x + 12, y + .5);
      for (let tick = 0; tick < 7; tick++) {
        const lit = clamp(amounts[index] * 7 - tick);
        round(ctx, x + tick * 13.3, y + 8, 10.8, 2.1, 1, "#564969");
        if (lit > 0) round(ctx, x + tick * 13.3, y + 8, 10.8 * lit, 2.1, 1, spec.accent);
      }
    });
  }

  function drawFootwell(ctx, boots, brake, throttle, rebounds) {
    const amounts = [brake, throttle];
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    seatCushion(ctx);
    integratedBase(ctx);
    pedals.forEach((spec, index) => {
      const current = pose(spec, index, amounts[index]);
      plate(ctx, spec, current, amounts[index]);
      shoeToe(ctx, boots, spec, index, current, amounts[index], rebounds[index]);
    });
    integratedCover(ctx);
    hud(ctx, amounts);
    ctx.restore();
  }

  function shoeRebound() {
    let pressed = false;
    let age = .24;
    return (amount, dt) => {
      if (amount >= .34) pressed = true;
      if (amount <= .12 && pressed) {
        pressed = false;
        age = 0;
      }
      age = Math.min(.24, age + dt);
      return age < .24 ? Math.sin(Math.PI * age / .24) : 0;
    };
  }

  window.makeLiveFootwell = async function makeLiveFootwell() {
    const boots = new Image();
    boots.src = "Art/aemeath-footwell-boots.png";
    await boots.decode().catch(() => {});

    // Keep the A layout in stage coordinates while uploading only its occupied region.
    const bounds = { x: 120, y: 360, width: 260, height: 172 };
    const resolution = 2;
    const canvas = document.createElement("canvas");
    canvas.width = bounds.width * resolution;
    canvas.height = bounds.height * resolution;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(resolution, 0, 0, resolution, -bounds.x * resolution, -bounds.y * resolution);

    const texture = PIXI.Texture.from(canvas, { resolution });
    const sprite = new PIXI.Sprite(texture);
    sprite.position.set(bounds.x, bounds.y);
    const brakeRebound = shoeRebound();
    const gasRebound = shoeRebound();
    let last;
    function update(gas, brake, dt = 0) {
      gas = clamp(gas);
      brake = clamp(brake);
      const rebounds = [brakeRebound(brake, dt), gasRebound(gas, dt)];
      const frame = `${gas}:${brake}:${rebounds[0]}:${rebounds[1]}`;
      if (frame === last) return;
      ctx.clearRect(bounds.x, bounds.y, bounds.width, bounds.height);
      drawFootwell(ctx, boots, brake, gas, rebounds);
      texture.baseTexture.update();
      last = frame;
    }
    update(0, 0);
    return { sprite, update };
  };
})();
