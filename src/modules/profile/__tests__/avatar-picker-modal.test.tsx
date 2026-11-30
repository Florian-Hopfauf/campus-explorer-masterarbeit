import { fireEvent, render, screen } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';

import { AvatarPickerModal } from '@/modules/profile/avatar-picker-modal';
import i18n from '@/i18n';

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file:///cache/ImagePicker/pick.jpg' }],
  })),
  requestMediaLibraryPermissionsAsync: jest.fn(),
}));

jest.mock('../avatar-file', () => ({
  persistAvatarPhoto: jest.fn(async () => 'file:///doc/avatar/avatar-1.jpg'),
}));

const t = i18n.t.bind(i18n) as (key: string) => string;

function renderPicker(onSelectPreset = jest.fn(), onClose = jest.fn()) {
  return render(
    <AvatarPickerModal
      visible
      selectedPresetId="owl"
      onSelectPreset={onSelectPreset}
      t={t}
      onClose={onClose}
    />
  );
}

test('stores a picked photo from app storage, without a media-library permission prompt', async () => {
  const onSelectPreset = jest.fn();
  await renderPicker(onSelectPreset);

  await fireEvent.press(screen.getByText('Choose from photos'));

  expect(ImagePicker.requestMediaLibraryPermissionsAsync).not.toHaveBeenCalled();
  expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledWith(
    expect.objectContaining({ mediaTypes: ['images'] })
  );
  expect(onSelectPreset).toHaveBeenCalledWith({
    type: 'photo',
    uri: 'file:///doc/avatar/avatar-1.jpg',
  });
});

test('labels every preset and marks the current one as selected', async () => {
  await renderPicker();

  expect(screen.getByLabelText('Owl')).toBeSelected();
  expect(screen.getByLabelText('Fox')).not.toBeSelected();
});

test('picking a preset reports it and closes', async () => {
  const onSelectPreset = jest.fn();
  const onClose = jest.fn();
  await renderPicker(onSelectPreset, onClose);

  await fireEvent.press(screen.getByLabelText('Fox'));

  expect(onSelectPreset).toHaveBeenCalledWith({ type: 'preset', id: 'fox' });
  expect(onClose).toHaveBeenCalled();
});
