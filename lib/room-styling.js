const frameColors = ['theme', 'cream', 'blush', 'cherry', 'sage', 'lilac', 'ink'];
const photoFilters = ['theme', 'original', 'mono', 'warm', 'cool', 'faded'];
const frameThemes = ['classic', 'christmas', 'valentine', 'halloween', 'retro', 'pink-dots', 'paper-notes', 'midnight-lace', 'pocket-arcade', 'cartoon-club', 'berry-picnic'];

function roomStylingPatch(data) {
  const patch = {};
  if (frameThemes.includes(data?.theme)) patch.theme = data.theme;
  if (frameColors.includes(data?.frameColor)) patch.frameColor = data.frameColor;
  if (photoFilters.includes(data?.photoFilter)) patch.photoFilter = data.photoFilter;
  return patch;
}

module.exports = { roomStylingPatch };
