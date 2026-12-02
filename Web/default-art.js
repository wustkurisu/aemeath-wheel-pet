(() => {
  "use strict";

  function star(graphic, x, y, radius, inset, color) {
    const points = [x, y - radius, x + inset, y - inset, x + radius, y,
      x + inset, y + inset, x, y + radius, x - inset, y + inset,
      x - radius, y, x - inset, y - inset];
    graphic.beginFill(color).drawPolygon(points).endFill();
  }

  function pilot(reactions, details) {
    const holder = new PIXI.Container();
    holder.position.set(250, 229);
    const helmet = new PIXI.Graphics();
    helmet.lineStyle(3, 0x302239);
    helmet.beginFill(0xec9db7).drawRoundedRect(-76, -81, 152, 143, 56).endFill();
    helmet.lineStyle(3, 0x302239);
    helmet.beginFill(0xab76aa).drawRoundedRect(-81, -22, 19, 51, 9)
      .drawRoundedRect(62, -22, 19, 51, 9).endFill();
    helmet.lineStyle(0);
    helmet.beginFill(0xffc9dc).drawRoundedRect(-47, -70, 94, 8, 4).endFill();
    helmet.lineStyle(3, 0x3e3055);
    helmet.beginFill(0xfdf0f6).drawRoundedRect(-59, -43, 118, 93, 38).endFill();
    helmet.lineStyle(0);
    helmet.beginFill(0xeab3d0).drawEllipse(-36, 17, 9, 4).drawEllipse(36, 17, 9, 4).endFill();
    const pin = new PIXI.Graphics();
    star(pin, 0, -56, 12, 4, 0xffebaa);
    const eyes = new PIXI.Graphics();
    holder.addChild(helmet, pin, eyes);

    let time = 0;
    return {
      body: holder,
      update(state) {
        time += Math.min(state.dt, .05);
        const blink = Math.max(0, 1 - Math.abs(time % 3.7 - 1.6) / .11);
        const opening = Math.max(.1, 1 - blink - .24 * reactions.focus - details.drowsy);
        const gaze = 4 * state.steering + 3 * reactions.visitLook;
        eyes.clear();
        for (const x of [-24, 24]) {
          eyes.beginFill(0x5d3e6a).drawEllipse(x + gaze, 2, 8, 13 * opening).endFill();
          if (opening > .4) eyes.beginFill(0xffe5a6).drawCircle(x + gaze - 2, -1, 3).endFill();
        }
        eyes.lineStyle(2.5, 0x7b4266);
        eyes.moveTo(-6, 23).quadraticCurveTo(0, 24 + 9 * reactions.smile, 6, 23);
        holder.x = 250 + 3 * state.steering;
        holder.y = 229 + 4 * reactions.nod;
      }
    };
  }

  function glove(side) {
    const art = new PIXI.Graphics();
    art.lineStyle(2, 0x352639);
    art.beginFill(0xfceaf4).drawCircle(0, 0, 12).drawCircle(8 * side, 5, 5).endFill();
    art.lineStyle(0);
    star(art, -side, -1, 6, 2.5, 0xdba6cf);
    return art;
  }

  function mascot() {
    const canvas = document.createElement("canvas");
    canvas.width = 44;
    canvas.height = 34;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#d0bbfa";
    ctx.fillRect(2, 15, 40, 8);
    ctx.fillRect(6, 11, 32, 16);
    ctx.fillStyle = "#654875";
    ctx.fillRect(11, 8, 22, 21);
    ctx.fillStyle = "#ffb9d0";
    ctx.fillRect(14, 5, 16, 22);
    ctx.fillRect(11, 12, 22, 11);
    ctx.fillStyle = "#ffeaa6";
    ctx.fillRect(20, 2, 4, 4);
    ctx.fillStyle = "#654875";
    ctx.fillRect(16, 15, 3, 4);
    ctx.fillRect(25, 15, 3, 4);
    return canvas;
  }

  window.defaultArt = { pilot, glove, mascot, star };
})();
