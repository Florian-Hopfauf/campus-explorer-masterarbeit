import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { captureRef } from 'react-native-view-shot';

import { PhotoCaptureControls } from '@/modules/ar/photo-capture';

jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(async () => 'file://composed.jpg'),
}));
// jest-expo has no GL context: stand-in that still exposes the snapshot handle.
jest.mock('@/modules/siggi/appearance/siggi-model', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    SiggiModel: ({ snapshotRef, onGlError }: any) => {
      React.useImperativeHandle(snapshotRef, () => ({ takeSnapshot: mockTakeSnapshot }));
      return <View testID="mock-siggi-model" onGlError={onGlError} />;
    },
  };
});
jest.mock('@/modules/siggi/appearance/appearance-store', () => ({
  useAppearance: () => ({ equipped: {} }),
}));
const mockTakeSnapshot = jest.fn(async (): Promise<string | null> => 'file://siggi.png');

beforeEach(() => {
  (captureRef as jest.Mock).mockClear();
  (captureRef as jest.Mock).mockResolvedValue('file://composed.jpg');
  mockTakeSnapshot.mockReset();
  mockTakeSnapshot.mockResolvedValue('file://siggi.png');
});

/** Nothing decodes under jest, so fire onDisplay by hand. */
async function displayComposeBase() {
  await fireEvent(await screen.findByTestId('ar-photo-compose-base'), 'display');
}

async function displayComposeSiggi() {
  await fireEvent(await screen.findByTestId('ar-photo-compose-siggi'), 'display');
}

async function displayCompose() {
  await displayComposeBase();
  await displayComposeSiggi();
}

/** The Pressable's onPress, so a test can call it twice in one act scope
 * (concurrent fireEvent calls corrupt act). BRITTLE: walks React fiber internals. */
function pressHandler(element: unknown): () => void {
  let fiber = (element as { unstable_fiber?: any }).unstable_fiber;
  while (fiber && typeof fiber.memoizedProps?.onPress !== 'function') fiber = fiber.return;
  if (!fiber) throw new Error('no onPress handler found');
  return () => fiber.memoizedProps.onPress({ nativeEvent: {} });
}

async function renderSelfie(overrides: Record<string, unknown> = {}) {
  const props = {
    takePicture: jest.fn(async (): Promise<string | null> => 'file://base.jpg'),
    onSavePhoto: jest.fn(async () => {}),
    onCleanupTemp: jest.fn(async (_uri: string) => {}),
    facing: 'front' as const,
    onToggleFacing: jest.fn(),
    ...overrides,
  };
  const result = await render(<PhotoCaptureControls {...props} />);
  return { props, result };
}

test('back camera shows the shutter and the draggable Siggi too', async () => {
  await renderSelfie({ facing: 'back' });
  expect(screen.getByTestId('ar-switch-camera')).toBeTruthy();
  expect(screen.getByTestId('ar-shutter')).toBeTruthy();
  expect(await screen.findByTestId('ar-selfie-siggi')).toBeTruthy();
});

test('a back-camera photo is composed with the Siggi snapshot', async () => {
  await renderSelfie({ facing: 'back' });
  await fireEvent.press(await screen.findByTestId('ar-shutter'));
  await displayComposeBase();
  expect(captureRef).not.toHaveBeenCalled();
  await displayComposeSiggi();
  await waitFor(() => expect(captureRef).toHaveBeenCalledTimes(1));
  expect(mockTakeSnapshot).toHaveBeenCalledTimes(1);
});

test('flattens only after the base photo is displayed (no black background)', async () => {
  await render(
    <PhotoCaptureControls
      takePicture={jest.fn(async () => 'file://base.jpg')}
      onSavePhoto={jest.fn(async () => {})}
      onCleanupTemp={jest.fn(async () => {})}
      facing="front"
      onToggleFacing={jest.fn()}
    />
  );
  await fireEvent.press(screen.getByTestId('ar-shutter'));
  await displayComposeSiggi();
  expect(captureRef).not.toHaveBeenCalled();
  await displayComposeBase();
  await waitFor(() => expect(captureRef).toHaveBeenCalledTimes(1));
});

test('shutter composites and shows the review with Keep/Discard', async () => {
  const takePicture = jest.fn(async () => 'file://base.jpg');
  const onCleanupTemp = jest.fn(async () => {});
  await render(
    <PhotoCaptureControls
      takePicture={takePicture}
      onSavePhoto={jest.fn(async () => {})}
      onCleanupTemp={onCleanupTemp}
      facing="front"
      onToggleFacing={jest.fn()}
    />
  );
  await fireEvent.press(screen.getByTestId('ar-shutter'));
  await displayCompose();
  await waitFor(() => expect(screen.getByTestId('ar-photo-keep')).toBeTruthy());
  expect(takePicture).toHaveBeenCalled();
  expect(captureRef).toHaveBeenCalled();
  expect(onCleanupTemp).toHaveBeenCalledWith('file://base.jpg'); // base temp cleaned
  expect(screen.getByTestId('ar-photo-discard')).toBeTruthy();
});

test('the shutter stays disabled until the capture is done', async () => {
  const takePicture = jest.fn(async () => 'file://base.jpg');
  await render(
    <PhotoCaptureControls
      takePicture={takePicture}
      onSavePhoto={jest.fn(async () => {})}
      onCleanupTemp={jest.fn(async () => {})}
      facing="front"
      onToggleFacing={jest.fn()}
    />
  );
  await fireEvent.press(screen.getByTestId('ar-shutter'));
  await screen.findByTestId('ar-photo-compose-base');
  // Still composing: a second tap must not start another capture.
  expect(screen.getByTestId('ar-shutter')).toBeDisabled();
  await fireEvent.press(screen.getByTestId('ar-shutter'));
  expect(takePicture).toHaveBeenCalledTimes(1);
});

test('Keep saves the composited photo', async () => {
  const onSavePhoto = jest.fn(async () => {});
  await render(
    <PhotoCaptureControls
      takePicture={jest.fn(async () => 'file://base.jpg')}
      onSavePhoto={onSavePhoto}
      onCleanupTemp={jest.fn(async () => {})}
      facing="front"
      onToggleFacing={jest.fn()}
    />
  );
  await fireEvent.press(screen.getByTestId('ar-shutter'));
  await displayCompose();
  await waitFor(() => expect(screen.getByTestId('ar-photo-keep')).toBeTruthy());
  await fireEvent.press(screen.getByTestId('ar-photo-keep'));
  expect(onSavePhoto).toHaveBeenCalledWith('file://composed.jpg');
  await waitFor(() => expect(screen.queryByTestId('ar-photo-review')).toBeNull());
});

test('a failed save shows an error and keeps the review open', async () => {
  const onSavePhoto = jest.fn(async () => {
    throw new Error('disk full');
  });
  await render(
    <PhotoCaptureControls
      takePicture={jest.fn(async () => 'file://base.jpg')}
      onSavePhoto={onSavePhoto}
      onCleanupTemp={jest.fn(async () => {})}
      facing="front"
      onToggleFacing={jest.fn()}
    />
  );
  await fireEvent.press(screen.getByTestId('ar-shutter'));
  await displayCompose();
  await fireEvent.press(await screen.findByTestId('ar-photo-keep'));
  expect(await screen.findByText(/failed|fehlgeschlagen/i)).toBeTruthy();
  expect(screen.getByTestId('ar-photo-review')).toBeTruthy();
});

test('Discard cleans up the composite and returns to idle', async () => {
  const onCleanupTemp = jest.fn(async () => {});
  await render(
    <PhotoCaptureControls
      takePicture={jest.fn(async () => 'file://base.jpg')}
      onSavePhoto={jest.fn(async () => {})}
      onCleanupTemp={onCleanupTemp}
      facing="front"
      onToggleFacing={jest.fn()}
    />
  );
  await fireEvent.press(screen.getByTestId('ar-shutter'));
  await displayCompose();
  await waitFor(() => expect(screen.getByTestId('ar-photo-discard')).toBeTruthy());
  await fireEvent.press(screen.getByTestId('ar-photo-discard'));
  expect(onCleanupTemp).toHaveBeenCalledWith('file://composed.jpg');
  await waitFor(() => expect(screen.getByTestId('ar-shutter')).toBeTruthy());
});

test('a failed capture shows an error and stays usable', async () => {
  await render(
    <PhotoCaptureControls
      takePicture={jest.fn(async () => null)}
      onSavePhoto={jest.fn(async () => {})}
      onCleanupTemp={jest.fn(async () => {})}
      facing="front"
      onToggleFacing={jest.fn()}
    />
  );
  await fireEvent.press(screen.getByTestId('ar-shutter'));
  expect(await screen.findByText(/failed|fehlgeschlagen/i)).toBeTruthy();
  expect(screen.getByTestId('ar-shutter')).toBeTruthy();
});

test('a throwing camera shows an error and stays usable', async () => {
  const takePicture = jest.fn(async (): Promise<string | null> => {
    throw new Error('camera busy');
  });
  await render(
    <PhotoCaptureControls
      takePicture={takePicture}
      onSavePhoto={jest.fn(async () => {})}
      onCleanupTemp={jest.fn(async () => {})}
      facing="front"
      onToggleFacing={jest.fn()}
    />
  );
  await fireEvent.press(screen.getByTestId('ar-shutter'));
  expect(await screen.findByText(/failed|fehlgeschlagen/i)).toBeTruthy();
  await fireEvent.press(screen.getByTestId('ar-shutter'));
  expect(takePicture).toHaveBeenCalledTimes(2);
});

test('a failed flatten deletes the base temp file', async () => {
  (captureRef as jest.Mock).mockRejectedValue(new Error('view-shot failed'));
  const onCleanupTemp = jest.fn(async () => {});
  await render(
    <PhotoCaptureControls
      takePicture={jest.fn(async () => 'file://base.jpg')}
      onSavePhoto={jest.fn(async () => {})}
      onCleanupTemp={onCleanupTemp}
      facing="front"
      onToggleFacing={jest.fn()}
    />
  );
  await fireEvent.press(screen.getByTestId('ar-shutter'));
  await displayCompose();
  expect(await screen.findByText(/failed|fehlgeschlagen/i)).toBeTruthy();
  expect(onCleanupTemp).toHaveBeenCalledWith('file://base.jpg');
});

test('unmounting during review deletes the unsaved composite', async () => {
  const onCleanupTemp = jest.fn(async () => {});
  const { unmount } = await render(
    <PhotoCaptureControls
      takePicture={jest.fn(async () => 'file://base.jpg')}
      onSavePhoto={jest.fn(async () => {})}
      onCleanupTemp={onCleanupTemp}
      facing="front"
      onToggleFacing={jest.fn()}
    />
  );
  await fireEvent.press(screen.getByTestId('ar-shutter'));
  await displayCompose();
  await screen.findByTestId('ar-photo-review');
  onCleanupTemp.mockClear();
  await unmount();
  expect(onCleanupTemp).toHaveBeenCalledWith('file://composed.jpg');
});

test('the switch-camera button calls onToggleFacing', async () => {
  const onToggleFacing = jest.fn();
  await render(
    <PhotoCaptureControls
      takePicture={jest.fn(async () => 'file://base.jpg')}
      onSavePhoto={jest.fn(async () => {})}
      onCleanupTemp={jest.fn(async () => {})}
      facing="back"
      onToggleFacing={onToggleFacing}
    />
  );
  await fireEvent.press(screen.getByTestId('ar-switch-camera'));
  expect(onToggleFacing).toHaveBeenCalledTimes(1);
});

test('the switch-camera button is disabled while capturing and gone in review', async () => {
  let resolve!: (uri: string) => void;
  await renderSelfie({
    takePicture: jest.fn(() => new Promise<string>((r) => (resolve = r))),
  });
  // fireEvent waits on the pending capture: press first, resolve later.
  const pressed = fireEvent.press(screen.getByTestId('ar-shutter'));
  await waitFor(() => expect(screen.getByTestId('ar-switch-camera')).toBeDisabled());
  await act(async () => {
    resolve('file://base.jpg');
    await pressed;
  });
  await displayComposeBase();
  await displayComposeSiggi();
  await screen.findByTestId('ar-photo-review');
  expect(screen.queryByTestId('ar-switch-camera')).toBeNull();
});

test('front camera shows the draggable wardrobe Siggi and the shutter', async () => {
  await renderSelfie();
  expect(await screen.findByTestId('ar-selfie-siggi')).toBeTruthy();
  expect(screen.getByTestId('ar-shutter')).toBeTruthy();
});

test('a GL error removes the selfie Siggi, the shutter still works', async () => {
  await renderSelfie();
  await fireEvent(await screen.findByTestId('mock-siggi-model'), 'glError');
  expect(screen.queryByTestId('ar-selfie-siggi')).toBeNull();
  await fireEvent.press(screen.getByTestId('ar-shutter'));
  await displayComposeBase();
  await waitFor(() => expect(captureRef).toHaveBeenCalledTimes(1));
  expect(mockTakeSnapshot).not.toHaveBeenCalled();
});

test('selfie compose lays the Siggi snapshot over the photo and flattens once both are shown', async () => {
  await renderSelfie();
  await fireEvent.press(await screen.findByTestId('ar-shutter'));
  await displayComposeBase();
  expect(captureRef).not.toHaveBeenCalled();
  await displayComposeSiggi();
  await waitFor(() => expect(captureRef).toHaveBeenCalledTimes(1));
  expect(mockTakeSnapshot).toHaveBeenCalledTimes(1);
});

test('a failed snapshot composes without Siggi and without an error toast', async () => {
  mockTakeSnapshot.mockResolvedValue(null);
  await renderSelfie();
  await fireEvent.press(await screen.findByTestId('ar-shutter'));
  await displayComposeBase();
  expect(screen.queryByTestId('ar-photo-compose-siggi')).toBeNull();
  await waitFor(() => expect(captureRef).toHaveBeenCalledTimes(1));
  expect(screen.queryByText(/failed|fehlgeschlagen/i)).toBeNull();
});

test('a rejected snapshot also composes without Siggi', async () => {
  mockTakeSnapshot.mockRejectedValue(new Error('gl lost'));
  await renderSelfie();
  await fireEvent.press(await screen.findByTestId('ar-shutter'));
  await displayComposeBase();
  expect(screen.queryByTestId('ar-photo-compose-siggi')).toBeNull();
  await waitFor(() => expect(captureRef).toHaveBeenCalledTimes(1));
  expect(screen.queryByText(/failed|fehlgeschlagen/i)).toBeNull();
});

test('a snapshot image that fails to load composes without Siggi', async () => {
  const { props } = await renderSelfie();
  await fireEvent.press(await screen.findByTestId('ar-shutter'));
  await fireEvent(await screen.findByTestId('ar-photo-compose-siggi'), 'error', {
    nativeEvent: { error: 'decode failed' },
  });
  expect(screen.queryByTestId('ar-photo-compose-siggi')).toBeNull();
  expect(props.onCleanupTemp).toHaveBeenCalledWith('file://siggi.png');
  await displayComposeBase();
  await waitFor(() => expect(captureRef).toHaveBeenCalledTimes(1));
  expect(props.onCleanupTemp.mock.calls.filter(([uri]) => uri === 'file://siggi.png')).toHaveLength(1);
});

test('double tap in selfie mode takes one picture and one snapshot', async () => {
  const { props } = await renderSelfie();
  // Two taps in one frame: only the busy ref, not the disabled prop, stops the second.
  const press = pressHandler(await screen.findByTestId('ar-shutter'));
  await act(async () => {
    press();
    press();
  });
  await screen.findByTestId('ar-photo-compose-base');
  expect(props.takePicture).toHaveBeenCalledTimes(1);
  expect(mockTakeSnapshot).toHaveBeenCalledTimes(1);
});

test('the snapshot file is cleaned up after flattening', async () => {
  const { props } = await renderSelfie();
  await fireEvent.press(await screen.findByTestId('ar-shutter'));
  await displayComposeBase();
  await displayComposeSiggi();
  await screen.findByTestId('ar-photo-review');
  await waitFor(() => expect(props.onCleanupTemp).toHaveBeenCalledWith('file://siggi.png'));
  expect(props.onCleanupTemp.mock.calls.filter(([uri]) => uri === 'file://siggi.png')).toHaveLength(1);
});

test('a failed flatten in selfie mode deletes the snapshot file too', async () => {
  (captureRef as jest.Mock).mockRejectedValue(new Error('view-shot failed'));
  const { props } = await renderSelfie();
  await fireEvent.press(await screen.findByTestId('ar-shutter'));
  await displayComposeBase();
  await displayComposeSiggi();
  expect(await screen.findByText(/failed|fehlgeschlagen/i)).toBeTruthy();
  expect(props.onCleanupTemp).toHaveBeenCalledWith('file://base.jpg');
  expect(props.onCleanupTemp).toHaveBeenCalledWith('file://siggi.png');
});

test('unmounting mid-compose deletes the snapshot file', async () => {
  const { props, result } = await renderSelfie();
  await fireEvent.press(await screen.findByTestId('ar-shutter'));
  await screen.findByTestId('ar-photo-compose-siggi');
  await result.unmount();
  await waitFor(() => expect(props.onCleanupTemp).toHaveBeenCalledWith('file://siggi.png'));
  expect(props.onCleanupTemp).toHaveBeenCalledWith('file://base.jpg');
});

test('a capture that returns after unmount deletes base and snapshot', async () => {
  let resolve!: (uri: string) => void;
  const { props, result } = await renderSelfie({
    takePicture: jest.fn(() => new Promise<string>((r) => (resolve = r))),
  });
  const pressed = fireEvent.press(screen.getByTestId('ar-shutter'));
  await waitFor(() => expect(mockTakeSnapshot).toHaveBeenCalledTimes(1));
  await result.unmount();
  resolve('file://base.jpg');
  await pressed;
  await waitFor(() => expect(props.onCleanupTemp).toHaveBeenCalledWith('file://base.jpg'));
  await waitFor(() => expect(props.onCleanupTemp).toHaveBeenCalledWith('file://siggi.png'));
});

test('the selfie Siggi stays mounted while the capture is pending', async () => {
  let resolve!: (uri: string) => void;
  await renderSelfie({
    takePicture: jest.fn(() => new Promise<string>((r) => (resolve = r))),
  });
  const pressed = fireEvent.press(screen.getByTestId('ar-shutter'));
  await waitFor(() => expect(screen.getByTestId('ar-shutter')).toBeDisabled());
  expect(screen.getByTestId('ar-selfie-siggi')).toBeTruthy();
  await act(async () => {
    resolve('file://base.jpg');
    await pressed;
  });
  await screen.findByTestId('ar-photo-compose-siggi');
  expect(screen.queryByTestId('ar-selfie-siggi')).toBeNull();
});

describe('snapshot timeout', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  // fireEvent.press would wait on the timer-blocked handler and overlap later acts.
  async function pressShutter() {
    const press = pressHandler(screen.getByTestId('ar-shutter'));
    await act(async () => {
      press();
    });
  }

  test('a snapshot that never settles composes without Siggi after the timeout', async () => {
    mockTakeSnapshot.mockImplementation(() => new Promise<string | null>(() => {}));
    await renderSelfie();
    await pressShutter();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1999);
    });
    expect(screen.queryByTestId('ar-photo-compose-base')).toBeNull();
    expect(screen.getByTestId('ar-shutter')).toBeDisabled();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1);
    });
    expect(screen.queryByTestId('ar-photo-compose-siggi')).toBeNull();
    await fireEvent(screen.getByTestId('ar-photo-compose-base'), 'display');
    await act(async () => {
      await jest.advanceTimersByTimeAsync(50); // flatten rAF
    });
    expect(captureRef).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('ar-photo-review')).toBeTruthy();
    expect(screen.queryByText(/failed|fehlgeschlagen/i)).toBeNull();
  });

  test('a snapshot that arrives after the timeout is deleted', async () => {
    let resolveSnap!: (uri: string | null) => void;
    mockTakeSnapshot.mockImplementation(
      () => new Promise<string | null>((r) => (resolveSnap = r))
    );
    const { props } = await renderSelfie();
    await pressShutter();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(2000);
    });
    expect(screen.getByTestId('ar-photo-compose-base')).toBeTruthy();
    expect(screen.queryByTestId('ar-photo-compose-siggi')).toBeNull();
    await act(async () => {
      resolveSnap('file://late.png');
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(props.onCleanupTemp).toHaveBeenCalledWith('file://late.png');
  });
});
