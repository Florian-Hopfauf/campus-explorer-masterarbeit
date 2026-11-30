import * as FileSystem from 'expo-file-system/legacy';

import { avatarPhotoExists, persistAvatarPhoto } from '@/modules/profile/avatar-file';

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///doc/',
  getInfoAsync: jest.fn(async () => ({ exists: true })),
  makeDirectoryAsync: jest.fn(async () => {}),
  copyAsync: jest.fn(async () => {}),
  readDirectoryAsync: jest.fn(async () => [] as string[]),
  deleteAsync: jest.fn(async () => {}),
}));

const fs = FileSystem as jest.Mocked<typeof FileSystem>;

beforeEach(() => {
  jest.clearAllMocks();
});

describe('persistAvatarPhoto', () => {
  it('copies the picked file into the app document directory', async () => {
    const uri = await persistAvatarPhoto('file:///cache/ImagePicker/abc.jpeg');

    expect(uri).toMatch(/^file:\/\/\/doc\/avatar\/avatar-\d+\.jpeg$/);
    expect(fs.copyAsync).toHaveBeenCalledWith({
      from: 'file:///cache/ImagePicker/abc.jpeg',
      to: uri,
    });
  });

  it('creates the avatar directory when it is missing', async () => {
    fs.getInfoAsync.mockResolvedValueOnce({ exists: false } as never);

    await persistAvatarPhoto('file:///cache/abc.png');

    expect(fs.makeDirectoryAsync).toHaveBeenCalledWith('file:///doc/avatar/', {
      intermediates: true,
    });
  });

  it('deletes earlier avatar copies, keeping only the new one', async () => {
    fs.readDirectoryAsync.mockImplementationOnce(async () => ['avatar-1.jpg']);

    const uri = await persistAvatarPhoto('file:///cache/abc.jpg');

    expect(fs.deleteAsync).toHaveBeenCalledWith('file:///doc/avatar/avatar-1.jpg', {
      idempotent: true,
    });
    expect(fs.deleteAsync).not.toHaveBeenCalledWith(uri, expect.anything());
  });
});

describe('avatarPhotoExists', () => {
  it('reports whether the file is still there', async () => {
    fs.getInfoAsync.mockResolvedValueOnce({ exists: false } as never);
    expect(await avatarPhotoExists('file:///doc/avatar/gone.jpg')).toBe(false);
    expect(await avatarPhotoExists('file:///doc/avatar/here.jpg')).toBe(true);
  });

  it('treats a failing lookup as missing', async () => {
    fs.getInfoAsync.mockRejectedValueOnce(new Error('io'));
    expect(await avatarPhotoExists('file:///x.jpg')).toBe(false);
  });
});
