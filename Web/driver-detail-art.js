"use strict";

function driverDetailArt() {
  const art = new PIXI.Graphics();
  const illustratedEvents = ["red", "sync", "poke", "flag", "heart", "confused", "sigh", "launch", "reverse", "land"];

  function spark(x, y, radius, color, alpha) {
    if (alpha <= .01) return;
    const inner = radius * .31;
    art.beginFill(color, alpha).drawPolygon([x, y - radius, x + inner, y - inner,
      x + radius, y, x + inner, y + inner, x, y + radius, x - inner, y + inner,
      x - radius, y, x - inner, y - inner]).endFill();
  }

  function flag(alpha) {
    if (alpha <= .01) return;
    art.lineStyle(1.4, 0x33263c, alpha).moveTo(422, 379).lineTo(422, 357).lineStyle(0);
    art.beginFill(0xfcf3ff, alpha).drawRect(423, 357, 16, 10).endFill();
    art.beginFill(0x504369, alpha);
    for (const [x, y] of [[423, 357], [431, 357], [427, 362], [435, 362]]) art.drawRect(x, y, 4, 5);
    art.endFill();
  }

  function heart(y, alpha) {
    if (alpha <= .01) return;
    art.beginFill(0xffa7ca, alpha).moveTo(389, y + 4)
      .bezierCurveTo(379, y - 3, 384, y - 10, 389, y - 5)
      .bezierCurveTo(395, y - 10, 399, y - 3, 389, y + 4).endFill();
  }

  return {
    art,
    update(details, lean, steering) {
      const corner = Math.min(1, Math.max(0, (Math.abs(steering) - .40) / .48));
      const active = illustratedEvents.some(event => details.age(event) < .85) || corner > .01 || details.lift > .01;
      if (!active && !art.visible) return;
      art.visible = active;
      art.clear();
      if (!active) return;
      const offset = 168 * Math.sin(lean);
      const side = Math.sign(steering);
      if (corner > .01) {
        const x = 250 + 110 * side;
        art.lineStyle(2.4, 0xd1aefa, .55 * corner).moveTo(x - 4 * side, 324)
          .quadraticCurveTo(x + 18 * side, 363, x + 10 * side, 391).lineStyle(0);
      }
      const reverse = details.pulse("reverse", .07, .36);
      if (reverse > .01) {
        const sign = details.reversalSide;
        const x = 250 + 126 * sign + 22 * details.age("reverse") * sign;
        art.lineStyle(1.7, 0xbfefff, .70 * reverse).moveTo(x, 241).lineTo(x + 13 * sign, 235)
          .moveTo(x + 5 * sign, 247).lineTo(x + 12 * sign, 244).lineStyle(0);
      }
      const launch = Math.max(details.pulse("launch", .09, .32), details.pulse("flag", .09, .32));
      spark(250 + offset * .38, 257, 6 + 3 * launch, 0xffdc9b, launch * .88);
      if (details.lift > .01) {
        for (const sign of [-1, 1]) {
          const drift = (details.time * 1.7 + (sign > 0 ? .4 : 0)) % 1;
          const x = 250 + (115 + 9 * drift) * sign;
          const y = 424 - 27 * drift;
          spark(x, y, 4, 0xb9f6ff, .62 * details.lift * Math.sin(Math.PI * drift));
          spark(x - 7 * sign, y + 7, 2, 0xffe2a4, .45 * details.lift * Math.sin(Math.PI * drift));
        }
      }
      const land = details.pulse("land", .05, .32);
      if (land > .01) {
        const spread = Math.min(1, details.age("land") / .37);
        art.lineStyle(1.5, 0xdbb6ff, .72 * land).drawEllipse(250, 484, 7 + 54 * spread, 2 + 4 * spread)
          .lineStyle(0);
      }
      spark(354 + offset, 157, 9, 0xffdc8e, details.pulse("red", .10, .57));
      spark(249, 420, 12, 0x9ff5ed, .8 * details.pulse("sync", .12, .42));
      const poke = details.pulse("poke", .1, .48);
      if (poke > .01) {
        spark(374, 362 - Math.min(1, details.age("poke")) * 16, 7, 0xffd191, poke);
        spark(366, 351, 3, 0xf8f1ff, poke * .85);
      }
      flag(details.pulse("flag", .065, .37));
      heart(364 - Math.min(1, details.age("heart")) * 21, .78 * details.pulse("heart", .2, .64));
      const sweat = details.pulse("confused", .12, .5);
      if (sweat > .01) {
        const x = 350 + offset, y = 200;
        art.beginFill(0x9ee8f5, sweat).moveTo(x, y - 8)
          .quadraticCurveTo(x + 10, y + 6, x, y + 7)
          .quadraticCurveTo(x - 8, y + 5, x, y - 8).endFill();
      }
      const sigh = details.pulse("sigh", .15, .57);
      if (sigh > .01) {
        const x = 200 - details.age("sigh") * 23;
        art.beginFill(0xf2dff8, .55 * sigh).drawEllipse(x, 244, 5, 3).endFill();
        art.beginFill(0xf2dff8, .35 * sigh).drawEllipse(x - 7, 240, 3, 2).endFill();
      }
    }
  };
}
