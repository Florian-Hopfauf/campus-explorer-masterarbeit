import { renderAndSnapshot } from '@/modules/siggi/appearance/snapshot';

function fakeRenderer() {
  const calls: string[] = [];
  return {
    calls,
    renderer: {
      render: jest.fn(() => calls.push('render')),
      getContext: jest.fn(() => ({ id: 'ctx' })),
    },
  };
}

test('renders the scene right before reading the framebuffer', async () => {
  const { calls, renderer } = fakeRenderer();
  const snap = jest.fn(async () => {
    calls.push('snap');
    return { uri: 'file://siggi.png', localUri: 'file://siggi.png', width: 1, height: 1 };
  });
  const uri = await renderAndSnapshot(renderer as any, {} as any, {} as any, snap as any);
  expect(uri).toBe('file://siggi.png');
  expect(calls).toEqual(['render', 'snap']);
  expect(snap).toHaveBeenCalledWith({ id: 'ctx' }, { format: 'png' });
});

test('returns null for a non-string uri (web Blob)', async () => {
  const { renderer } = fakeRenderer();
  const snap = jest.fn(async () => ({ uri: null, localUri: '', width: 0, height: 0 }));
  expect(await renderAndSnapshot(renderer as any, {} as any, {} as any, snap as any)).toBeNull();
});

test('returns null instead of throwing when the snapshot fails', async () => {
  const { renderer } = fakeRenderer();
  const snap = jest.fn(async () => {
    throw new Error('gl lost');
  });
  expect(await renderAndSnapshot(renderer as any, {} as any, {} as any, snap as any)).toBeNull();
});
