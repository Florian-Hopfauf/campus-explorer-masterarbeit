// One 3D canvas for all figures under an RN tile overlay; works only if the
// pixel grid and the world grid have identical proportions, defined here.

export const COLLECTION_COLUMNS = 2;

export const CELL_WIDTH_PX = 140;
export const CELL_HEIGHT_PX = 168;

/** A model fitted to 2.2 units fits with padding. */
export const CELL_WIDTH_WORLD = 3;

/** Same aspect ratio as the pixel cell. */
export const CELL_HEIGHT_WORLD = CELL_WIDTH_WORLD * (CELL_HEIGHT_PX / CELL_WIDTH_PX);

export interface GridSize {
  columns: number;
  rows: number;
  widthPx: number;
  heightPx: number;
}

export interface CellRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** `columns` is capped at `count`, so a short grid has no empty columns. */
export function gridSize(count: number, columns?: number): GridSize {
  const requested = columns ?? COLLECTION_COLUMNS;
  const columnCount = Math.min(Math.max(requested, 1), Math.max(count, 1));
  const rows = Math.max(Math.ceil(count / columnCount), 0);
  return {
    columns: columnCount,
    rows,
    widthPx: columnCount * CELL_WIDTH_PX,
    heightPx: rows * CELL_HEIGHT_PX,
  };
}

function assertValidIndex(index: number, count: number): void {
  if (!Number.isInteger(index) || index < 0 || index >= count) {
    throw new Error(
      `collection-layout: index ${index} is out of range for count ${count}`
    );
  }
}

/** Pixels, origin top-left. */
export function cellRect(index: number, count: number, columns?: number): CellRect {
  assertValidIndex(index, count);
  const { columns: columnCount } = gridSize(count, columns);
  const col = index % columnCount;
  const row = Math.floor(index / columnCount);
  return {
    left: col * CELL_WIDTH_PX,
    top: row * CELL_HEIGHT_PX,
    width: CELL_WIDTH_PX,
    height: CELL_HEIGHT_PX,
  };
}

/** World [x, y], origin at grid center, y up. */
export function cellWorldPosition(
  index: number,
  count: number,
  columns?: number
): [number, number] {
  assertValidIndex(index, count);
  const { columns: columnCount, rows } = gridSize(count, columns);
  const col = index % columnCount;
  const row = Math.floor(index / columnCount);
  const x = (col - (columnCount - 1) / 2) * CELL_WIDTH_WORLD;
  const y = ((rows - 1) / 2 - row) * CELL_HEIGHT_WORLD;
  return [x, y];
}

export function orthoFrustum(
  count: number,
  columns?: number
): { left: number; right: number; top: number; bottom: number } {
  const { columns: columnCount, rows } = gridSize(count, columns);
  const halfWidth = (columnCount * CELL_WIDTH_WORLD) / 2;
  const halfHeight = (rows * CELL_HEIGHT_WORLD) / 2;
  return { left: -halfWidth, right: halfWidth, top: halfHeight, bottom: -halfHeight };
}
