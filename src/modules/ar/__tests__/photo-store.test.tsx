import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { act, renderHook, waitFor } from '@testing-library/react-native';

import { PhotoProvider, usePhotoStore } from '@/modules/ar/photo-store';

const STORAGE_KEY = 'campus-explorer:ar:photos';
const mockStorage = AsyncStorage as typeof AsyncStorage & { __resetStore: () => void };

// Per-file override of the global expo-file-system stub (setup.ts).
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///doc/',
  getInfoAsync: jest.fn(async () => ({ exists: true })),
  makeDirectoryAsync: jest.fn(async () => {}),
  moveAsync: jest.fn(async () => {}),
  readDirectoryAsync: jest.fn(async () => [] as string[]),
  deleteAsync: jest.fn(async () => {}),
}));

const fs = FileSystem as jest.Mocked<typeof FileSystem>;

beforeEach(() => {
  mockStorage.__resetStore();
  (fs.readDirectoryAsync as jest.Mock).mockResolvedValue([]);
  (fs.moveAsync as jest.Mock).mockClear();
  (fs.deleteAsync as jest.Mock).mockClear();
});

async function renderStore() {
  const utils = await renderHook(() => usePhotoStore(), { wrapper: PhotoProvider });
  await waitFor(() => expect(utils.result.current.isHydrated).toBe(true));
  return utils;
}

describe('photo-store', () => {
  it('starts empty', async () => {
    const { result } = await renderStore();
    expect(result.current.photos).toEqual([]);
  });

  it('adds a photo: moves the file, records metadata, newest first', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(1700000000000);
    const { result } = await renderStore();
    await act(async () => {
      await result.current.addPhoto({ tempUri: 'file://tmp/a.jpg', placePoiId: 'us-main' });
    });
    expect(fs.moveAsync).toHaveBeenCalledWith({
      from: 'file://tmp/a.jpg',
      to: 'file:///doc/photos/campus-1700000000000.jpg',
    });
    expect(result.current.photos).toHaveLength(1);
    expect(result.current.photos[0].placePoiId).toBe('us-main');
    await waitFor(() =>
      expect(AsyncStorage.setItem).toHaveBeenCalledWith(STORAGE_KEY, expect.any(String))
    );
    (Date.now as jest.Mock).mockRestore();
  });

  it('deletes a photo: removes the file and the record', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(42);
    const { result } = await renderStore();
    await act(async () => {
      await result.current.addPhoto({ tempUri: 'file://tmp/a.jpg' });
    });
    const id = result.current.photos[0].id;
    await act(async () => {
      await result.current.deletePhoto(id);
    });
    expect(fs.deleteAsync).toHaveBeenCalledWith('file:///doc/photos/campus-42.jpg', {
      idempotent: true,
    });
    expect(result.current.photos).toEqual([]);
    (Date.now as jest.Mock).mockRestore();
  });

  it('removeTempFile deletes the given uri idempotently', async () => {
    const { result } = await renderStore();
    await act(async () => {
      await result.current.removeTempFile('file://tmp/x.jpg');
    });
    expect(fs.deleteAsync).toHaveBeenCalledWith('file://tmp/x.jpg', { idempotent: true });
  });

  it('reconciles the index against files on disk when hydrating', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        { id: '1', fileName: 'campus-1.jpg', takenAt: 1 },
        { id: '2', fileName: 'campus-2.jpg', takenAt: 2 },
      ])
    );
    (fs.readDirectoryAsync as jest.Mock).mockResolvedValue(['campus-2.jpg']);
    const { result } = await renderStore();
    expect(result.current.photos.map((p) => p.id)).toEqual(['2']);
  });

  it('deletes unrecognized files and lists unindexed photo files when hydrating', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([{ id: '1', fileName: 'campus-1.jpg', takenAt: 1 }])
    );
    (fs.readDirectoryAsync as jest.Mock).mockResolvedValue([
      'campus-1.jpg',
      'campus-3.jpg',
      'junk.tmp',
    ]);
    const { result } = await renderStore();
    expect(result.current.photos.map((p) => p.id)).toEqual(['3', '1']);
    await waitFor(() =>
      expect(fs.deleteAsync).toHaveBeenCalledWith('file:///doc/photos/junk.tmp', {
        idempotent: true,
      })
    );
    expect(fs.deleteAsync).not.toHaveBeenCalledWith(
      'file:///doc/photos/campus-3.jpg',
      expect.anything()
    );
  });

  it('keeps a photo added before hydration finished', async () => {
    jest.spyOn(Date, 'now').mockReturnValue(99);
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([{ id: '1', fileName: 'campus-1.jpg', takenAt: 1 }])
    );
    let releaseDir: (files: string[]) => void = () => {};
    (fs.readDirectoryAsync as jest.Mock).mockImplementation(
      () => new Promise<string[]>((resolve) => (releaseDir = resolve))
    );
    const utils = await renderHook(() => usePhotoStore(), { wrapper: PhotoProvider });
    await act(async () => {
      await utils.result.current.addPhoto({ tempUri: 'file://tmp/a.jpg', placePoiId: 'us-main' });
    });
    await act(async () => {
      releaseDir(['campus-1.jpg', 'campus-99.jpg']);
    });
    await waitFor(() => expect(utils.result.current.isHydrated).toBe(true));
    expect(utils.result.current.photos.map((p) => p.id)).toEqual(['99', '1']);
    // The pre-hydration record (with its place) wins over the rebuilt one.
    expect(utils.result.current.photos[0].placePoiId).toBe('us-main');
    (Date.now as jest.Mock).mockRestore();
  });

  it('survives corrupted storage', async () => {
    await AsyncStorage.setItem(STORAGE_KEY, '{not json');
    const { result } = await renderStore();
    expect(result.current.photos).toEqual([]);
  });

  it('uriFor builds the on-disk uri', async () => {
    const { result } = await renderStore();
    expect(result.current.uriFor({ id: '5', fileName: 'campus-5.jpg', takenAt: 5 })).toBe(
      'file:///doc/photos/campus-5.jpg'
    );
  });

  it('throws outside the provider', async () => {
    let error: Error | null = null;
    try {
      await renderHook(() => usePhotoStore());
    } catch (e) {
      error = e as Error;
    }
    expect(error?.message).toBe('usePhotoStore must be used within a PhotoProvider');
  });
});
