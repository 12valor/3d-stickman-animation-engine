export function alignWords(words, { fps, totalFrames }) {
  if (!Array.isArray(words) || !Number.isSafeInteger(fps) || fps <= 0 ||
      !Number.isSafeInteger(totalFrames) || totalFrames <= 0) {
    throw new TypeError('Expected timestamp rows, FPS and total frames');
  }
  let previousEnd = 0;
  let previousEndSeconds = 0;
  return words.map((word, index) => {
    const nextStart = words[index + 1]?.start;
    const endSeconds = word.end ?? nextStart ?? totalFrames / fps;
    if (typeof word.text !== 'string' || !word.text.trim() || !Number.isFinite(word.start) ||
        !Number.isFinite(endSeconds) || word.start < 0 || endSeconds <= word.start ||
        (index > 0 && (words[index - 1].start >= word.start || word.start + 1 / fps < previousEndSeconds))) {
      throw new RangeError('Invalid narration timestamp at word ' + index);
    }
    const start = Math.max(previousEnd, Math.round(word.start * fps));
    const end = Math.max(start + 1, Math.round(endSeconds * fps));
    if (end > totalFrames) throw new RangeError('Narration word ' + index + ' extends past the production');
    previousEnd = end;
    previousEndSeconds = endSeconds;
    return { ...word, start, end };
  });
}

export function buildCaptionCues(words, { fps, maxWords = 5, maxChars = 34, gapSeconds = 0.27 } = {}) {
  if (!Array.isArray(words) || !Number.isSafeInteger(fps) || fps <= 0) throw new TypeError('Expected frame-aligned words and FPS');
  const cues = [];
  let group = [];
  function flush() {
    if (!group.length) return;
    cues.push({
      id: 'caption-' + (cues.length + 1), start: group[0].start, end: group.at(-1).end,
      text: group.map(({ text }) => text).join(' '), words: group,
    });
    group = [];
  }
  for (const word of words) {
    const previous = group.at(-1);
    const length = word.text.length + group.reduce((sum, entry) => sum + entry.text.length + 1, 0);
    if (previous && (word.start - previous.end >= fps * gapSeconds || /[.!?;:]$/.test(previous.text) ||
        length > maxChars || group.length >= maxWords)) flush();
    group.push(word);
  }
  flush();
  return cues;
}

export function drawCaption(ctx, cue, frame, {
  width, height, avoid, fixedBottom = false, font = 'Inter, Arial, sans-serif', style = 'phrase',
}) {
  if (!cue || frame < cue.start || frame >= cue.end) return;
  const singleWord = style === 'word-outline';
  const words = cue.words?.length ? cue.words : [{ text: cue.text, start: cue.start, end: cue.end }];
  const marks = singleWord ? words.filter((word) => word.start <= frame && frame < word.end).slice(0, 1) : words;
  if (!marks.length) return;
  const fontSize = Math.min(width * (singleWord ? 0.075 : 0.064), height * 0.055);
  const vertical = height > width;
  const safeWidth = width * (vertical ? 0.75 : 0.86);
  const center = width * (vertical && !fixedBottom ? 0.46 : 0.5);
  const lower = height * (vertical ? 0.76 : 0.84);
  const upper = height * (vertical ? 0.19 : 0.17);
  const lineHeight = fontSize * 1.18;
  ctx.save();
  ctx.font = '800 ' + fontSize + 'px ' + font;
  const gap = ctx.measureText(' ').width;
  const rows = [{ words: [], width: 0 }];
  for (const word of marks) {
    const measured = Math.min(ctx.measureText(word.text).width, safeWidth);
    let row = rows.at(-1);
    if (row.words.length && row.width + gap + measured > safeWidth) {
      row = { words: [], width: 0 };
      rows.push(row);
    }
    if (row.words.length) row.width += gap;
    row.words.push({ word, measured });
    row.width += measured;
  }
  const contentHeight = rows.length * lineHeight;
  const left = center - Math.max(...rows.map((row) => row.width)) / 2;
  const right = center * 2 - left;
  const collides = (y) => avoid && left < (avoid.x + avoid.width) * width &&
    avoid.x * width < right && y + contentHeight / 2 > avoid.y * height &&
    y - contentHeight / 2 < (avoid.y + avoid.height) * height;
  const preferred = !fixedBottom && cue.placement === 'upper' ? upper : lower;
  const alternative = preferred === upper ? lower : upper;
  const y = !fixedBottom && collides(preferred) && !collides(alternative) ? alternative : preferred;
  const anchorRow = fixedBottom ? rows.length - 1 : (rows.length - 1) / 2;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, fontSize * 0.14);
  ctx.strokeStyle = '#161312';
  rows.forEach((row, index) => {
    let x = center - row.width / 2;
    const baseline = y + (index - anchorRow) * lineHeight;
    for (const { word, measured } of row.words) {
      ctx.fillStyle = !singleWord && word.emphasis && word.start <= frame && frame < word.end ? '#ffe984' : '#ffffff';
      ctx.strokeText(word.text, x, baseline, measured);
      ctx.fillText(word.text, x, baseline, measured);
      x += measured + gap;
    }
  });
  ctx.restore();
}
