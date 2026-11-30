import AsyncStorage from '@react-native-async-storage/async-storage';
// Legacy API on purpose; the newer File/Directory API isn't needed here.
import * as FileSystem from 'expo-file-system/legacy';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import {
  buildPhoto,
  mergePhotos,
  reconcile,
  unrecognizedFiles,
  type CampusPhoto,
} from './photos';

// Index in AsyncStorage, bytes in documentDirectory (not the evictable cache).
const STORAGE_KEY = 'campus-explorer:ar:photos';
const PHOTO_DIR = `${FileSystem.documentDirectory}photos/`;

async function ensureDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(PHOTO_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(PHOTO_DIR, { intermediates: true });
  }
}

function sanitize(value: unknown): CampusPhoto[] | null {
  if (!Array.isArray(value)) return null;
  const ok = value.every(
    (p) =>
      p != null &&
      typeof p === 'object' &&
      typeof (p as CampusPhoto).id === 'string' &&
      typeof (p as CampusPhoto).fileName === 'string' &&
      typeof (p as CampusPhoto).takenAt === 'number'
  );
  return ok ? (value as CampusPhoto[]) : null;
}

type PhotoStoreState = {
  photos: CampusPhoto[];
  addPhoto: (input: { tempUri: string; placePoiId?: string }) => Promise<CampusPhoto>;
  deletePhoto: (id: string) => Promise<void>;
  removeTempFile: (uri: string) => Promise<void>;
  uriFor: (photo: CampusPhoto) => string;
  isHydrated: boolean;
};

const PhotoContext = createContext<PhotoStoreState | null>(null);

export function PhotoProvider({ children }: { children: ReactNode }) {
  const [photos, setPhotos] = useState<CampusPhoto[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const hydrated = useRef(false);
  const photosRef = useRef<CampusPhoto[]>([]);
  photosRef.current = photos;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await ensureDir();
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        let index: CampusPhoto[] = [];
        try {
          // Corrupted index: rebuilt from the files below.
          index = (stored !== null ? sanitize(JSON.parse(stored)) : null) ?? [];
        } catch {
          index = [];
        }
        const files = await FileSystem.readDirectoryAsync(PHOTO_DIR);
        if (cancelled) return;
        // Merge, not replace: photos added before hydration finished must survive.
        const onDisk = reconcile(index, files);
        setPhotos((prev) => mergePhotos(prev, onDisk));
        for (const name of unrecognizedFiles(files)) {
          FileSystem.deleteAsync(PHOTO_DIR + name, { idempotent: true }).catch(() => {});
        }
      } catch (error) {
        console.warn('[PhotoProvider] Failed to load photos from storage:', error);
      } finally {
        if (!cancelled) {
          hydrated.current = true;
          setIsHydrated(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(photos)).catch((error) => {
      console.warn('[PhotoProvider] Failed to save photos to storage:', error);
    });
  }, [photos]);

  const value = useMemo<PhotoStoreState>(
    () => ({
      photos,
      isHydrated,
      uriFor: (photo) => PHOTO_DIR + photo.fileName,
      addPhoto: async ({ tempUri, placePoiId }) => {
        const record = buildPhoto({ takenAt: Date.now(), placePoiId });
        await ensureDir();
        await FileSystem.moveAsync({ from: tempUri, to: PHOTO_DIR + record.fileName });
        setPhotos((prev) => mergePhotos([record], prev));
        return record;
      },
      deletePhoto: async (id) => {
        const photo = photosRef.current.find((p) => p.id === id);
        if (photo) {
          await FileSystem.deleteAsync(PHOTO_DIR + photo.fileName, { idempotent: true });
        }
        setPhotos((prev) => prev.filter((p) => p.id !== id));
      },
      removeTempFile: async (uri) => {
        await FileSystem.deleteAsync(uri, { idempotent: true });
      },
    }),
    [photos, isHydrated]
  );

  return <PhotoContext.Provider value={value}>{children}</PhotoContext.Provider>;
}

export function usePhotoStore(): PhotoStoreState {
  const context = useContext(PhotoContext);
  if (!context) {
    throw new Error('usePhotoStore must be used within a PhotoProvider');
  }
  return context;
}
