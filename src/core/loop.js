// Фиксированный шаг обновления + рендер раз в кадр.
export class GameLoop {
  constructor({ step = 1 / 60, maxFrame = 0.25, update, render }) {
    this.step = step;
    this.maxFrame = maxFrame; // защита от "спирали смерти" после паузы
    this.update = update;
    this.render = render;
    this.running = false;
    this.acc = 0;
    this.last = 0;
    this.raf = 0;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.acc = 0;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  frame = (now) => {
    if (!this.running) return;
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > this.maxFrame) dt = this.maxFrame;
    this.acc += dt;
    while (this.acc >= this.step) {
      this.update(this.step);
      this.acc -= this.step;
    }
    this.render(this.acc / this.step); // alpha для будущей интерполяции
    this.raf = requestAnimationFrame(this.frame);
  };
}
