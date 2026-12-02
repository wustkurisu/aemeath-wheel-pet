(() => {
  "use strict";

  function star(graphic, x, y, radius, inset, color) {
    const points = [x, y - radius, x + inset, y - inset, x + radius, y,
      x + inset, y + inset, x, y + radius, x - inset, y + inset,
      x - radius, y, x - inset, y - inset];
    graphic.beginFill(color).drawPolygon(points).endFill();
  }

  function pilot(reactions, details, expressions) {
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
    const features = new PIXI.Graphics();
    holder.addChild(helmet, pin, features);

    let time = 0;
    return {
      body: holder,
      update(state) {
        time += Math.min(state.dt, .05);
        const blink = Math.max(0, 1 - Math.abs(time % 3.7 - 1.6) / .11);
        const face = expressions.pose;
        const opening = 1 - .24 * reactions.focus - details.drowsy + face.eyes;
        const gaze = 4 * state.steering + 3 * reactions.visitLook + 6 * face.gazeX;
        const gazeY = -4 * face.gazeY;
        const smile = Math.max(0, reactions.smile + face.smile);
        const mouth = Math.max(0, .1 * state.gas + face.mouth);
        features.clear();
        for (const side of [-1, 1]) {
          const x = side * 24;
          const eye = (1 - blink) * (opening - side * face.split);
          if (eye < .13) {
            features.lineStyle(2.6, 0x5d3e6a).moveTo(x - 8, -12)
              .quadraticCurveTo(x, -18 - 3 * smile, x + 8, -12).lineStyle(0);
          } else {
            features.beginFill(0x5d3e6a).drawEllipse(x + gaze, -15 + gazeY, 8, 12 * eye).endFill();
            if (eye > .4) features.beginFill(0xffe5a6).drawCircle(x + gaze - 2, -17 + gazeY, 3).endFill();
          }
        }
        if (mouth > .10) {
          features.beginFill(0x7b4266).drawEllipse(0, 5, 5 + 3 * smile, 2 + 6 * mouth).endFill();
        } else {
          features.lineStyle(2.5, 0x7b4266).moveTo(-6, 4)
            .quadraticCurveTo(0, 5 + 9 * smile, 6, 4);
        }
        holder.x = 250 + 3 * state.steering;
        holder.y = 229 + 4 * reactions.nod - .48 * face.pitch;
        holder.rotation = face.roll * Math.PI / 180;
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
