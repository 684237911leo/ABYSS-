export class Camera {
  constructor() {
    this.x = 0; this.y = 0; this.w = 0; this.h = 0;
    this.target = { x: 0, y: 0 };
    this.world = { width: 0, height: 0 };
  }

  setViewport(w, h) {
    this.w = w; this.h = h;
    this.follow(this.target.x, this.target.y, this.world);
  }

  follow(cx, cy, world) {
    this.target = { x: cx, y: cy };
    this.world = world;
    this.x = this.clampAxis(cx - this.w / 2, world.width, this.w);
    this.y = this.clampAxis(cy - this.h / 2, world.height, this.h);
  }

  clampAxis(v, worldSize, viewSize) {
    if (worldSize <= viewSize) return (worldSize - viewSize) / 2;
    return Math.max(0, Math.min(v, worldSize - viewSize));
  }
}
