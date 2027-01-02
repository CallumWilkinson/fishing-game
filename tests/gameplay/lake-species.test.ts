import { expect, test } from 'vitest';
import { drawLakeFish } from '../../src/sim/lake-species';

test.each([
  [634785765, 'roach', 'Roach', 'small', 162, 179, 1013904223],
  [1060512166, 'perch', 'Perch', 'small', 295, 689, 3161720776],
  [2134253990, 'tench', 'Tench', 'small', 348, 792, 4235462600],
  [3856011237, 'common-carp', 'Common carp', 'large-common', 844, 7914, 4235129695],
  [1911964968, 'brown-trout', 'Brown trout', 'large-common', 571, 2762, 3162386586],
])(
  'Given_SeedAtSpeciesIntervalStart_%s_When_DrawingFish_Then_ExpectedSpeciesSizeAndRngAreSelected',
  (seed, speciesId, name, encounter, lengthMm, weightGrams, randomState) => {
    // Given
    // These seeds were calculated using the inverse LCG and the interval boundaries.
    const input = seed;
    // When
    const result = drawLakeFish(input);
    // Then
    expect(result).toEqual({
      fish: { speciesId, name, encounter, lengthMm, weightGrams },
      randomState,
    });
  },
);

test('Given_OneSeed_When_DrawingTwice_Then_TheCompleteFishAndRngRepeat', () => {
  // Given
  const seed = 42;
  // When
  const a = drawLakeFish(seed);
  const b = drawLakeFish(seed);
  // Then
  expect(a).toEqual(b);
});
