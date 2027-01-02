# Hexagonal grid (issue #19)

- Each map chooses its shape in the editor: squares or pointy-topped hexagons (odd rows shifted right). `Grid.hex` travels with the scene and saved tables; geometry lives in `packages/world/src/hex.ts`.
- Movement, path finding, ranges, line of sight, light, fog, doors, points of interest, spell areas, ruler, map editor and board follow the shape. On hex maps fog art is cut hexagon by hexagon.
- `move` accepts four diagonal directions, valid only on hex maps.
- Not covered: mouse grid alignment is off for hex (type size and origin); the map generator and Universal VTT import still think in squares; flat-topped hexagons.
