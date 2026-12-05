import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CAMERA_PRESETS,
  DEFAULT_CAR_MODELS,
  HYUNDAI_PAINTS,
  getCar3DSpec,
  getPaintOption,
  getWheelPositions,
} from './car3dSpecs.ts';

test('maps core Hyundai models to distinct body archetypes', () => {
  const alcazar = getCar3DSpec('Hyundai Alcazar');
  const creta = getCar3DSpec('Hyundai Creta');
  const i20 = getCar3DSpec('Hyundai i20');
  const aura = getCar3DSpec('Hyundai Aura');

  assert.equal(alcazar.bodyStyle, 'suv-3row');
  assert.equal(creta.bodyStyle, 'suv-compact');
  assert.equal(i20.bodyStyle, 'hatchback');
  assert.equal(aura.bodyStyle, 'sedan');
  assert.ok(alcazar.length > creta.length);
  assert.ok(creta.groundClearance > i20.groundClearance);
  assert.ok(aura.trunkLengthRatio > i20.trunkLengthRatio);
});

test('maps custom Hyundai models cleanly without crashing', () => {
  const verna = getCar3DSpec('Hyundai Verna');
  const tucson = getCar3DSpec('Tucson AWD');
  assert.equal(verna.bodyStyle, 'sedan');
  assert.equal(tucson.bodyStyle, 'suv-3row');
});

test('computes four grounded wheel coordinates at wheelRadius height', () => {
  for (const spec of DEFAULT_CAR_MODELS) {
    const wheels = getWheelPositions(spec);
    assert.equal(wheels.length, 4);
    for (const [x, y, z] of wheels) {
      assert.equal(y, spec.wheelRadius);
      assert.ok(Math.abs(x) > 0.5 && Math.abs(x) < spec.width / 2);
      assert.ok(Math.abs(z) > 0.8 && Math.abs(z) < spec.length / 2);
    }
  }
});

test('provides valid paint options and camera presets', () => {
  assert.ok(HYUNDAI_PAINTS.length >= 4);
  assert.equal(getPaintOption('non-existent').id, HYUNDAI_PAINTS[0].id);
  assert.equal(CAMERA_PRESETS.length, 4);
});
