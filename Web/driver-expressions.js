"use strict";

// Earlier cues take priority. Short physical reactions can interrupt playful ones.
const driverFaceCues = [
  { name: "brake", source: "brake", timing: [.035, .10, .22], eyes: -1.25, gazeY: -.18, mouth: -.23, pitch: -2 },
  { name: "land", source: "details", timing: [.055, .04, .31], eyes: -.94, mouth: .39, pitch: -3 },
  { name: "reverse", source: "details", timing: [.08, .05, .39], eyes: .20, gazeX: .56, mouth: .29, roll: -3 },
  { name: "jab", timing: [.08, .07, .36], eyes: .24, gazeY: .18, mouth: .38, pitch: 3 },
  { name: "reverseGear", timing: [.15, .18, .48], eyes: .09, gazeX: .77, split: -.25, mouth: -.22, roll: 4 },
  { name: "neutralGear", timing: [.13, .12, .33], gazeY: -.65, mouth: -.21, pitch: -4 },
  { name: "downshift", timing: [.07, .07, .29], eyes: -.20, split: .14, gazeY: -.31, mouth: .21, pitch: -2 },
  { name: "upshift", timing: [.08, .09, .35], eyes: .14, gazeY: .24, smile: .65, mouth: .13 },
  { name: "red", source: "details", timing: [.10, .07, .42], eyes: .13, gazeY: -.35, mouth: -.23, pitch: -2 },
  { name: "lock", source: "details", timing: [.10, .12, .45], eyes: -.25, split: -.32, gazeX: .27, mouth: .13 },
  { name: "brakeRelease", timing: [.13, .13, .48], eyes: -.16, smile: .44, mouth: .28, pitch: 2 },
  { name: "softBrake", timing: [.15, .20, .45], eyes: -.22, gazeY: -.30, mouth: -.19, pitch: -2 },
  { name: "sigh", source: "details", timing: [.16, .18, .44], eyes: -.42, gazeY: .13, mouth: .35, pitch: 3 },
  { name: "exit", source: "details", timing: [.09, .07, .39], eyes: -.48, split: .60, smile: .79, roll: 3 },
  { name: "corner", timing: [.16, .30, .46], eyes: -.12, gazeX: .36, mouth: -.19, pitch: -1, roll: 2 },
  { name: "speedSmile", timing: [.18, .28, .57], eyes: .19, gazeY: .14, smile: .63, mouth: .13 },
  { name: "wake", source: "details", timing: [.07, .24, .54], eyes: .21, mouth: .29, pitch: 3, doubleBlink: true },
  { name: "poke", source: "details", timing: [.08, .11, .40], eyes: -.48, split: -.60, gazeX: .30, smile: .82, roll: 4 },
  { name: "heart", source: "details", timing: [.16, .27, .58], eyes: -.26, gazeX: .37, gazeY: -.16, smile: .68, mouth: .09, roll: 3 },
  { name: "yawn", timing: [.22, .32, .58], eyes: -.54, smile: -.15, mouth: .69, pitch: 5 }
];

const neutralDriverFace = Object.freeze({ eyes: 0, split: 0, gazeX: 0, gazeY: 0, smile: 0, mouth: 0, pitch: 0, roll: 0 });

function faceEnvelope(age, [attack, hold, release]) {
  const progress = Math.max(0, Math.min(1, age / attack, (attack + hold + release - age) / release));
  return progress * progress * (3 - 2 * progress);
}

class DriverExpressions {
  constructor() { this.reset(); }

  reset() {
    this.time = 0;
    this.events = Object.create(null);
    this.previous = null;
    this.gasRestAt = -Infinity;
    this.hardBrake = false;
    this.softBrakeTime = 0;
    this.cornerTime = 0;
    this.cornerSide = 0;
    this.pose = neutralDriverFace;
  }

  trigger(name, direction = 1, cooldown = 1) {
    if (this.time - (this.events[name]?.time ?? -Infinity) >= cooldown) {
      this.events[name] = { time: this.time, direction };
    }
  }

  shift(direction, gear, changed) {
    if (changed && gear <= 0) this.trigger(gear < 0 ? "reverseGear" : "neutralGear", 1, .48);
    else this.trigger(direction > 0 ? "upshift" : "downshift", 1, .25);
  }

  update(frame, dt, reactions, details) {
    this.time += dt;
    if (frame.connected) {
      const sample = { gas: frame.gas || 0, brake: frame.brake || 0, turn: frame.steering || 0,
        focused: reactions.fullThrottleTime >= 3, idle: reactions.idleTime };
      this.updatePedals(sample, dt);
      this.updateCorner(sample.turn, dt);
      if (this.previous) {
        if (sample.focused && !this.previous.focused) this.trigger("speedSmile", 1, 4);
        if (sample.idle >= 11 && this.previous.idle < 11) this.trigger("yawn", 1, 15);
      }
      this.previous = sample;
    }
    this.pose = this.readPose(frame, reactions, details);
  }

  updatePedals({ gas, brake }, dt) {
    if (gas <= .14) this.gasRestAt = this.time;
    if (this.previous && gas >= .68 && this.previous.gas < .68 && brake < .12
      && this.time - this.gasRestAt <= .24) this.trigger("jab", 1, 1.8);

    if (brake >= .65) this.hardBrake = true;
    if (brake <= .09 && this.hardBrake) {
      this.trigger("brakeRelease", 1, 1.3);
      this.hardBrake = false;
    }
    const softBrake = brake >= .17 && brake <= .48 && gas < .2 && !this.hardBrake;
    const previousTime = this.softBrakeTime;
    this.softBrakeTime = softBrake ? Math.min(1, previousTime + dt) : 0;
    if (previousTime < .38 && this.softBrakeTime >= .38) this.trigger("softBrake", 1, 2);
  }

  updateCorner(turn, dt) {
    if (Math.abs(turn) < .42) {
      this.cornerTime = 0;
      this.cornerSide = 0;
      return;
    }
    const side = Math.sign(turn);
    const previousTime = side === this.cornerSide ? this.cornerTime : 0;
    this.cornerSide = side;
    this.cornerTime = Math.min(1, previousTime + dt);
    if (previousTime < .42 && this.cornerTime >= .42) this.trigger("corner", side, 1.2);
  }

  readPose(frame, reactions, details) {
    for (const cue of driverFaceCues) {
      if (cue.name === "yawn" && reactions.idleTime < 11) continue;
      const event = this.events[cue.name];
      const age = cue.source === "details" ? details.age(cue.name)
        : cue.source === "brake" ? reactions.brakeAge : this.time - (event?.time ?? -Infinity);
      const amount = faceEnvelope(age, cue.timing);
      if (amount <= 0) continue;
      const direction = event?.direction ?? (cue.name === "reverse" ? details.reversalSide
        : cue.name === "lock" ? Math.sign(frame.steering || 0) || 1 : 1);
      const blink = cue.doubleBlink ? Math.max(0, 1 - Math.abs(age - .085) / .061,
        1 - Math.abs(age - .235) / .066) : 0;
      return {
        eyes: amount * (cue.eyes ?? 0) - 1.12 * blink,
        split: amount * direction * (cue.split ?? 0),
        gazeX: amount * direction * (cue.gazeX ?? 0),
        gazeY: amount * (cue.gazeY ?? 0),
        smile: amount * (cue.smile ?? 0),
        mouth: amount * (cue.mouth ?? 0),
        pitch: amount * (cue.pitch ?? 0),
        roll: amount * direction * (cue.roll ?? 0)
      };
    }
    return neutralDriverFace;
  }
}
