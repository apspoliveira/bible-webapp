import { applyWindow, canPlay, clipRange, clock, filterAndSort, lineOfMoment, mediaHref, nearVerses, shortClock, WHOLE_VIDEO, type Video } from './study-media';

const video = (over: Partial<Video>): Video => ({ id: 'a', title: 'T', lineCount: 1, refs: [], hits: [], ...over });

describe('clock', () => {
  it('formats minutes and hours', () => {
    expect(clock(65)).toBe('1:05');
    expect(clock(3725)).toBe('1:02:05');
    expect(shortClock(-45)).toBe('45 s');
    expect(shortClock(125)).toBe('2:05');
  });
});

describe('links and clips', () => {
  it('opens YouTube and files at the moment', () => {
    expect(mediaHref(video({ videoId: 'x' }), 30)).toBe('https://www.youtube.com/watch?v=x&t=30s');
    expect(mediaHref(video({ media: 'http://m/a.mp3' }), 30)).toBe('http://m/a.mp3#t=30');
    expect(mediaHref(video({ platform: 'amara', url: 'http://p' }), 30)).toBe('http://p');
  });
  it('knows what can be played', () => {
    expect(canPlay(video({ videoId: 'x' }))).toBe(true);
    expect(canPlay(video({ platform: 'amara', media: 'm' }))).toBe(false);
    expect(canPlay(video({}))).toBe(false);
  });
  it('plays 30 s before to 30 s after the paragraph', () => {
    expect(clipRange(100, 'a '.repeat(46))).toEqual({ from: 70, to: 150 });
    expect(clipRange(10, '')).toEqual({ from: 0, to: 40 });
  });
  it('finds the paragraph of a second', () => {
    const t = { lines: ['a', 'b', 'c'], starts: [0, 30, 60] };
    expect(lineOfMoment(t, 45)).toBe(1);
    expect(lineOfMoment(t, 60)).toBe(2);
    expect(lineOfMoment({ lines: [], starts: [] }, 5)).toBe(-1);
  });
});

describe('nearby verses', () => {
  const v = video({
    lineCount: 3,
    hits: [{ line: 1, start: 100, text: 'x', refs: ['1.1.1'], allRefs: ['1.1.1'], near: [{ line: 2, start: 130, text: 'y', refs: ['2.2.2', '1.1.1'] }, { line: 3, start: 700, text: 'z', refs: ['3.3.3'] }] }],
  });
  const own = new Set(['1.1.1']);
  it('keeps only the moments inside the window and counts the other verses', () => {
    const [w] = applyWindow([v], own, { before: 60, after: 60 });
    expect(w.hits[0].near).toHaveLength(1);
    expect(w.nearCount).toBe(1);
    expect(applyWindow([v], own, { before: WHOLE_VIDEO, after: WHOLE_VIDEO })[0].nearCount).toBe(2);
  });
  it('lists them in Bible order with their distance', () => {
    expect(nearVerses(v, own)).toEqual([{ ref: '2.2.2', when: 30 }, { ref: '3.3.3', when: 600 }]);
  });
});

describe('filter and sort', () => {
  const a = video({ id: 'a', title: 'Graça', channel: 'Zed', lineCount: 2, nearCount: 1 });
  const b = video({ id: 'b', title: 'Fé', channel: 'Abel', lineCount: 5, nearCount: 0 });
  it('filters by words in title, channel or quote', () => expect(filterAndSort([a, b], 'graça', 'near').map((x) => x.id)).toEqual(['a']));
  it('sorts by nearby verses, moments or channel', () => {
    expect(filterAndSort([a, b], '', 'near').map((x) => x.id)).toEqual(['a', 'b']);
    expect(filterAndSort([a, b], '', 'moments').map((x) => x.id)).toEqual(['b', 'a']);
    expect(filterAndSort([a, b], '', 'channel').map((x) => x.id)).toEqual(['b', 'a']);
  });
});
