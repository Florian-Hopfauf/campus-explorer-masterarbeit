// Map-backed so tests can assert on persistence calls.
const store = new Map<string, string>();

const AsyncStorage = {
  getItem: jest.fn(async (key: string): Promise<string | null> => {
    return store.get(key) ?? null;
  }),

  setItem: jest.fn(async (key: string, value: string): Promise<void> => {
    store.set(key, value);
  }),

  removeItem: jest.fn(async (key: string): Promise<void> => {
    store.delete(key);
  }),

  clear: jest.fn(async (): Promise<void> => {
    store.clear();
  }),

  getAllKeys: jest.fn(async (): Promise<readonly string[]> => {
    return [...store.keys()];
  }),

  multiGet: jest.fn(
    async (keys: readonly string[]): Promise<readonly [string, string | null][]> => {
      return keys.map((key) => [key, store.get(key) ?? null]);
    }
  ),

  multiSet: jest.fn(async (keyValuePairs: readonly [string, string][]): Promise<void> => {
    keyValuePairs.forEach(([key, value]) => store.set(key, value));
  }),

  multiRemove: jest.fn(async (keys: readonly string[]): Promise<void> => {
    keys.forEach((key) => store.delete(key));
  }),

  /** Reset store AND jest mocks; call in beforeEach / afterEach. */
  __resetStore() {
    store.clear();
    AsyncStorage.getItem.mockClear();
    AsyncStorage.setItem.mockClear();
    AsyncStorage.removeItem.mockClear();
    AsyncStorage.clear.mockClear();
    AsyncStorage.getAllKeys.mockClear();
    AsyncStorage.multiGet.mockClear();
    AsyncStorage.multiSet.mockClear();
    AsyncStorage.multiRemove.mockClear();
  },
};

export default AsyncStorage;
