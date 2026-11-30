import { campusPois } from '@/data/campus-pois';
import {
  buildPhoto,
  mergePhotos,
  nearestPoiId,
  photoFileName,
  reconcile,
  sortPhotos,
  unrecognizedFiles,
  type CampusPhoto,
} from '@/modules/ar/photos';

describe('photos pure logic', () => {
  it('derives a deterministic file name and id from the timestamp', () => {
    expect(photoFileName(1700000000000)).toBe('campus-1700000000000.jpg');
    const photo = buildPhoto({ takenAt: 1700000000000, placePoiId: 'us-main' });
    expect(photo).toEqual({
      id: '1700000000000',
      fileName: 'campus-1700000000000.jpg',
      takenAt: 1700000000000,
      placePoiId: 'us-main',
    });
  });

  it('omits placePoiId when none is given', () => {
    const photo = buildPhoto({ takenAt: 1 });
    expect(photo.placePoiId).toBeUndefined();
    expect('placePoiId' in photo).toBe(false);
  });

  it('sorts photos newest first without mutating the input', () => {
    const input: CampusPhoto[] = [
      { id: '1', fileName: 'campus-1.jpg', takenAt: 1 },
      { id: '3', fileName: 'campus-3.jpg', takenAt: 3 },
      { id: '2', fileName: 'campus-2.jpg', takenAt: 2 },
    ];
    expect(sortPhotos(input).map((p) => p.takenAt)).toEqual([3, 2, 1]);
    expect(input.map((p) => p.takenAt)).toEqual([1, 3, 2]); // unchanged
  });

  it('reconcile drops index entries whose file is gone', () => {
    const index: CampusPhoto[] = [
      { id: '1', fileName: 'campus-1.jpg', takenAt: 1, placePoiId: 'us-main' },
      { id: '2', fileName: 'campus-2.jpg', takenAt: 2 },
    ];
    const result = reconcile(index, ['campus-1.jpg', 'stray.jpg']);
    expect(result).toEqual([index[0]]);
  });

  it('reconcile rebuilds entries for photo files missing from the index', () => {
    // Otherwise they'd sit on disk forever, invisible and undeletable.
    const index: CampusPhoto[] = [{ id: '1', fileName: 'campus-1.jpg', takenAt: 1 }];
    const result = reconcile(index, ['campus-1.jpg', 'campus-7.jpg']);
    expect(result).toEqual([index[0], { id: '7', fileName: 'campus-7.jpg', takenAt: 7 }]);
  });

  it('unrecognizedFiles lists files that are not app photos', () => {
    expect(unrecognizedFiles(['campus-1.jpg', 'stray.jpg', 'campus-x.jpg'])).toEqual([
      'stray.jpg',
      'campus-x.jpg',
    ]);
  });

  it('mergePhotos keeps the first list on id clashes and sorts newest first', () => {
    const fresh: CampusPhoto = { id: '5', fileName: 'campus-5.jpg', takenAt: 5, placePoiId: 'x' };
    const rebuilt: CampusPhoto = { id: '5', fileName: 'campus-5.jpg', takenAt: 5 };
    const older: CampusPhoto = { id: '1', fileName: 'campus-1.jpg', takenAt: 1 };
    expect(mergePhotos([fresh], [older, rebuilt])).toEqual([fresh, older]);
  });

  it('nearestPoiId returns the closest POI within range', () => {
    const poi = campusPois[0];
    expect(nearestPoiId(poi.coordinate, campusPois)).toBe(poi.id);
  });

  it('nearestPoiId returns undefined with no location or nothing in range', () => {
    expect(nearestPoiId(null, campusPois)).toBeUndefined();
    expect(nearestPoiId([0, 0], campusPois)).toBeUndefined();
  });
});
