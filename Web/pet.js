"use strict";

const host = window.chrome?.webview;
const preview = new URLSearchParams(location.search).has("preview");
const size = 500;
const modelScale = .46;
const driverCenter = { x: 254, y: 205 };
const driverScale = .61;
const wheelCenter = { x: 250, y: 303 };
const wheelRadius = 71;
const driverSeatPivot = { x: 250, y: 357 };
const radians = Math.PI / 180;
// The model's neutral eye line slopes clockwise in this driving composition.
const driverTiltCorrection = -3 * radians;
const handParts = new Set(["Part49", "Part52"]);
const controllerParts = new Set(["Part4", "Part8"]);
const eyeGuideMeshes = new Set(["ArtMesh117", "ArtMesh130"]);
const violet = 0x373047;
const throttleColor = 0x8be9cc;
const brakeColor = 0xfd86a6;
const hubStar = [0, -12, 3.6, -3.6, 12, 0, 3.6, 3.6, 0, 12, -3.6, 3.6, -12, 0, -3.6, -3.6];
const rpmLedColors = [0x93eddf, 0x93eddf, 0x93eddf, 0x93eddf, 0xffda84,
  0xffda84, 0xffda84, 0xff88ab, 0xff88ab, 0xff88ab];
const reactions = new DriverReactions(preview ? () => .5 : Math.random);
const details = new DriverDetails();
const expressions = new DriverExpressions();
const rpmStar = new WheelRpmStar();
let input = {};
const shiftPulse = { down: 0, up: 0 };
let demoGear = 3;

host?.addEventListener("message", ({ data }) => {
  if (data?.action === "pokeFigurine") {
    details.trigger("poke", .45);
    return;
  }
  if (!data?.frame) return;
  if (data.frame.connected !== input.connected) {
    reactions.reset();
    details.reset();
    expressions.reset();
  }
  // Arm on a connected wheel frame so a paddle held during startup cannot shift.
  if (data.frame.connected && (input.connected || preview)) {
    if (data.frame.shiftDown && !input.shiftDown) {
      const changed = demoGear > -1;
      if (changed) details.trigger("down", .7);
      details.trigger(changed ? "dashDown" : "gearLimit", .17);
      demoGear = Math.max(-1, demoGear - 1);
      shiftPulse.down = performance.now() + 170;
      reactions.shift(-1);
      expressions.shift(-1, demoGear, changed);
    }
    if (data.frame.shiftUp && !input.shiftUp) {
      const previousGear = demoGear;
      demoGear = Math.min(6, demoGear + 1);
      details.trigger(demoGear !== previousGear ? "dashUp" : "gearLimit", .17);
      shiftPulse.up = performance.now() + 170;
      reactions.shift(demoGear - previousGear);
      expressions.shift(1, demoGear, demoGear !== previousGear);
    }
  }
  input = data.frame;
});

function smoothstep(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function steeringLean(steering) {
  const travel = smoothstep((Math.abs(steering) - .025) / .58);
  return Math.sign(steering) * travel * 12 * radians;
}

function gripPlacement(angle, screenRight) {
  // Stagger the two grips so the hands can reposition on turns beyond a quarter turn.
  const offset = (screenRight ? 1 : -1) * 18 * radians;
  const period = 150 * radians;
  const phase = angle + offset - period * Math.floor((angle + offset) / period + .5);
  const regrip = smoothstep((Math.abs(phase) - 50 * radians) / (25 * radians));
  const reachLimit = 50 * radians;
  const travel = Math.max(-reachLimit, Math.min(reachLimit, phase * (1 - regrip) - offset));
  const contact = (screenRight ? -24 : -156) * radians + travel;
  const radius = wheelRadius - 5 + 4 * regrip;
  return {
    x: wheelCenter.x + radius * Math.cos(contact),
    y: wheelCenter.y + radius * Math.sin(contact),
    turn: travel * .7
  };
}

function rpmLightCount(current, maximum) {
  if (!Number.isFinite(current) || !Number.isFinite(maximum) || current <= 0 || maximum <= 0) return 0;
  return Math.ceil(Math.min(current / maximum, 1) * rpmLedColors.length);
}

function rpmBarArt(rim) {
  const radius = 64;
  const dim = 0x584b65;
  const track = new PIXI.Graphics();
  track.lineStyle({ width: 6.8, color: 0x282132, cap: PIXI.LINE_CAP.ROUND });
  // Split the strip around the independent pink twelve-o'clock marker.
  for (const [first, last] of [[-38, -13], [13, 38]]) {
    const start = (first - 90) * radians;
    track.moveTo(radius * Math.cos(start), radius * Math.sin(start));
    track.arc(0, 0, radius, start, (last - 90) * radians);
  }
  rim.addChild(track);
  const leds = rpmLedColors.map((_, index) => {
    const degrees = index < 5 ? -37.5 + 6 * index : 13.5 + 6 * (index - 5);
    const tilt = degrees * radians;
    const led = new PIXI.Graphics();
    led.beginFill(0xffffff).drawRoundedRect(-2.6, -1.65, 5.2, 3.3, 1.1).endFill();
    led.position.set(radius * Math.sin(tilt), -radius * Math.cos(tilt));
    led.rotation = tilt;
    led.tint = dim;
    rim.addChild(led);
    return led;
  });
  return count => {
    leds.forEach((led, index) => { led.tint = index < count ? rpmLedColors[index] : dim; });
  };
}

function wheelArt(cockpit) {
  const holder = new PIXI.Container();
  const rim = new PIXI.Graphics();
  const lights = new PIXI.Graphics();
  rim.position.set(wheelCenter.x, wheelCenter.y);
  lights.position.copyFrom(rim.position);
  rim.scale.set(wheelRadius / 64);
  lights.scale.copyFrom(rim.scale);
  holder.addChild(rim, lights);

  rim.lineStyle(17, 0x211c2b);
  rim.drawCircle(0, 0, 64);
  rim.lineStyle(8, 0x50445f);
  rim.drawCircle(0, 0, 64);
  rim.lineStyle(2, 0x786886, .8);
  rim.drawCircle(0, 0, 68);

  rim.lineStyle(2, 0x211c2b);
  rim.beginFill(violet);
  rim.drawPolygon([-62, -12, 62, -12, 62, 12, 17, 13, 10, 63, -10, 63,
    -17, 13, -62, 12]);
  rim.endFill();
  rim.lineStyle(2.3, 0xa188bd);
  rim.beginFill(0x272134);
  rim.drawRoundedRect(-22, -21, 44, 42, 10);
  rim.endFill();
  rim.lineStyle(1.2, 0xffe3f4);
  rim.beginFill(0xe8a6cf).drawRoundedRect(-8, -70, 16, 11, 3).endFill();
  rim.lineStyle(0);
  rim.beginFill(0x1c1725);
  for (const x of [-47, -35, 35, 47]) rim.drawCircle(x, 1, 3.5);
  rim.endFill();
  const setRpmLights = rpmBarArt(rim);
  const halo = new PIXI.Graphics();
  halo.beginFill(0xffffff, .22).drawCircle(0, 0, 19).endFill();
  halo.beginFill(0xffffff, .26).drawCircle(0, 0, 14).endFill();
  const star = new PIXI.Graphics();
  star.beginFill(0xffffff).drawPolygon(hubStar).endFill();
  const flashes = new PIXI.Graphics();
  rim.addChild(halo, star, flashes);
  cockpit.addChild(holder);
  return {
    holder,
    update(angle, throttle, brake, rpmLights) {
      rim.rotation = lights.rotation = angle;
      setRpmLights(rpmLights);
      lights.clear();
      if (brake > .01) lights.beginFill(brakeColor, brake).drawCircle(-15, 14, 2.5).endFill();
      lights.beginFill(throttleColor, .48 + .52 * throttle).drawCircle(15, 14, 2.5).endFill();
    },
    updateStar(signal, celebration, sync, shiftUp, shiftDown, center) {
      const cheer = signal.active ? 0 : celebration;
      star.tint = cheer > .35 ? 0xffeaff : signal.color;
      star.alpha = signal.light;
      halo.tint = star.tint;
      halo.alpha = Math.max(signal.glow, cheer * .58);
      const active = sync + shiftUp + shiftDown + center > .025;
      if (!active && !flashes.visible) return;
      flashes.visible = active;
      flashes.clear();
      if (sync > .01) flashes.lineStyle(1.6, 0xaff8ec, sync * .85)
        .drawRoundedRect(-22, -21, 44, 42, 10);
      const shift = Math.max(shiftUp, shiftDown);
      if (shift > .01) flashes.lineStyle(1.7, shiftUp >= shiftDown ? throttleColor : brakeColor, shift)
        .moveTo(-10, 15).lineTo(10, 15);
      if (center > .01) flashes.lineStyle(1.65, 0xffe3f4, center)
        .drawRoundedRect(-10, -72, 20, 15, 4);
    }
  };
}

function seatArt() {
  const seat = new PIXI.Graphics();
  seat.lineStyle(4, 0x211a2b);
  seat.beginFill(0x8e73b1);
  seat.moveTo(144, 413);
  seat.bezierCurveTo(129, 404, 129, 372, 134, 352);
  seat.bezierCurveTo(139, 327, 164, 310, 159, 278);
  seat.bezierCurveTo(157, 254, 139, 239, 144, 216);
  seat.bezierCurveTo(150, 187, 201, 178, 250, 185);
  seat.bezierCurveTo(299, 178, 350, 187, 356, 216);
  seat.bezierCurveTo(361, 239, 343, 254, 341, 278);
  seat.bezierCurveTo(336, 310, 361, 327, 366, 352);
  seat.bezierCurveTo(371, 372, 371, 404, 356, 413);
  seat.closePath();
  seat.endFill();
  seat.lineStyle(2, 0x4e405f);
  seat.beginFill(0x42354f);
  seat.moveTo(152, 409);
  seat.bezierCurveTo(142, 388, 143, 363, 151, 346);
  seat.bezierCurveTo(159, 327, 172, 302, 169, 280);
  seat.bezierCurveTo(165, 244, 147, 235, 155, 214);
  seat.bezierCurveTo(167, 188, 217, 187, 250, 193);
  seat.bezierCurveTo(283, 187, 333, 188, 345, 214);
  seat.bezierCurveTo(353, 235, 335, 244, 331, 280);
  seat.bezierCurveTo(328, 302, 341, 327, 349, 346);
  seat.bezierCurveTo(357, 363, 358, 388, 348, 409);
  seat.closePath();
  seat.endFill();
  seat.lineStyle(0);
  seat.beginFill(0x32283c);
  seat.drawRoundedRect(178, 249, 144, 146, 36);
  seat.endFill();
  return seat;
}

function driverSuitArt() {
  const suit = new PIXI.Container();
  suit.position.set(driverSeatPivot.x - wheelCenter.x, driverSeatPivot.y - wheelCenter.y);
  suit.pivot.copyFrom(suit.position);
  const silhouette = new PIXI.Graphics();
  silhouette.lineStyle(2.3, 0x242031);
  silhouette.beginFill(0x42425b);
  silhouette.moveTo(-38, -8).quadraticCurveTo(-32, -35, -11, -39);
  silhouette.quadraticCurveTo(0, -30, 11, -39).quadraticCurveTo(32, -35, 38, -8);
  silhouette.lineTo(46, 35).quadraticCurveTo(0, 53, -46, 35).closePath();
  silhouette.endFill();
  suit.addChild(silhouette);

  for (const side of [-1, 1]) {
    const panel = new PIXI.Graphics();
    panel.scale.x = side;
    // The cuffs, hem and lap are one seated pose behind the rotating rim.
    panel.lineStyle(2, 0x272235);
    panel.beginFill(0xf5f6f9);
    panel.moveTo(12, -39).quadraticCurveTo(30, -37, 41, -16);
    panel.lineTo(32, -8).quadraticCurveTo(23, -27, 8, -31).closePath();
    panel.endFill();
    panel.lineStyle(2.6, 0x8696b7);
    panel.moveTo(13, -35).quadraticCurveTo(26, -31, 35, -17);

    panel.lineStyle(2.4, 0x272235);
    panel.beginFill(0xfaf6ec);
    panel.moveTo(6, 22).quadraticCurveTo(20, 12, 37, 18);
    panel.quadraticCurveTo(46, 22, 50, 37).quadraticCurveTo(26, 24, 8, 34).closePath();
    panel.endFill();
    panel.lineStyle(2.6, 0xeab565);
    panel.moveTo(11, 24).quadraticCurveTo(29, 15, 41, 23);

    panel.lineStyle(2.3, 0x242031);
    panel.beginFill(0x504b65);
    panel.moveTo(2, 36).quadraticCurveTo(25, 20, 53, 37);
    panel.quadraticCurveTo(60, 56, 38, 72).lineTo(5, 73);
    panel.quadraticCurveTo(0, 56, 2, 36).closePath();
    panel.endFill();
    panel.lineStyle(2.2, 0x3a354d);
    panel.moveTo(4, 45).quadraticCurveTo(25, 30, 51, 46);
    suit.addChild(panel);
  }

  const clasp = new PIXI.Graphics();
  clasp.lineStyle(1.3, 0x65517b);
  clasp.beginFill(0xf7dc98).drawPolygon([0, -31, 5, -26, 0, -20, -5, -26]).endFill();
  const mask = new PIXI.Graphics();
  mask.beginFill(0xffffff).drawCircle(0, 0, wheelRadius - 2).endFill();
  suit.addChild(clasp);
  const layer = new PIXI.Container();
  layer.position.copyFrom(wheelCenter);
  layer.addChild(suit, mask);
  layer.mask = mask;
  return { layer, suit };
}

function cockpitOrnaments(body, figurineTexture) {
  const holder = new PIXI.Container();
  const atlas = body.textures?.[0]?.baseTexture;

  function placeBadge(region, x, y, width, angle = 0) {
    const texture = new PIXI.Texture(atlas, new PIXI.Rectangle(...region));
    const badge = new PIXI.Sprite(texture);
    badge.anchor.set(.5);
    badge.position.set(x, y);
    badge.scale.set(width / texture.width);
    badge.rotation = angle;
    holder.addChild(badge);
  }

  if (atlas) {
    placeBadge([1758, 3478, 124, 127], 250, 420, 18);
    placeBadge([846, 3430, 175, 94], 151, 377, 26, -10 * radians);
  } else {
    const badges = new PIXI.Graphics();
    defaultArt.star(badges, 250, 420, 9, 4, 0xd9bbef);
    defaultArt.star(badges, 151, 377, 9, 3, 0xffdc94);
    holder.addChild(badges);
  }

  const figurineStand = new PIXI.Graphics();
  figurineStand.lineStyle(1.4, 0x292037);
  figurineStand.beginFill(0x83709f).drawEllipse(351, 401, 18, 4).endFill();
  const figurine = new PIXI.Sprite(figurineTexture);
  figurine.anchor.set(.5, 1);
  figurine.position.set(351, 401);
  figurine.scale.set(Math.min(45 / figurineTexture.width, 49 / figurineTexture.height));
  holder.addChild(figurineStand, figurine);
  return { holder, figurine };
}

function shiftArt() {
  const holder = new PIXI.Container();
  holder.position.set(wheelCenter.x, wheelCenter.y);
  const blades = new PIXI.Graphics();
  const gauge = new PIXI.Graphics();
  const numeral = new PIXI.Text("3", {
    fontFamily: "Consolas, Segoe UI, sans-serif", fontSize: 13, fontWeight: "700", fill: 0xf1d9ff
  });
  numeral.anchor.set(.5);
  holder.addChild(blades);
  const display = new PIXI.Container();
  display.addChild(gauge, numeral);

  function paddle(side, travel, accent) {
    const x = side * (wheelRadius + 15 - travel * 4.5);
    const y = 2 + travel * 2.1;
    blades.lineStyle(2, 0x231a2b);
    blades.beginFill(travel > .42 ? 0x69527a : 0x4e415e);
    const half = 9 - travel * 1.2;
    blades.drawPolygon([x - side * half, y - 17, x + side * (half - 3), y - 20,
      x + side * half, y - 16, x + side * (half - 1), y + 16,
      x + side * (half - 4), y + 20, x - side * half, y + 16]);
    blades.endFill();
    blades.lineStyle(1.1, 0x8e7ca0, .64);
    blades.moveTo(x - side * 3.5, y - 14).lineTo(x + side * 4.5, y - 16);
    blades.lineStyle(1.4, accent, .52 + .48 * travel);
    blades.moveTo(x - 3.5, y).lineTo(x + 3.5, y);
    if (side > 0) blades.moveTo(x, y - 3.5).lineTo(x, y + 3.5);
  }

  return {
    holder, display,
    positionDisplay(angle) {
      const distanceFromHub = 39;
      display.position.set(wheelCenter.x - distanceFromHub * Math.sin(angle),
        wheelCenter.y + distanceFromHub * Math.cos(angle));
    },
    update(down, up, gear, limit) {
      blades.clear();
      paddle(-1, down, brakeColor);
      paddle(1, up, throttleColor);
      const active = Math.max(down, up) > .15;
      const glow = down > up ? brakeColor : throttleColor;
      const gearColor = gear === -1 ? 0xffc1a3 : gear === 0 ? 0xa1e7dc : 0xf1d9ff;
      const label = gear === -1 ? "R1" : gear === 0 ? "N" : String(gear);
      const halfWidth = label.length > 1 ? 12.5 : 9.5;
      gauge.clear();
      gauge.lineStyle(1.1 + limit, limit > .12 ? 0xffb99c : active ? glow : gear < 1 ? gearColor : 0x8e6ea0);
      gauge.beginFill(0x211a2c);
      gauge.drawRoundedRect(-halfWidth, -9, halfWidth * 2, 18, 4);
      gauge.endFill();
      numeral.text = label;
      numeral.style.fill = limit > .12 ? 0xffc39c : active ? glow : gearColor;
      display.scale.set(1 + .11 * limit);
    }
  };
}

function configureModel(pet, state) {
  pet.anchor.set(.5);
  pet.scale.set(modelScale * driverScale);
  pet.position.copyFrom(driverCenter);
  pet.rotation = driverTiltCorrection;
  const internal = pet.internalModel;
  const core = internal.coreModel;
  const raw = core._model;
  const drawables = raw.drawables;
  const parent = Array.from(drawables.parentPartIndices, i => raw.parts.ids[i]);
  const visible = core.getDrawableDynamicFlagIsVisible.bind(core);
  // Hide the unused input props behind the cockpit.
  core.getDrawableDynamicFlagIsVisible = i => {
    if (eyeGuideMeshes.has(drawables.ids[i])) return false;
    if (handParts.has(parent[i]) || controllerParts.has(parent[i])) return false;
    return visible(i);
  };

  const resetFocus = () => internal.focusController.focus(0, 0);
  resetFocus();
  const parameters = new Map(raw.parameters.ids.map((id, i) => [id, i]));
  const set = (id, value) => {
    const index = parameters.get(id);
    if (index !== undefined) {
      raw.parameters.values[index] = Math.max(raw.parameters.minimumValues[index],
        Math.min(raw.parameters.maximumValues[index], value));
    }
  };
  let blinkTime = 1.5;
  let clock = 0;
  internal.on("beforeModelUpdate", () => {
    clock += Math.min(.05, state.dt);
    if (clock > blinkTime + .18) blinkTime = clock + 2.6 + Math.sin(clock) * .8;
    const blink = Math.max(0, 1 - Math.abs(clock - blinkTime) / .115);
    const wake = details.pulse("wake");
    const eyeOpening = 1 - .16 * reactions.focus - details.drowsy + .085 * wake + .12 * details.lift;
    const face = expressions.pose;
    set("ParamEyeLOpen", (1 - blink) * (eyeOpening + face.eyes + face.split));
    set("ParamEyeROpen", (1 - blink) * (eyeOpening + face.eyes - face.split));
    set("Param4", .75 * reactions.smile + .36 * details.pulse("exit", .15, .58) + face.smile);
    // In this model the breath parameter controls visibility of the hair meshes.
    set("ParamBreath", 0);
    set("shoubin2", 1);
    set("lup", 1);

    const turn = Math.sign(state.steering) * smoothstep((Math.abs(state.steering) - .05) / .95);
    const { focus, nod, rebound, smile, visitLook } = reactions;
    const pokeLook = details.pulse("poke", .14, .55) * (1 - .65 * Math.abs(state.steering));
    const lookRight = Math.max(visitLook, pokeLook);
    const red = details.pulse("red", .1, .45);
    const land = details.pulse("land", .075, .28);
    set("ParamAngleX", 6 * turn + 4 * lookRight);
    set("ParamAngleY", 4 * state.gas - 8 * state.brake - 3 * focus - 9 * nod + 2.4 * rebound
      - 4 * lookRight + 2.4 * details.pulse("launch") - 3 * details.pulse("down", .09, .3)
      - 4 * land + 3.5 * details.lift - 6 * details.drowsy + 2.5 * wake + face.pitch);
    set("ParamAngleZ", -1.5 * turn + 3.5 * lookRight
      - 2.3 * details.reversalSide * details.pulse("reverse", .08, .38) + face.roll);
    set("ParamEyeBallX", .52 * turn + .62 * lookRight
      + .17 * Math.sign(state.steering) * details.pulse("lock") + face.gazeX);
    set("ParamEyeBallY", -.2 * state.brake - .42 * lookRight - .30 * red + face.gazeY);
    const normalMouth = .55 * state.gas + .22 * state.brake;
    set("ParamMouthOpenY", normalMouth + (.025 - normalMouth) * focus + .13 * nod + .1 * smile
      + .24 * details.lift + .18 * details.pulse("sigh", .15, .57) + face.mouth);
    set("CatParamStickShowLeftHand", 0);
    set("CatParamStickShowRightHand", 0);
  });
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.onload = resolve;
    script.onerror = () => reject(new Error(`Unable to load ${src}`));
    script.src = src;
    document.head.append(script);
  });
}

async function loadDriver(state) {
  try {
    const modelPath = "Model/cat.model3.json";
    const entry = await fetch(modelPath);
    if (entry.ok) {
      await loadScript("vendor/live2dcubismcore.min.js");
      await loadScript("vendor/pixi-live2d.min.js");
      const { config, Live2DModel } = PIXI.live2d;
      config.logLevel = config.LOG_LEVEL_WARNING;
      config.sound = false;
      const body = await Live2DModel.from(modelPath, { autoInteract: false, autoUpdate: false });
      configureModel(body, state);
      return { body, update: (_, deltaMS) => body.update(deltaMS) };
    }
  } catch (error) {
    console.warn("Local model could not load", error);
  }
  return defaultArt.pilot(reactions, details, expressions);
}

async function loadFigurine() {
  const image = new Image();
  image.src = "Art/aemeath-little-aemeath.png";
  return PIXI.Texture.from(await image.decode().then(() => image, () => defaultArt.mascot()));
}

async function start() {
  const app = new PIXI.Application({
    width: size, height: size, resolution: 1.5, autoDensity: false, backgroundAlpha: 0,
    antialias: true, preserveDrawingBuffer: preview, powerPreference: "low-power"
  });
  PIXI.Ticker.shared.autoStart = false;
  PIXI.Ticker.shared.stop();
  document.body.append(app.view);
  const state = { wheelAngle: 0, steering: 0, lean: 0, gas: 0, brake: 0,
    shiftDown: 0, shiftUp: 0, dt: .016 };
  const [pilot, footwell, gloves, companion, figurineTexture] = await Promise.all([
    loadDriver(state),
    window.makeLiveFootwell(),
    window.makeDrivingGloves(),
    window.makePixelCompanion({ preview }),
    loadFigurine()
  ]);
  const { body } = pilot;
  const cockpit = new PIXI.Container();
  const seat = seatArt();
  const { layer: suitLayer, suit } = driverSuitArt();
  const driver = new PIXI.Container();
  driver.pivot.copyFrom(driverSeatPivot);
  driver.position.copyFrom(driverSeatPivot);
  const { holder: ornaments, figurine } = cockpitOrnaments(body, figurineTexture);
  const accents = driverDetailArt();
  const shifter = shiftArt();
  driver.addChild(body);
  cockpit.addChild(seat, driver, suitLayer, shifter.holder);
  const wheel = wheelArt(cockpit);
  cockpit.addChild(gloves.holder, shifter.display, footwell.sprite, ornaments, companion.holder, accents.art);
  app.stage.addChild(cockpit);
  const drivingScale = size / 532;
  cockpit.scale.set(drivingScale);
  cockpit.position.set((size - size * drivingScale) / 2, 0);
  let sampleFrames = 0;
  let lastWheel = null, lastAngle = null, lastShift = null;
  app.ticker.add(() => {
    state.dt = app.ticker.deltaMS / 1000;
    const ease = 1 - Math.exp(-25 * state.dt);
    for (const key of ["steering", "gas", "brake"]) {
      const target = Number(input[key]) || 0;
      state[key] += (target - state[key]) * ease;
      if (Math.abs(target - state[key]) < .0008) state[key] = target;
    }
    state.wheelAngle = (Number(input.steeringDegrees) || 0) * radians;
    // Pivot the driver and clothing together near the seat. The wheel and its cutout stay fixed.
    const target = steeringLean(input.connected ? Number(input.steering) || 0 : 0);
    state.lean += (target - state.lean) * (1 - Math.exp(-13 * state.dt));
    if (Math.abs(state.lean - target) < .0001) state.lean = target;
    driver.rotation = suit.rotation = state.lean;
    if (input.connected && (preview || !document.hidden)) {
      reactions.update(input, Math.min(.1, state.dt));
    }
    if (preview || !document.hidden) {
      details.update(input, Math.min(.1, state.dt), companion.perched);
      expressions.update(input, Math.min(.1, state.dt), reactions, details);
      const bounce = 2.8 * details.pulse("land", .075, .28) - 4.5 * details.lift
        + 1.6 * details.pulse("exit", .15, .58) + 3.6 * reactions.nod;
      driver.position.y = driverSeatPivot.y + bounce;
      suit.position.y = driverSeatPivot.y - wheelCenter.y + bounce;
      const poke = details.pulse("poke", .1, .48);
      figurine.position.y = 401 - 8 * poke;
      figurine.rotation = poke > 0 ? .14 * poke * Math.sin(22 * details.age("poke")) : 0;
      accents.update(details, state.lean, state.steering);
    }
    pilot.update(state, app.ticker.deltaMS);
    const angle = state.wheelAngle;
    const rpmLights = rpmLightCount(input.engineRpm, input.engineMaxRpm);
    const current = `${angle}:${state.gas}:${state.brake}:${rpmLights}`;
    if (current !== lastWheel) {
      lastWheel = current;
      wheel.update(angle, state.gas, state.brake, rpmLights);
    }
    rpmStar.update(input.engineRpm, input.engineMaxRpm, Math.min(.1, state.dt));
    const dashUp = details.pulse("dashUp", .055, .34);
    wheel.updateStar(rpmStar, reactions.smile, details.pulse("sync", .10, .57), dashUp,
      details.pulse("dashDown", .055, .34), details.pulse("centerMark", .055, .40));
    if (angle !== lastAngle) {
      lastAngle = angle;
      gloves.update(gripPlacement(angle, false), gripPlacement(angle, true));
      shifter.positionDisplay(angle);
    }
    footwell.update(state.gas, state.brake, state.dt);
    companion.update(state.dt, reactions.visiting || details.age("flag") < .43, {
      brake: reactions.nod, upshift: dashUp, coast: details.pulse("sigh", .16, .61),
      sleepy: reactions.idleTime > 8
    });
    const now = performance.now();
    for (const [key, side] of [["shiftDown", "down"], ["shiftUp", "up"]]) {
      const target = Number(Boolean(input.connected && (input[key] || now < shiftPulse[side])));
      const rate = target ? 45 : 19;
      state[key] += (target - state[key]) * (1 - Math.exp(-rate * state.dt));
      if (Math.abs(target - state[key]) < .008) state[key] = target;
    }
    const limit = details.pulse("gearLimit", .055, .29);
    const shift = `${state.shiftDown}:${state.shiftUp}:${demoGear}:${limit}`;
    if (shift !== lastShift) {
      lastShift = shift;
      shifter.update(state.shiftDown, state.shiftUp, demoGear, limit);
    }
    if (preview && ++sampleFrames === 36) {
      app.render();
      host?.postMessage(app.view.toDataURL());
    }
  });
  host?.postMessage("ready");
}

window.addEventListener("error", event => host?.postMessage("error:" + event.message));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    reactions.reset();
    details.reset();
    expressions.reset();
    rpmStar.reset();
  }
});
start().catch(error => {
  console.error(error);
  host?.postMessage("error:" + (error.stack || error.message));
});
