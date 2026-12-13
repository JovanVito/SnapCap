const frameColors = ['theme', 'cream', 'blush', 'cherry', 'sage', 'lilac', 'ink', 'custom'];
const photoFilters = ['theme', 'original', 'mono', 'warm', 'cool', 'faded'];
const frameThemes = ['classic', 'christmas', 'valentine', 'halloween', 'retro', 'pink-dots', 'paper-notes', 'midnight-lace', 'pocket-arcade', 'cartoon-club', 'berry-picnic', 'scrapbook-party', 'ribbon-diary'];

const frameOptions = {
  framePattern: ['theme', 'plain', 'dots', 'grid', 'gingham', 'stripes'],
  frameTrim: ['theme', 'plain', 'mat', 'tape', 'stitch'],
  frameArrangement: ['theme', 'grid', 'collage'],
};

function roomStylingPatch(data) {
  const patch = {};
  if (frameThemes.includes(data?.theme)) patch.theme = data.theme;
  if (frameColors.includes(data?.frameColor)) patch.frameColor = data.frameColor;
  if (photoFilters.includes(data?.photoFilter)) patch.photoFilter = data.photoFilter;
  for (const [key, allowed] of Object.entries(frameOptions)) {
    if (allowed.includes(data?.[key])) patch[key] = data[key];
  }
  if (typeof data?.customFrameColor === 'string' && /^#[0-9a-f]{6}$/i.test(data.customFrameColor)) {
    patch.customFrameColor = data.customFrameColor.toLowerCase();
  }
  if (typeof data?.frameCaption === 'string') {
    patch.frameCaption = data.frameCaption.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 42);
  }
  return patch;
}

module.exports = { roomStylingPatch };
