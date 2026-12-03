import { EventBus } from './core/events.js';
import { GameLoop } from './core/loop.js';
import { StateMachine, STATES } from './core/state-machine.js';
import { Renderer } from './engine/renderer.js';
import { Camera } from './engine/camera.js';
import { Input } from './engine/input.js';
import { loadContent, ContentError } from './content/index.js';
import { registerSystems } from './game/index.js';
import { registerScreens } from './ui/screens.js';

function reportFatal(err, renderer) {
  const lines = err instanceof ContentError
    ? [err.message, ...err.errors.map((e) => ` • ${e}`)]
    : ['Ошибка запуска', String(err)];
  console.error(`[content]\n${lines.join('\n')}`);
  renderer.beginFrame();
  lines.slice(0, 12).forEach((l, i) =>
    renderer.text(l, 16, 30 + i * 22, { size: 14, color: i === 0 ? '#ff6b6b' : '#ffb3b3' }));
}

function boot() {
  const canvas = document.getElementById('game');
  const renderer = new Renderer(canvas);
  renderer.resize();

  let content;
  try { content = loadContent(); }
  catch (e) { reportFatal(e, renderer); return; }

  const bus = new EventBus();
  const sm = new StateMachine(bus, STATES.MENU);
  const camera = new Camera();
  const input = new Input(canvas);

  renderer.onResize = (w, h) => { camera.setViewport(w, h); };
  renderer.resize();

  // main.js только соединяет события. Подписка идёт до registerSystems,
  // чтобы получить и начальный 'camera:target' от игрока.
  bus.on('camera:target', ({ x, y, world }) => camera.follow(x, y, world));
  bus.on('ui:start', () => sm.go(STATES.SURFACE));

  registerSystems({ bus, content });
  registerScreens({ bus, content });

  const loop = new GameLoop({
    update(dt) {
      const snapshot = input.read();
      if (snapshot.debugPressed) bus.emit('debug:toggleCollisions');
      bus.emit('tick', { dt, state: sm.current, input: snapshot });
    },
    render() {
      renderer.beginFrame();
      renderer.beginWorld(camera);
      bus.emit('render:world', { r: renderer, state: sm.current, camera });
      renderer.endWorld();
      bus.emit('render:ui', { r: renderer, state: sm.current });
      input.renderOverlay(renderer);
    },
  });

  // В WebView при сворачивании приложения цикл должен останавливаться.
  document.addEventListener('visibilitychange', () => (document.hidden ? loop.stop() : loop.start()));
  loop.start();
}

boot();
