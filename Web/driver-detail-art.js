"use strict";

function driverDetailArt() {
  const art = new PIXI.Graphics();
  const illustratedEvents = ["red", "sync", "poke", "flag", "heart", "confused", "sigh"];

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
    update(details, lean) {
      const active = illustratedEvents.some(event => details.age(event) < .85);
      if (!active && !art.visible) return;
      art.visible = active;
      art.clear();
      if (!active) return;
      const offset = 168 * Math.sin(lean);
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
