import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { PhotoGalleryModal } from '@/modules/ar/photo-gallery';
import { PhotoProvider } from '@/modules/ar/photo-store';

const STORAGE_KEY = 'campus-explorer:ar:photos';
const mockStorage = AsyncStorage as typeof AsyncStorage & { __resetStore: () => void };

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///doc/',
  getInfoAsync: jest.fn(async () => ({ exists: true })),
  makeDirectoryAsync: jest.fn(async () => {}),
  moveAsync: jest.fn(async () => {}),
  readDirectoryAsync: jest.fn(async () => ['campus-1.jpg']),
  deleteAsync: jest.fn(async () => {}),
}));

const fs = FileSystem as jest.Mocked<typeof FileSystem>;

beforeEach(() => {
  mockStorage.__resetStore();
  (fs.deleteAsync as jest.Mock).mockClear();
  (fs.readDirectoryAsync as jest.Mock).mockResolvedValue(['campus-1.jpg']);
});

function renderGallery(onClose: () => void = jest.fn()) {
  return render(
    <PhotoProvider>
      <PhotoGalleryModal visible onClose={onClose} />
    </PhotoProvider>
  );
}

test('shows the empty state when there are no photos', async () => {
  (fs.readDirectoryAsync as jest.Mock).mockResolvedValue([]);
  await renderGallery();
  expect(await screen.findByText(/No photos yet|Noch keine Fotos/)).toBeTruthy();
});

test('renders a thumbnail for a saved photo', async () => {
  await AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify([{ id: '1', fileName: 'campus-1.jpg', takenAt: 1 }])
  );
  await renderGallery();
  expect(await screen.findByTestId('photo-thumb-1')).toBeTruthy();
});

test('opens a photo and deletes it', async () => {
  await AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify([{ id: '1', fileName: 'campus-1.jpg', takenAt: 1 }])
  );
  await renderGallery();
  await fireEvent.press(await screen.findByTestId('photo-thumb-1'));
  await fireEvent.press(await screen.findByTestId('photo-delete-1'));
  await waitFor(() =>
    expect(fs.deleteAsync).toHaveBeenCalledWith('file:///doc/photos/campus-1.jpg', {
      idempotent: true,
    })
  );
  expect(screen.queryByTestId('photo-thumb-1')).toBeNull();
});

test('thumbnails are labelled with their capture date for screen readers', async () => {
  const takenAt = new Date(2026, 8, 1, 14, 30).getTime();
  await AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify([{ id: String(takenAt), fileName: `campus-${takenAt}.jpg`, takenAt }])
  );
  (fs.readDirectoryAsync as jest.Mock).mockResolvedValue([`campus-${takenAt}.jpg`]);
  await renderGallery();
  const thumb = await screen.findByTestId(`photo-thumb-${takenAt}`);
  expect(thumb.props.accessibilityLabel).toMatch(/^Photo from .*2026/);
});

test('a failed delete keeps the photo open', async () => {
  await AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify([{ id: '1', fileName: 'campus-1.jpg', takenAt: 1 }])
  );
  (fs.deleteAsync as jest.Mock).mockRejectedValueOnce(new Error('io'));
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  await renderGallery();
  await fireEvent.press(await screen.findByTestId('photo-thumb-1'));
  await fireEvent.press(await screen.findByTestId('photo-delete-1'));
  expect(screen.getByTestId('photo-full')).toBeTruthy();
  warn.mockRestore();
});

test('shows no emergency button over the gallery', async () => {
  await renderGallery();
  expect(screen.queryByLabelText('Emergency call')).toBeNull();
});
