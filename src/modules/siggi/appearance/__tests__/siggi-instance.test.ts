import {
  BoxGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Material,
} from 'three';

import type { Equipped } from '@/data/siggi-cosmetics';
import { applyEquipped, prepareInstance } from '../siggi-instance';

// clone(true) shares materials; one figure's shirt must not repaint others.

const BASE: Equipped = {
  hat: null,
  glasses: null,
  horns: null,
  hair: 'hair-default',
  shoulders: null,
  shirt: 'shirt-plain',
};

/** Torso with the `shirt` material, head with an unmutated one, one accessory. */
function buildTemplate(): Group {
  const root = new Group();

  const torso = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ name: 'shirt' }));
  torso.name = 'torso';
  root.add(torso);

  const head = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ name: 'skin' }));
  head.name = 'head';
  root.add(head);

  const hat = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ name: 'felt' }));
  hat.name = 'acc_hat_top';
  root.add(hat);

  return root;
}

function materialOf(scene: Group, nodeName: string): Material {
  const mesh = scene.getObjectByName(nodeName) as Mesh;
  return mesh.material as Material;
}

function colorHexOf(scene: Group, nodeName: string): number {
  return (materialOf(scene, nodeName) as MeshStandardMaterial).color.getHex();
}

describe('prepareInstance', () => {
  it('gives two instances of the same template independent shirt colours', () => {
    const template = buildTemplate();

    const uni = prepareInstance(template.clone(true) as Group, { ...BASE, shirt: 'shirt-uni' });
    const siggi = prepareInstance(template.clone(true) as Group, { ...BASE, shirt: 'shirt-siggi' });

    expect(colorHexOf(uni, 'torso')).not.toBe(colorHexOf(siggi, 'torso'));
  });

  it('leaves the template untouched when an instance equips a shirt', () => {
    const template = buildTemplate();
    const before = (materialOf(template, 'torso') as MeshStandardMaterial).color.getHex();

    prepareInstance(template.clone(true) as Group, { ...BASE, shirt: 'shirt-uni' });

    expect((materialOf(template, 'torso') as MeshStandardMaterial).color.getHex()).toBe(before);
  });

  it('keeps sharing every material it does not mutate', () => {
    const template = buildTemplate();

    const instance = prepareInstance(template.clone(true) as Group, BASE);

    expect(materialOf(instance, 'head')).toBe(materialOf(template, 'head'));
    expect(materialOf(instance, 'torso')).not.toBe(materialOf(template, 'torso'));
  });

  it('paints every silhouette mesh with one shared unlit material', () => {
    const a = prepareInstance(buildTemplate(), { ...BASE, hat: 'hat-top' }, 'silhouette');
    const b = prepareInstance(buildTemplate(), { ...BASE, shirt: 'shirt-uni' }, 'silhouette');

    expect(materialOf(a, 'torso')).toBe(materialOf(a, 'head'));
    expect(materialOf(b, 'torso')).toBe(materialOf(a, 'torso'));
  });

  it('skips the per-instance shirt clone for a silhouette and never repaints the shared one', () => {
    const template = buildTemplate();
    const shared = materialOf(template, 'torso') as MeshStandardMaterial;
    const before = shared.color.getHex();
    const clone = jest.spyOn(shared, 'clone');

    prepareInstance(template.clone(true) as Group, { ...BASE, shirt: 'shirt-uni' }, 'silhouette');

    expect(clone).not.toHaveBeenCalled();
    expect(shared.color.getHex()).toBe(before);
  });

  it('keeps accessory visibility intact in a silhouette', () => {
    const worn = prepareInstance(buildTemplate(), { ...BASE, hat: 'hat-top' }, 'silhouette');
    const bare = prepareInstance(buildTemplate(), BASE, 'silhouette');

    expect(worn.getObjectByName('acc_hat_top')?.visible).toBe(true);
    expect(bare.getObjectByName('acc_hat_top')?.visible).toBe(false);
  });
});

describe('applyEquipped', () => {
  it('toggles accessory nodes by the equipped item', () => {
    const scene = buildTemplate();

    applyEquipped(scene, { ...BASE, hat: 'hat-top' });
    expect(scene.getObjectByName('acc_hat_top')?.visible).toBe(true);

    applyEquipped(scene, { ...BASE, hat: null });
    expect(scene.getObjectByName('acc_hat_top')?.visible).toBe(false);
  });
});
