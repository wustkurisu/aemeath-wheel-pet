(() => {
  "use strict";

  const regions = [
    { x: 95, y: 225, spreadX: 11, spreadY: 35, entryX: -12, entryY: 6, weight: 4 },
    { x: 409, y: 217, spreadX: 11, spreadY: 38, entryX: 12, entryY: 6, weight: 4 },
    { x: 255, y: 32, spreadX: 29, spreadY: 2, entryX: 0, entryY: -6, weight: 3 }
  ];
  const perch = { x: 402, y: 382, entryX: 43, entryY: -46 };
  const specks = [
    { x: -.9, y: -.75, color: 0x9df4f1, size: 2 },
    { x: -.93, y: .43, color: 0xeec689, size: 3 },
    { x: .4, y: -.9, color: 0xeec689, size: 2 },
    { x: 1, y: -.25, color: 0x9df4f1, size: 3 },
    { x: .73, y: .66, color: 0x9df4f1, size: 2 }
  ];
  const arriveSeconds = .32;
  const visitArrivalSeconds = .6;
  const vanishSeconds = .27;
  const maxStep = .1;
  const idleMotion = Object.freeze({ brake: 0, upshift: 0, coast: 0, sleepy: false });

  function loadArt() {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("无法加载飞行像素小爱素材"));
      image.src = "Art/aemeath-pixel-companion.png";
    });
  }

  function seededRandom() {
    let seed = 97;
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function nextRegion(previous, random) {
    const weight = regions.reduce((sum, region, index) => index === previous ? sum : sum + region.weight, 0);
    let remaining = weight * random();
    for (const [index, region] of regions.entries()) {
      if (index === previous) continue;
      remaining -= region.weight;
      if (remaining < 0) return index;
    }
    return (previous + 1) % regions.length;
  }

  function ease(t) {
    return t * t * (3 - 2 * t);
  }

  window.makePixelCompanion = async function makePixelCompanion({ preview = false } = {}) {
    const art = await loadArt().catch(() => defaultArt.mascot());
    const texture = PIXI.Texture.from(art);
    texture.baseTexture.scaleMode = PIXI.SCALE_MODES.NEAREST;
    const sprite = new PIXI.Sprite(texture);
    sprite.anchor.set(.5);
    sprite.roundPixels = true;
    const longest = Math.max(art.width, art.height);
    const scale = longest <= 46 ? Math.floor(46 / longest) : 46 / longest;
    sprite.scale.set(scale);

    const holder = new PIXI.Container();
    const particles = specks.map(speck => {
      const graphic = new PIXI.Graphics();
      graphic.beginFill(speck.color);
      graphic.drawRect(0, 0, speck.size, speck.size);
      graphic.endFill();
      holder.addChild(graphic);
      return graphic;
    });
    const bubble = new PIXI.Graphics();
    bubble.lineStyle(1, 0xe4ccff, .8).beginFill(0xc4adfd, .42).drawCircle(0, 0, 4.6).endFill();
    bubble.beginFill(0xfcf4ff, .75).drawCircle(-1, -1.2, 1.2).endFill();
    holder.addChild(bubble);
    holder.addChild(sprite);

    let random;
    let slot;
    let phase;
    let elapsed;
    let duration;
    let spot;
    let hoverSeed;
    let visitRequested;
    let atPerch;
    let departure;

    function enter() {
      atPerch = visitRequested;
      if (atPerch) {
        spot = perch;
      } else {
        slot = nextRegion(slot, random);
        const region = regions[slot];
        spot = {
          x: region.x + region.spreadX * (2 * random() - 1),
          y: region.y + region.spreadY * (2 * random() - 1)
        };
      }
      hoverSeed = random() * 2 * Math.PI;
      phase = "arrive";
      duration = atPerch ? visitArrivalSeconds : arriveSeconds;
      departure = null;
    }

    function nextPhase() {
      if (phase === "arrive") {
        phase = "hover";
        duration = atPerch ? Infinity : 1.35 + random() * 1.55;
      } else if (phase === "hover") {
        phase = "vanish";
        duration = vanishSeconds;
      } else if (phase === "vanish" && atPerch === visitRequested) {
        phase = "wait";
        duration = .7 + random() * .85;
      } else {
        enter();
      }
    }

    function draw(motion = idleMotion) {
      const region = atPerch ? perch : regions[slot];
      const progress = elapsed / duration;
      const turn = phase === "arrive" || phase === "vanish";
      let x = spot.x;
      let y = spot.y;
      let alpha = 1;
      let tilt = 0;
      if (phase === "arrive") {
        const remaining = 1 - ease(progress);
        x += region.entryX * remaining;
        y += region.entryY * remaining;
        alpha = 1 - remaining;
        tilt = -.31 * (Math.sign(region.entryX) || 1) * remaining;
      } else if (phase === "hover") {
        const strength = Math.min(elapsed / .2, (duration - elapsed) / .2, 1);
        const amplitude = atPerch ? .55 : 1;
        x += Math.sin(elapsed * 2 + hoverSeed) * 2.1 * strength * amplitude;
        y += Math.sin(elapsed * 5 + hoverSeed) * 3.4 * strength * amplitude;
        if (motion.brake > .01) {
          y += 8 * motion.brake;
          tilt = .32 * motion.brake;
        } else if (motion.upshift > .01) {
          y -= 11 * motion.upshift;
          tilt = -.14 * motion.upshift;
        } else {
          x += 8 * motion.coast * Math.sin(elapsed * 3.5 + hoverSeed);
          tilt = .17 * motion.coast * Math.cos(elapsed * 3.5 + hoverSeed);
        }
      } else if (phase === "vanish") {
        const drift = ease(progress);
        x = (departure?.x ?? x) + region.entryX * .42 * drift;
        y = (departure?.y ?? y) - 5 * drift;
        alpha = (departure?.alpha ?? 1) * (1 - drift);
      } else {
        alpha = 0;
      }
      sprite.visible = alpha > 0;
      sprite.alpha = alpha;
      sprite.rotation = tilt;
      sprite.position.set(Math.round(x), Math.round(y));
      bubble.visible = phase === "hover" && motion.sleepy;
      if (bubble.visible) {
        const drift = (elapsed / 1.18) % 1;
        bubble.position.set(x + 15 + 7 * drift, y - 13 - 13 * drift);
        bubble.scale.set(.55 + drift * .58);
        bubble.alpha = Math.sin(Math.PI * drift) * .85;
      }

      const burst = turn ? Math.sin(progress * Math.PI) * .7 : 0;
      const spread = phase === "arrive" ? 27 - progress * 11 : 16 + progress * 11;
      for (const [index, particle] of particles.entries()) {
        const speck = specks[index];
        particle.visible = burst > .03;
        particle.alpha = burst;
        particle.position.set(Math.round(spot.x + speck.x * spread), Math.round(spot.y + speck.y * spread));
      }
    }

    function reset() {
      random = preview ? seededRandom() : Math.random;
      elapsed = 0;
      slot = -1;
      visitRequested = false;
      atPerch = false;
      departure = null;
      if (preview) {
        slot = 0;
        spot = { x: regions[0].x, y: regions[0].y };
        hoverSeed = 0;
        phase = "hover";
        duration = 2.1;
      } else {
        enter();
      }
      draw();
    }

    reset();
    return {
      holder,
      reset,
      get perched() { return atPerch && sprite.alpha > .55; },
      update(dt, visiting = false, motion = idleMotion) {
        if (visiting !== visitRequested) {
          visitRequested = visiting;
          if (atPerch !== visitRequested && phase === "wait") {
            elapsed = 0;
            enter();
          } else if (atPerch !== visitRequested && phase !== "vanish") {
            departure = { x: sprite.x, y: sprite.y, alpha: sprite.alpha };
            elapsed = 0;
            phase = "vanish";
            duration = vanishSeconds;
          }
        }
        elapsed += Math.max(0, Math.min(maxStep, Number(dt) || 0));
        if (elapsed >= duration) {
          elapsed -= duration;
          nextPhase();
        }
        draw(motion);
      }
    };
  };
})();
