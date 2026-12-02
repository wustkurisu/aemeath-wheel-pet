"use strict";

class DriverDetails {
  constructor() { this.reset(); }

  reset() {
    this.time = 0;
    this.events = Object.create(null);
    this.previous = null;
    this.rpmReady = false;
    this.inRed = false;
    this.cornerTime = 0;
    this.centerTime = 0;
    this.cornerArmed = false;
    this.lastBend = 0;
    this.lastBendAt = -Infinity;
    this.reversalSide = 0;
    this.centerReturnArmed = false;
    this.rest = 0;
    this.hardGas = 0;
    this.releaseArmed = false;
    this.wasPerched = false;
    this.groundSeen = false;
    this.unloadedTime = 0;
    this.airborne = false;
    this.lift = 0;
  }

  trigger(event, cooldown = 1) {
    if (this.age(event) >= cooldown) this.events[event] = this.time;
  }

  age(event) { return this.time - (this.events[event] ?? -Infinity); }

  pulse(event, attack = .13, release = .44) {
    return DriverReactions.pulse(this.age(event), attack, release);
  }

  update(frame, dt, perched) {
    this.time += dt;
    this.updateEngine(frame);
    this.updateJump(frame, dt);
    if (perched && !this.wasPerched) this.trigger("heart", 2);
    this.wasPerched = perched;

    if (!frame.connected) {
      this.previous = null;
      this.cornerTime = this.centerTime = this.rest = this.hardGas = 0;
      this.cornerArmed = this.releaseArmed = false;
      this.centerReturnArmed = false;
      this.lastBendAt = -Infinity;
      return;
    }
    const gas = frame.gas || 0;
    const brake = frame.brake || 0;
    const degrees = frame.steeringDegrees || 0;
    const lock = Math.abs(frame.steering || 0) >= .96;
    const both = gas > .32 && brake > .32;
    const quiet = gas < .045 && brake < .045 && Math.abs(degrees) < 4
      && !frame.shiftUp && !frame.shiftDown && (frame.speedKmh ?? 0) < 4;
    const previous = this.previous;
    this.previous = { gas, lock, both };
    if (quiet) this.rest = Math.min(35, this.rest + dt);
    else {
      if (this.rest >= 27) this.trigger("wake", 4);
      this.rest = 0;
    }
    if (!previous) return;

    if (perched && gas >= .065 && previous.gas < .065 && brake < .1) this.trigger("flag", 2);
    else if (gas >= .24 && previous.gas < .09 && brake < .1) this.trigger("launch", 2);
    if (both && !previous.both) this.trigger("confused", 4);
    if (lock && !previous.lock) this.trigger("lock", 1.5);

    this.updateCorner(degrees, dt);
    if (gas >= .7 && brake < .12) {
      this.hardGas += dt;
      if (this.hardGas > 1.6) this.releaseArmed = true;
    } else {
      this.hardGas = 0;
      if (brake >= .12) this.releaseArmed = false;
      if (gas < .09 && this.releaseArmed) {
        this.trigger("sigh", 3);
        this.releaseArmed = false;
      }
    }
  }

  updateCorner(degrees, dt) {
    if (Math.abs(degrees) >= 28) this.centerReturnArmed = true;
    if (Math.abs(degrees) <= 5 && this.centerReturnArmed) {
      this.centerReturnArmed = false;
      this.trigger("centerMark", .65);
    }
    if (Math.abs(degrees) >= 52) {
      this.cornerTime += dt;
      if (this.cornerTime >= .3) this.cornerArmed = true;
    } else {
      this.cornerTime = 0;
    }
    this.centerTime = Math.abs(degrees) < 7 && this.cornerArmed ? this.centerTime + dt : 0;
    if (this.centerTime >= .12) {
      this.trigger("exit", 2);
      this.cornerArmed = false;
    }
    if (Math.abs(degrees) < 28) return;
    const side = Math.sign(degrees);
    if (side !== this.lastBend && this.time - this.lastBendAt < .48) {
      this.trigger("reverse", 1);
      this.reversalSide = side;
    }
    this.lastBend = side;
    this.lastBendAt = this.time;
  }

  updateEngine(frame) {
    const valid = Number.isFinite(frame.engineRpm) && frame.engineMaxRpm > 0;
    if (valid && !this.rpmReady) this.trigger("sync", 4);
    this.rpmReady = valid;
    const ratio = valid ? frame.engineRpm / frame.engineMaxRpm : 0;
    if (!this.inRed && ratio >= .93) {
      this.trigger("red", 2.5);
      this.inRed = true;
    } else if (ratio < .86) {
      this.inRed = false;
    }
    if (frame.shiftUp || ratio < .86) delete this.events.red;
  }

  updateJump(frame, dt) {
    if ((frame.speedKmh ?? 0) >= 26 && typeof frame.wheelsUnloaded === "boolean") {
      if (!frame.wheelsUnloaded) {
        if (this.airborne) this.trigger("land", .65);
        this.groundSeen = true;
        this.airborne = false;
        this.unloadedTime = 0;
      } else if (this.groundSeen) {
        this.unloadedTime += dt;
        this.airborne = this.unloadedTime >= .14 && this.unloadedTime < 2.6;
      }
    } else {
      this.airborne = this.groundSeen = false;
      this.unloadedTime = 0;
    }
    this.lift += (Number(this.airborne) - this.lift) * (1 - Math.exp(-14 * dt));
    if (this.lift < .005) this.lift = 0;
  }

  get drowsy() { return Math.min(.20, Math.max(0, this.rest - 27) * .06); }
}
