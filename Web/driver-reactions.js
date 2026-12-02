"use strict";

class DriverReactions {
  constructor(random = Math.random) {
    this.random = random;
    this.reset();
  }

  reset() {
    this.time = 0;
    this.fullThrottleTime = 0;
    this.focus = 0;
    this.brakeRiseTime = Infinity;
    this.brakeAt = -Infinity;
    this.previousBrake = null;
    this.nod = 0;
    this.rebound = 0;
    this.lastUpshift = -Infinity;
    this.smileAt = -Infinity;
    this.smile = 0;
    this.idleTime = 0;
    this.nextVisit = 15 + 4 * this.random();
    this.visitAt = -Infinity;
    this.visiting = false;
    this.visitLook = 0;
  }

  shift(direction) {
    this.endVisit();
    if (direction < 0) {
      this.lastUpshift = -Infinity;
    } else if (direction > 0) {
      if (this.time - this.lastUpshift <= 1.15) {
        this.smileAt = this.time;
        this.lastUpshift = -Infinity;
      } else {
        this.lastUpshift = this.time;
      }
    }
  }

  update(frame, dt) {
    this.time += dt;
    this.updateThrottle(frame.gas || 0, frame.brake || 0, dt);
    this.updateBrake(frame.brake || 0, dt);
    this.smile = DriverReactions.pulse(this.time - this.smileAt, .13, .5) * (1 - this.nod);
    this.updateVisit(frame, dt);
  }

  updateThrottle(gas, brake, dt) {
    const engaged = this.fullThrottleTime >= 3;
    // Keep a small release margin so pedal noise near full travel cannot flicker the face.
    this.fullThrottleTime = brake < .15 && gas >= (engaged ? .9 : .95)
      ? Math.min(3, this.fullThrottleTime + dt) : 0;
    const target = Number(this.fullThrottleTime >= 3);
    this.focus += (target - this.focus) * (1 - Math.exp(-(target ? 9 : 7) * dt));
    if (Math.abs(target - this.focus) < .01) this.focus = target;
  }

  updateBrake(brake, dt) {
    if (brake <= .25) {
      this.brakeRiseTime = 0;
    } else {
      this.brakeRiseTime += dt;
      if (brake >= .8) {
        const sudden = this.previousBrake !== null && brake - this.previousBrake >= .32;
        if ((this.brakeRiseTime <= .22 || sudden) && this.brakeAge >= .45) this.brakeAt = this.time;
        this.brakeRiseTime = Infinity;
      }
    }
    this.previousBrake = brake;
    const age = this.brakeAge;
    this.nod = DriverReactions.pulse(age, .1, .26);
    this.rebound = DriverReactions.pulse(age - .21, .1, .23);
  }

  get brakeAge() { return this.time - this.brakeAt; }

  endVisit() {
    if (this.idleTime > 0) this.nextVisit = 15 + 4 * this.random();
    this.idleTime = 0;
    this.visitAt = -Infinity;
  }

  updateVisit(frame, dt) {
    const quiet = (frame.gas || 0) < .04 && (frame.brake || 0) < .04
      && Math.abs(frame.steeringDegrees || 0) <= 4 && !frame.shiftUp && !frame.shiftDown
      && (frame.speedKmh ?? 0) < 4;
    if (quiet) {
      this.idleTime += dt;
      if (this.idleTime >= this.nextVisit) {
        this.visitAt = this.time;
        this.nextVisit = this.idleTime + 20 + 14 * this.random();
      }
    } else {
      this.endVisit();
    }
    const age = this.time - this.visitAt;
    this.visiting = age < 2.55;
    const target = this.visiting ? DriverReactions.pulse(age - .65, .3, 1.58) : 0;
    this.visitLook += (target - this.visitLook) * (1 - Math.exp(-22 * dt));
    if (Math.abs(target - this.visitLook) < .005) this.visitLook = target;
  }

  static pulse(age, attack, release) {
    const t = Math.max(0, Math.min(1, age / attack, (attack + release - age) / release));
    return t * t * (3 - 2 * t);
  }
}
