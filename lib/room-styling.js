const frameColors = ['theme', 'cream', 'blush', 'cherry', 'sage', 'lilac', 'ink'];
const photoFilters = ['theme', 'original', 'mono', 'warm', 'cool', 'faded'];

function roomStylingPatch(data) {
  const patch = {};
  if (frameColors.includes(data?.frameColor)) patch.frameColor = data.frameColor;
  if (photoFilters.includes(data?.photoFilter)) patch.photoFilter = data.photoFilter;
  return patch;
}

module.exports = { roomStylingPatch };
