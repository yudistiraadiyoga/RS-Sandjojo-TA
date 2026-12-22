/**
 * Camera moves between two views. The camera travels on an arc around its target instead of a
 * straight line, which would cut across the building or spin when it passes overhead.
 */

import * as THREE from 'three';

const cubic = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

const spherical = new THREE.Spherical();
const offset = new THREE.Vector3();

/** @typedef {{ pos: THREE.Vector3, target: THREE.Vector3, shift: number }} View */

export class CameraTravel {
  /**
   * @param {THREE.PerspectiveCamera} camera
   * @param {import('three/addons/controls/OrbitControls.js').OrbitControls} controls
   * @param {(shift: number) => void} setShift moves the picture sideways, as a share of its width
   */
  constructor(camera, controls, setShift) {
    this.camera = camera;
    this.controls = controls;
    this.setShift = setShift;
    this.shift = 0;
    this.move = null;
  }

  get active() {
    return Boolean(this.move);
  }

  /** Share of the running move that lies behind, 1 when there is none. */
  get progress() {
    return this.move ? this.move.time / this.move.duration : 1;
  }

  /** @returns {View} */
  current() {
    return { pos: this.camera.position.clone(), target: this.controls.target.clone(), shift: this.shift };
  }

  _read({ pos, target, shift }) {
    spherical.setFromVector3(offset.subVectors(pos, target));
    return [target.x, target.y, target.z, Math.log(spherical.radius), spherical.phi, spherical.theta, shift];
  }

  _apply([x, y, z, reach, phi, theta, shift]) {
    const { camera, controls } = this;
    controls.target.set(x, y, z);
    camera.position.setFromSphericalCoords(Math.exp(reach), phi, theta).add(controls.target);
    camera.lookAt(controls.target);
    camera.updateMatrixWorld();
    if (shift === this.shift) return;
    this.shift = shift;
    this.setShift(shift);
  }

  /** @param {View} view */
  jump(view) {
    this.move = null;
    this._apply(this._read(view));
  }

  /**
   * Without a `duration` the move takes as long as its angle needs and hands over the speed of the
   * one it replaces, so changing your mind midway does not jerk. With one it eases in and out evenly.
   * @param {View} view
   */
  go(view, duration) {
    const from = this._read(this.current());
    const to = this._read(view);
    // The short way round.
    to[5] = from[5] + Math.atan2(Math.sin(to[5] - from[5]), Math.cos(to[5] - from[5]));
    const turn = Math.hypot(to[5] - from[5], to[4] - from[4]) + Math.abs(to[3] - from[3]);
    const speed = this.move?.speed ?? from.map(() => 0);
    this.move = {
      from, to, speed,
      start: speed.slice(),
      time: 0,
      even: Boolean(duration),
      duration: duration ?? THREE.MathUtils.clamp(0.75 + turn * 0.36, 0.8, 1.7),
    };
    // Leftover inertia of a drag would fight the move.
    this.controls.enableDamping = false;
    this.controls.update();
    this.controls.enableDamping = true;
    this._apply(from);
  }

  stop() {
    this.move = null;
  }

  step(dt) {
    const { move } = this;
    const { from, to, start, duration } = move;
    move.time = Math.min(move.time + dt, duration);
    const t = move.time / duration;
    // Quintic ease with zero speed and acceleration at the end, plus the speed carried over.
    const done = move.even ? cubic(t) : t * t * t * (t * (6 * t - 15) + 10);
    const carry = move.even ? 0 : (t - 6 * t ** 3 + 8 * t ** 4 - 3 * t ** 5) * duration;
    const next = from.map((a, i) => a + (to[i] - a) * done + start[i] * carry);
    if (dt > 0) move.speed = next.map((v, i) => (v - (move.last ?? from)[i]) / dt);
    move.last = next;
    this._apply(next);
    if (t >= 1) this.move = null;
  }
}
