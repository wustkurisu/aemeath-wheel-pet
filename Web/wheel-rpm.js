"use strict";

class WheelRpmStar {
  constructor() { this.reset(); }

  reset() {
    this.active = false;
    this.red = false;
    this.phase = 0;
    this.color = 0xc3a0f6;
    this.light = 1;
    this.glow = 0;
  }

  update(current, maximum, dt) {
    if (!Number.isFinite(current) || current < 0 || !Number.isFinite(maximum) || maximum <= 0) {
      this.reset();
      return;
    }
    const ratio = current / maximum;
    this.active = true;
    this.red = ratio >= (this.red ? .90 : .93);
    if (this.red) {
      this.phase = (this.phase + dt * 2.7) % 1;
      const bright = this.phase < .48;
      this.color = bright ? 0xffd9ee : 0xe44881;
      this.light = bright ? 1 : .42;
      this.glow = bright ? .66 : .10;
    } else {
      this.phase = 0;
      this.color = ratio >= .85 ? 0xffa47e : ratio >= .69 ? 0xffd487 : 0xa0f0dc;
      this.light = .62 + Math.min(ratio, 1) * .38;
      this.glow = Math.min(ratio, 1) * .19;
    }
  }
}
