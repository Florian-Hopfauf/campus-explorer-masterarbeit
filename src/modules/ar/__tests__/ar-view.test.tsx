import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions, Linking, StyleSheet } from 'react-native';

import type { SiggiFigure } from '@/data/siggi-figures';
import { ArView } from '@/modules/ar/ar-view';
import { bearing } from '@/modules/map/navigation/route-steps';

// Campus Unteres Schloss center.
const USER: [number, number] = [8.02214, 50.87425];

let mockPermissionGranted = true;
let mockCanAskAgain = true;
// null = permission status not loaded yet (first render of the real hook).
let mockPermissionLoaded = true;
const mockRequestPermission = jest.fn(async () => ({ granted: mockPermissionGranted }));

jest.mock('expo-camera', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    CameraView: React.forwardRef((props: any, ref: any) => {
      React.useImperativeHandle(ref, () => ({
        takePictureAsync: async () => ({ uri: 'file://base.jpg' }),
      }));
      return <View {...props} />;
    }),
    useCameraPermissions: () => [
      mockPermissionLoaded
        ? { granted: mockPermissionGranted, canAskAgain: mockCanAskAgain }
        : null,
      mockRequestPermission,
      jest.fn(),
    ],
  };
});

// Real controls, but expose their props so a test can drive onSavePhoto directly.
let mockCaptureProps: any = null;
jest.mock('../photo-capture', () => {
  const actual = jest.requireActual('../photo-capture');
  return {
    ...actual,
    PhotoCaptureControls: (props: any) => {
      mockCaptureProps = props;
      return <actual.PhotoCaptureControls {...props} />;
    },
  };
});

const photoProps = {
  onSavePhoto: jest.fn(async (_uri: string) => 0),
  onCleanupTemp: jest.fn(async () => {}),
};

let mockHeading: number | null = 0;
let mockCompassEnabled: boolean | undefined;
jest.mock('../use-compass-heading', () => ({
  useCompassHeading: ({ enabled }: { enabled?: boolean }) => {
    mockCompassEnabled = enabled;
    return { heading: mockHeading };
  },
}));

// jest-expo has no GL context.
jest.mock('@/modules/siggi/appearance/siggi-model', () => ({ SiggiModel: () => null }));
// The selfie overlay (front camera) reads the equipped outfit.
jest.mock('@/modules/siggi/appearance/appearance-store', () => ({
  useAppearance: () => ({ equipped: {} }),
}));

beforeEach(() => {
  mockPermissionGranted = true;
  mockCanAskAgain = true;
  mockPermissionLoaded = true;
  mockHeading = 0;
  mockRequestPermission.mockClear();
});

test('renders the camera background when permission is granted', async () => {
  await render(
    <ArView
      userLocation={USER}
      nearbyFigures={[]}
      onCollectFigure={() => 0}
      onClose={jest.fn()}
      {...photoProps}
    />
  );
  expect(screen.getByTestId('ar-camera')).toBeTruthy();
  expect(screen.queryByTestId('ar-fallback')).toBeNull();
});

test('renders the fallback background without permission — no feature lost', async () => {
  mockPermissionGranted = false;
  mockHeading = bearing(USER, testFigure.coordinate);
  await render(
    <ArView
      userLocation={USER}
      nearbyFigures={[testFigure]}
      onCollectFigure={() => 0}
      onClose={jest.fn()}
      {...photoProps}
    />
  );
  expect(screen.getByTestId('ar-fallback')).toBeTruthy();
  expect(screen.queryByTestId('ar-camera')).toBeNull();
  // Catching still works on the fallback background.
  await fireEvent.press(screen.getByTestId('ar-catch-siggi'));
  expect(screen.getByTestId('siggi-figure-siggi-test')).toBeTruthy();
});

test('closes back to the map', async () => {
  const onClose = jest.fn();
  await render(
    <ArView
      userLocation={USER}
      nearbyFigures={[]}
      onCollectFigure={() => 0}
      onClose={onClose}
      {...photoProps}
    />
  );
  await fireEvent.press(screen.getByLabelText('Map'));
  expect(onClose).toHaveBeenCalled();
});

const testFigure: SiggiFigure = {
  id: 'siggi-test',
  name: { de: 'Test-Siggi', en: 'Test-Siggi' },
  // ~40 m north of USER → bearing ≈ 0°.
  coordinate: [8.0222, 50.8746],
  zoneCenter: [8.0219, 50.8744],
  equipped: {
    hat: null,
    glasses: null,
    horns: null,
    hair: 'hair-default',
    shoulders: null,
    shirt: 'shirt-plain',
  },
};

test('renders a Siggi marker for a nearby figure facing it', async () => {
  mockHeading = bearing(USER, testFigure.coordinate);
  await render(
    <ArView
      userLocation={USER}
      nearbyFigures={[testFigure]}
      onCollectFigure={() => 5}
      onClose={jest.fn()}
      mode="catch"
      {...photoProps}
    />
  );
  expect(screen.getByTestId('siggi-figure-siggi-test')).toBeTruthy();
});

/** Top of the nearest ancestor positioned with both left and top. */
function figureSlotTop(figureId: string): unknown {
  let node: any = screen.getByTestId(`siggi-figure-${figureId}`).parent;
  while (node) {
    const style = StyleSheet.flatten(node.props?.style);
    if (style?.position === 'absolute' && style.left !== undefined && style.top !== undefined) {
      return style.top;
    }
    node = node.parent;
  }
  return undefined;
}

test('a figure stands at a fixed screen height regardless of its distance', async () => {
  mockHeading = 0;
  // Due north of USER, ~10 m and ~33 m away (inside the range).
  const near = { ...testFigure, id: 'siggi-near', coordinate: [8.02214, 50.87434] as [number, number] };
  const far = { ...testFigure, id: 'siggi-far', coordinate: [8.02214, 50.87455] as [number, number] };
  const expected = 0.4 * Dimensions.get('window').height;
  for (const figure of [near, far]) {
    await render(
      <ArView
        userLocation={USER}
        nearbyFigures={[figure]}
        onCollectFigure={() => 0}
        onClose={jest.fn()}
        mode="catch"
        {...photoProps}
      />
    );
    expect(figureSlotTop(figure.id)).toBe(expected);
  }
});

test('a figure shows only while facing roughly its way, else an edge hint', async () => {
  const figureBearing = bearing(USER, testFigure.coordinate);
  mockHeading = (figureBearing + 45) % 360;
  const props = { ...baseProps, nearbyFigures: [testFigure], mode: 'catch' as const };
  const { rerender } = await render(<ArView {...props} />);
  expect(screen.getByTestId('siggi-figure-siggi-test')).toBeTruthy();
  expect(screen.queryByTestId('ar-figure-edge')).toBeNull();

  // Turning a bit further keeps him (hysteresis), clearly away hides him.
  mockHeading = (figureBearing + 65) % 360;
  await rerender(<ArView {...props} />);
  expect(screen.getByTestId('siggi-figure-siggi-test')).toBeTruthy();
  mockHeading = (figureBearing + 90) % 360;
  await rerender(<ArView {...props} />);
  expect(screen.queryByTestId('siggi-figure-siggi-test')).toBeNull();
  expect(screen.getByTestId('ar-figure-edge')).toBeTruthy();
});

test('without a compass the figure simply stands at center', async () => {
  mockHeading = null;
  await render(<ArView {...baseProps} nearbyFigures={[testFigure]} mode="catch" />);
  expect(screen.getByTestId('siggi-figure-siggi-test')).toBeTruthy();
});

test('once a hold begins the figure stays, even when turning away', async () => {
  mockHeading = bearing(USER, testFigure.coordinate);
  const onCollectFigure = jest.fn(() => 5);
  jest.useFakeTimers();
  try {
    const props = {
      ...baseProps,
      nearbyFigures: [testFigure],
      onCollectFigure,
      mode: 'catch' as const,
    };
    const { rerender } = await render(<ArView {...props} />);
    await fireEvent(screen.getByTestId('siggi-figure-siggi-test'), 'pressIn');
    mockHeading = (bearing(USER, testFigure.coordinate) + 180) % 360;
    await rerender(<ArView {...props} nearbyFigures={[]} />);
    await act(async () => {
      jest.advanceTimersByTime(900);
    });
    expect(onCollectFigure).toHaveBeenCalledWith(testFigure);
    await act(async () => {
      jest.advanceTimersByTime(2600);
    });
  } finally {
    jest.useRealTimers();
  }
});

test('holding a figure for the full duration fires the handler, shows the celebration, then returns to the map', async () => {
  mockHeading = bearing(USER, testFigure.coordinate);
  const onCollectFigure = jest.fn(() => 5);
  const onClose = jest.fn();
  jest.useFakeTimers();
  try {
    await render(
      <ArView
        userLocation={USER}
        nearbyFigures={[testFigure]}
        onCollectFigure={onCollectFigure}
        onClose={onClose}
        mode="catch"
        {...photoProps}
      />
    );
    await fireEvent(screen.getByTestId('siggi-figure-siggi-test'), 'pressIn');
    await act(async () => {
      jest.advanceTimersByTime(900);
    });
    expect(onCollectFigure).toHaveBeenCalledWith(testFigure);
    expect(screen.getByText(/Test-Siggi (gefangen|caught)/i)).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
    // Past CELEBRATION_DURATION_MS; also drains PointsBurst before real timers return.
    await act(async () => {
      jest.advanceTimersByTime(2600);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  } finally {
    jest.useRealTimers();
  }
});

test('releasing a figure before the hold completes does not collect it', async () => {
  mockHeading = bearing(USER, testFigure.coordinate);
  const onCollectFigure = jest.fn(() => 5);
  jest.useFakeTimers();
  try {
    await render(
      <ArView
        userLocation={USER}
        nearbyFigures={[testFigure]}
        onCollectFigure={onCollectFigure}
        onClose={jest.fn()}
        mode="catch"
        {...photoProps}
      />
    );
    const marker = screen.getByTestId('siggi-figure-siggi-test');
    await fireEvent(marker, 'pressIn');
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    await fireEvent(marker, 'pressOut');
    await act(async () => {
      jest.advanceTimersByTime(900);
    });
    expect(onCollectFigure).not.toHaveBeenCalled();
  } finally {
    jest.useRealTimers();
  }
});

test('renders no Siggi marker when the figure list is empty', async () => {
  mockHeading = bearing(USER, testFigure.coordinate);
  await render(
    <ArView
      userLocation={USER}
      nearbyFigures={[]}
      onCollectFigure={() => 0}
      onClose={jest.fn()}
      {...photoProps}
    />
  );
  expect(screen.queryByTestId('siggi-figure-siggi-test')).toBeNull();
});

test('shows the selfie shutter when the camera is available', async () => {
  await render(
    <ArView
      userLocation={USER}
      nearbyFigures={[]}
      onCollectFigure={() => 0}
      onClose={jest.fn()}
      initialFacing="front"
      {...photoProps}
    />
  );
  expect(screen.getByTestId('ar-shutter')).toBeTruthy();
});

test('hides the shutter without camera permission (no photo without a camera)', async () => {
  mockPermissionGranted = false;
  await render(
    <ArView
      userLocation={USER}
      nearbyFigures={[]}
      onCollectFigure={() => 0}
      onClose={jest.fn()}
      initialFacing="front"
      {...photoProps}
    />
  );
  expect(screen.queryByTestId('ar-shutter')).toBeNull();
});

test('releases the camera while inactive (optional active prop)', async () => {
  await render(
    <ArView
      userLocation={USER}
      nearbyFigures={[]}
      onCollectFigure={() => 0}
      onClose={jest.fn()}
      active={false}
      initialFacing="front"
      {...photoProps}
    />
  );
  expect(screen.queryByTestId('ar-camera')).toBeNull();
  expect(screen.queryByTestId('ar-shutter')).toBeNull();
});

test('a screen-reader activate catches a figure directly (no hold needed)', async () => {
  mockHeading = bearing(USER, testFigure.coordinate);
  const onCollectFigure = jest.fn(() => 0);
  await render(
    <ArView
      userLocation={USER}
      nearbyFigures={[testFigure]}
      onCollectFigure={onCollectFigure}
      onClose={jest.fn()}
      mode="catch"
      {...photoProps}
    />
  );
  const marker = screen.getByTestId('siggi-figure-siggi-test');
  expect(marker.props.accessibilityHint).toBe('Hold to catch the figure.');
  await fireEvent(marker, 'accessibilityAction', { nativeEvent: { actionName: 'activate' } });
  expect(onCollectFigure).toHaveBeenCalledWith(testFigure);
});

test('renders neither camera nor fallback while the permission is still loading', async () => {
  mockPermissionLoaded = false;
  await render(
    <ArView
      userLocation={USER}
      nearbyFigures={[]}
      onCollectFigure={() => 0}
      onClose={jest.fn()}
      {...photoProps}
    />
  );
  expect(screen.queryByTestId('ar-camera')).toBeNull();
  expect(screen.queryByTestId('ar-fallback')).toBeNull();
});

test('offers the system settings when the camera is permanently denied', async () => {
  mockPermissionGranted = false;
  mockCanAskAgain = false;
  const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
  await render(
    <ArView
      userLocation={USER}
      nearbyFigures={[]}
      onCollectFigure={() => 0}
      onClose={jest.fn()}
      {...photoProps}
    />
  );
  expect(mockRequestPermission).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Allow camera in settings'));
  expect(openSettings).toHaveBeenCalled();
  openSettings.mockRestore();
});

test('no settings button while the permission can still be requested', async () => {
  mockPermissionGranted = false;
  await render(
    <ArView
      userLocation={USER}
      nearbyFigures={[]}
      onCollectFigure={() => 0}
      onClose={jest.fn()}
      {...photoProps}
    />
  );
  expect(screen.queryByText('Allow camera in settings')).toBeNull();
});

const baseProps = {
  userLocation: USER,
  nearbyFigures: [] as SiggiFigure[],
  onCollectFigure: () => 0,
  onClose: jest.fn(),
  ...photoProps,
};

test('starts on the back camera without mirroring', async () => {
  await render(<ArView {...baseProps} />);
  const camera = screen.getByTestId('ar-camera');
  expect(camera.props.facing).toBe('back');
  expect(camera.props.mirror).toBe(false);
});

test('switching to the front camera mirrors it', async () => {
  await render(<ArView {...baseProps} />);
  await fireEvent.press(screen.getByTestId('ar-switch-camera'));
  const camera = screen.getByTestId('ar-camera');
  expect(camera.props.facing).toBe('front');
  expect(camera.props.mirror).toBe(true);
});

test('the back camera is a photo camera with Siggi too', async () => {
  await render(<ArView {...baseProps} />);
  expect(screen.getByTestId('ar-shutter')).toBeTruthy();
  expect(await screen.findByTestId('ar-selfie-siggi')).toBeTruthy();
});

describe('catch button (photo and catch are separate)', () => {
  test('camera mode shows no world figure and no compass, only the catch button', async () => {
    mockHeading = bearing(USER, testFigure.coordinate);
    await render(<ArView {...baseProps} nearbyFigures={[testFigure]} />);
    expect(screen.queryByTestId('siggi-figure-siggi-test')).toBeNull();
    expect(screen.getByText('Catch Siggi')).toBeTruthy();
    expect(mockCompassEnabled).toBe(false);
  });

  test('no catch button without a nearby figure', async () => {
    await render(<ArView {...baseProps} />);
    expect(screen.queryByTestId('ar-catch-siggi')).toBeNull();
  });

  test('switches to catch mode on the back camera', async () => {
    mockHeading = bearing(USER, testFigure.coordinate);
    await render(<ArView {...baseProps} nearbyFigures={[testFigure]} initialFacing="front" />);
    await fireEvent.press(screen.getByTestId('ar-catch-siggi'));
    expect(screen.getByTestId('siggi-figure-siggi-test')).toBeTruthy();
    expect(screen.getByTestId('ar-hold-cue')).toBeTruthy();
    expect(screen.getByText('Press and hold Siggi to catch them.')).toBeTruthy();
    expect(screen.getByTestId('ar-camera').props.facing).toBe('back');
    expect(mockCompassEnabled).toBe(true);
    for (const id of ['ar-shutter', 'ar-switch-camera', 'ar-catch-siggi']) {
      expect(screen.queryByTestId(id)).toBeNull();
    }
  });
});

describe('photo reward burst', () => {
  test('shows the burst when the save earned points, then returns to the map', async () => {
    jest.useFakeTimers();
    try {
      const onSavePhoto = jest.fn(async (_uri: string) => 15);
      const onClose = jest.fn();
      await render(<ArView {...baseProps} onSavePhoto={onSavePhoto} onClose={onClose} />);
      expect(screen.queryByTestId('ar-photo-reward')).toBeNull();
      await act(async () => {
        await mockCaptureProps.onSavePhoto('file://composed.jpg');
      });
      expect(onSavePhoto).toHaveBeenCalledWith('file://composed.jpg');
      expect(screen.getByTestId('ar-photo-reward')).toBeTruthy();
      expect(screen.getByText('+15 ⭐')).toBeTruthy();
      expect(onClose).not.toHaveBeenCalled();
      await act(async () => {
        jest.advanceTimersByTime(3000);
      });
      expect(screen.queryByTestId('ar-photo-reward')).toBeNull();
      expect(onClose).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  test('shows no burst and keeps the camera open when the save earned nothing', async () => {
    jest.useFakeTimers();
    try {
      const onClose = jest.fn();
      await render(
        <ArView {...baseProps} onSavePhoto={jest.fn(async (_uri: string) => 0)} onClose={onClose} />
      );
      await act(async () => {
        await mockCaptureProps.onSavePhoto('file://composed.jpg');
      });
      expect(screen.queryByTestId('ar-photo-reward')).toBeNull();
      await act(async () => {
        jest.advanceTimersByTime(3000);
      });
      expect(onClose).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  test('a failed save still rejects and shows no burst', async () => {
    const error = new Error('disk full');
    await render(
      <ArView {...baseProps} onSavePhoto={jest.fn(async (_uri: string): Promise<number> => {
        throw error;
      })} />
    );
    await expect(mockCaptureProps.onSavePhoto('file://x.jpg')).rejects.toBe(error);
    expect(screen.queryByTestId('ar-photo-reward')).toBeNull();
  });

  test('does not touch state when the view unmounts mid-save', async () => {
    let resolve!: (n: number) => void;
    const onSavePhoto = jest.fn(() => new Promise<number>((r) => (resolve = r)));
    const errors = jest.spyOn(console, 'error').mockImplementation(() => {});
    const { unmount } = await render(<ArView {...baseProps} onSavePhoto={onSavePhoto} />);
    const pending = mockCaptureProps.onSavePhoto('file://x.jpg');
    await unmount();
    resolve(10);
    await expect(pending).resolves.toBe(10);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});

test('initialFacing="front" opens straight in selfie mode', async () => {
  await render(<ArView {...baseProps} initialFacing="front" />);
  const camera = screen.getByTestId('ar-camera');
  expect(camera.props.facing).toBe('front');
  expect(camera.props.mirror).toBe(true);
});

describe('catch mode', () => {
  test('the figure waits in its direction, facing away says to turn', async () => {
    mockHeading = (bearing(USER, testFigure.coordinate) + 180) % 360;
    const props = { ...baseProps, nearbyFigures: [testFigure], mode: 'catch' as const };
    const { rerender } = await render(<ArView {...props} />);
    expect(screen.queryByTestId('siggi-figure-siggi-test')).toBeNull();
    expect(screen.getByTestId('ar-figure-edge')).toBeTruthy();
    expect(screen.getByText('Turn slowly: Siggi is hiding nearby.')).toBeTruthy();

    mockHeading = bearing(USER, testFigure.coordinate);
    await rerender(<ArView {...props} />);
    expect(screen.getByTestId('siggi-figure-siggi-test')).toBeTruthy();
    expect(screen.getByText('Press and hold Siggi to catch them.')).toBeTruthy();
  });

  test('shows the press-and-hold cue at the figure, hides it during a hold', async () => {
    await render(<ArView {...baseProps} nearbyFigures={[testFigure]} mode="catch" />);
    expect(screen.getByTestId('ar-hold-cue')).toBeTruthy();
    expect(screen.getByText('Press and hold!')).toBeTruthy();
    const marker = screen.getByTestId('siggi-figure-siggi-test');
    await fireEvent(marker, 'pressIn');
    expect(screen.queryByTestId('ar-hold-cue')).toBeNull();
    await fireEvent(marker, 'pressOut');
    expect(screen.getByTestId('ar-hold-cue')).toBeTruthy();
  });

  test('the press area reaches down over the hint pill', async () => {
    await render(<ArView {...baseProps} nearbyFigures={[testFigure]} mode="catch" />);
    const area: any = StyleSheet.flatten(screen.getByTestId('siggi-figure-siggi-test').props.style);
    // Figure box is 380 * 1.3 tall; the pill sits up to 68px below it.
    expect(area.top + area.height).toBeGreaterThanOrEqual(380 * 1.3 + 68);
  });

  test('no cue without a figure or outside catch mode', async () => {
    const { unmount } = await render(<ArView {...baseProps} mode="catch" />);
    expect(screen.queryByTestId('ar-hold-cue')).toBeNull();
    await unmount();
    await render(<ArView {...baseProps} nearbyFigures={[testFigure]} />);
    expect(screen.queryByTestId('ar-hold-cue')).toBeNull();
  });

  test('drops the photo controls, keeps the way back', async () => {
    await render(<ArView {...baseProps} nearbyFigures={[testFigure]} mode="catch" />);
    for (const id of ['ar-shutter', 'ar-switch-camera']) {
      expect(screen.queryByTestId(id)).toBeNull();
    }
    expect(screen.getByLabelText('Map')).toBeTruthy();
  });

  test('the fallback without camera still shows the figure to catch', async () => {
    mockPermissionGranted = false;
    await render(<ArView {...baseProps} nearbyFigures={[testFigure]} mode="catch" />);
    expect(screen.getByTestId('ar-fallback')).toBeTruthy();
    expect(screen.getByTestId('siggi-figure-siggi-test')).toBeTruthy();
  });

  test('keeps the pinned figure when it drops out of range', async () => {
    const props = { ...baseProps, mode: 'catch' as const };
    const { rerender } = await render(<ArView {...props} nearbyFigures={[testFigure]} />);
    await rerender(<ArView {...props} nearbyFigures={[]} />);
    expect(screen.getByTestId('siggi-figure-siggi-test')).toBeTruthy();
  });

  test('holding the pinned figure catches it and shows the popup', async () => {
    const onCollectFigure = jest.fn(() => 5);
    jest.useFakeTimers();
    try {
      await render(
        <ArView
          {...baseProps}
          nearbyFigures={[testFigure]}
          onCollectFigure={onCollectFigure}
          mode="catch"
        />
      );
      await fireEvent(screen.getByTestId('siggi-figure-siggi-test'), 'pressIn');
      await act(async () => {
        jest.advanceTimersByTime(900);
      });
      expect(onCollectFigure).toHaveBeenCalledWith(testFigure);
      expect(screen.getByTestId('ar-catch-popup')).toBeTruthy();
      // The hint must not sit on top of the popup.
      expect(screen.queryByText('Press and hold Siggi to catch them.')).toBeNull();
      // Drain the celebration timer and PointsBurst before real timers return.
      await act(async () => {
        jest.advanceTimersByTime(2600);
      });
    } finally {
      jest.useRealTimers();
    }
  });
});
