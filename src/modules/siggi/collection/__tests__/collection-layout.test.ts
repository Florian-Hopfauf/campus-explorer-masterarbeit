import {
  CELL_HEIGHT_PX,
  CELL_WIDTH_PX,
  cellRect,
  cellWorldPosition,
  gridSize,
  orthoFrustum,
} from '../collection-layout';

describe('gridSize', () => {
  it('lays out 5 figures as 2 columns / 3 rows', () => {
    expect(gridSize(5)).toEqual({
      columns: 2,
      rows: 3,
      widthPx: 2 * CELL_WIDTH_PX,
      heightPx: 3 * CELL_HEIGHT_PX,
    });
  });

  it('lays out 1 figure as 1 column / 1 row', () => {
    expect(gridSize(1)).toEqual({
      columns: 1,
      rows: 1,
      widthPx: CELL_WIDTH_PX,
      heightPx: CELL_HEIGHT_PX,
    });
  });

  it('handles an empty collection without a broken grid', () => {
    const size = gridSize(0);
    expect(size.columns).toBe(1);
    expect(size.rows).toBe(0);
    expect(size.heightPx).toBe(0);
  });
});

describe('row placement', () => {
  it('places cells 0 and 1 on the same row, cell 2 one row below', () => {
    const rect0 = cellRect(0, 5);
    const rect1 = cellRect(1, 5);
    const rect2 = cellRect(2, 5);
    expect(rect0.top).toBe(rect1.top);
    expect(rect2.top).toBeGreaterThan(rect0.top);

    const [, y0] = cellWorldPosition(0, 5);
    const [, y1] = cellWorldPosition(1, 5);
    const [, y2] = cellWorldPosition(2, 5);
    expect(y0).toBe(y1);
    // World y grows up, pixel top grows down, so row 2 has a smaller y.
    expect(y2).toBeLessThan(y0);
  });
});

describe('pixel/world alignment invariant', () => {
  it('keeps each cell at the same relative position in the pixel grid and the world frustum', () => {
    const count = 5;
    const { widthPx, heightPx } = gridSize(count);
    const frustum = orthoFrustum(count);
    const frustumWidth = frustum.right - frustum.left;
    const frustumHeight = frustum.top - frustum.bottom;

    for (let index = 0; index < count; index++) {
      const rect = cellRect(index, count);
      const [worldX, worldY] = cellWorldPosition(index, count);

      const relativePixelX = (rect.left + rect.width / 2) / widthPx;
      const relativeWorldX = (worldX - frustum.left) / frustumWidth;
      expect(relativeWorldX).toBeCloseTo(relativePixelX);

      // Pixel y grows downward, world y grows upward, so flip one side.
      const relativePixelY = (rect.top + rect.height / 2) / heightPx;
      const relativeWorldYFromTop = (frustum.top - worldY) / frustumHeight;
      expect(relativeWorldYFromTop).toBeCloseTo(relativePixelY);
    }
  });
});

describe('invalid index', () => {
  it('throws for an index outside [0, count)', () => {
    expect(() => cellRect(5, 5)).toThrow();
    expect(() => cellRect(-1, 5)).toThrow();
    expect(() => cellWorldPosition(5, 5)).toThrow();
  });
});
