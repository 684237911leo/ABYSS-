// Картинки частей тела. Ключ — имя части из body.json ("image").
import head from './parts/head.png';
import torso from './parts/torso.png';
import upperArm from './parts/upper_arm.png';
import forearm from './parts/forearm.png';
import hand from './parts/hand.png';
import pelvis from './parts/pelvis.png';
import thigh from './parts/thigh.png';
import shin from './parts/shin.png';
import foot from './parts/foot.png';

export const PART_IMAGE_URLS = Object.freeze({
  head, torso, upper_arm: upperArm, forearm, hand, pelvis, thigh, shin, foot,
});

const cache = new Map();

// Один раз создаёт Image для части; пока не загрузилась, рисуется запасной прямоугольник.
export function partImage(name) {
  if (!PART_IMAGE_URLS[name]) return null;
  if (!cache.has(name)) {
    const img = new Image();
    img.src = PART_IMAGE_URLS[name];
    cache.set(name, img);
  }
  return cache.get(name);
}
