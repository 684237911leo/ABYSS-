import { describe, it, expect } from 'vitest';
import { loadContent } from '../src/content/index.js';
import { validateCharacter } from '../src/content/character/validate.js';
import { buildDrawList, drawCharacter } from '../src/game/character-model.js';

const content = loadContent();
const { body, gear } = content.character;
const player = content.entities.find((e) => e.role === 'player');

describe('модель персонажа', () => {
  it('базовые данные проходят проверку', () => {
    expect(validateCharacter(body, gear, player.loadout)).toEqual([]);
  });

  it('без экипировки рисуются только части тела', () => {
    expect(buildDrawList(body, gear, {})).toHaveLength(body.parts.length);
  });

  it('надетый предмет добавляет свои слои поверх тела', () => {
    const list = buildDrawList(body, gear, { head: 'iron_helm' });
    expect(list.length).toBe(body.parts.length + 1);
    const helm = list.at(-1);
    const head = body.parts.find((p) => p.id === 'head');
    expect(helm.color).toBe('#b0bec5');
    expect(helm.x).toBe(head.x - 2);
  });

  it('неизвестная часть, неверный слот и отсутствующий предмет дают ошибку', () => {
    const badGear = structuredClone(gear);
    badGear.items[0].layers[0].part = 'tail';
    expect(validateCharacter(body, badGear, {}).join('\n')).toMatch(/нет части «tail»/);

    const errors = validateCharacter(body, gear, { head: 'leather_boots', legs: 'ghost' });
    expect(errors.join('\n')).toMatch(/для слота «feet»/);
    expect(errors.join('\n')).toMatch(/нет предмета «ghost»/);
  });

  it('отрисовка зеркалит модель при развороте', () => {
    const calls = [];
    const r = { rect: (x, y, w, h, color) => calls.push({ x, w, color }) };
    const box = { x: 100, y: 500, w: 28, h: 28 };
    const list = [{ x: 0, y: 0, w: 4, h: 4, color: '#f00' }];
    drawCharacter(r, box, 1, body, list);
    drawCharacter(r, box, -1, body, list);
    // Базовый x = 100 + 14 - width/2. Вправо — базовый x, влево — базовый x + width - 4.
    const base = 100 + 14 - body.width / 2;
    expect(calls[0].x).toBe(base);
    expect(calls[1].x).toBe(base + body.width - 4);
  });
});
