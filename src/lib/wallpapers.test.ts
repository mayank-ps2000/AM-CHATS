import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWallpaperCss,
  getEffectiveWallpaperConfig,
  sanitizeAngle,
  sanitizeHexColor,
} from './wallpapers.ts';

test('sanitizeHexColor accepts strict 6-digit hex and rejects invalid input', () => {
  assert.equal(sanitizeHexColor('#00E5B0', '#000000'), '#00E5B0');
  assert.equal(sanitizeHexColor('red; background:url(x)', '#112233'), '#112233');
  assert.equal(sanitizeHexColor('#123', '#112233'), '#112233');
});

test('sanitizeAngle normalizes numeric degrees safely', () => {
  assert.equal(sanitizeAngle(135), 135);
  assert.equal(sanitizeAngle(-45), 315);
  assert.equal(sanitizeAngle(400), 40);
  assert.equal(sanitizeAngle(Number.NaN, 120), 120);
});

test('getEffectiveWallpaperConfig prefers per-chat override then default', () => {
  const map = {
    default: { presetId: 'nebula-emerald' as const },
    chat_1: { presetId: 'plasma-violet' as const },
    chat_2: { presetId: 'default' as const },
  };
  assert.equal(getEffectiveWallpaperConfig(map, 'chat_1')?.presetId, 'plasma-violet');
  assert.equal(getEffectiveWallpaperConfig(map, 'chat_2')?.presetId, 'nebula-emerald');
  assert.equal(getEffectiveWallpaperConfig({}, 'chat_1'), null);
});

test('buildWallpaperCss builds futuristic preset and custom gradients safely', () => {
  assert.equal(buildWallpaperCss({ presetId: 'default' }), undefined);

  const presetCss = buildWallpaperCss({ presetId: 'cyber-horizon' });
  assert.ok(presetCss?.backgroundImage.includes('linear-gradient(135deg'));
  assert.ok(presetCss?.backgroundImage.includes('radial-gradient'));

  const customCss = buildWallpaperCss({
    presetId: 'custom',
    customColorA: '#101820',
    customColorB: '#00A884',
    angleDeg: 180,
    showGrid: false,
  });
  assert.equal(customCss?.backgroundImage, 'linear-gradient(180deg, #101820 0%, #00A884 100%)');
});
