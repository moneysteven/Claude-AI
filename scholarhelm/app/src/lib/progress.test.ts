import { describe, expect, it } from 'vitest';
import { DEFAULT_CUTOFFS, gradeColour } from './gradeColour';
import { averageCaption, flagTopics, initials, legendItems, progressHeader, ringDash, scoreText, summaryLine, topicName, trendText, weakTopics } from './progress';

const kid = { id: 'k', first_name: 'Kemar', last_name: 'Demofamily', school: 'Demo High School' };
const term = { id: 't', no: 2, name: 'Easter term', starts_on: '2027-01-06', ends_on: '2027-04-01' };

describe('Progress (Checkpoint 5)', () => {
  it('header: "Term N · name", or the name alone without terms', () => {
    expect(progressHeader({ term, student: kid })).toBe('Term 2 · Kemar Demofamily');
    expect(progressHeader({ term: null, student: kid })).toBe('Kemar Demofamily');
  });

  it('trend words: up, down, steady, or nothing', () => {
    expect(trendText({ points: 4, early_average: 78, since: '' })).toBe('Up 4% this term');
    expect(trendText({ points: -3, early_average: 80, since: '' })).toBe('Down 3% this term');
    expect(trendText({ points: 0, early_average: 80, since: '' })).toBe('Steady this term');
    expect(trendText(null)).toBeNull();
  });

  it('the line under the legend leaves out what cannot be worked out (never invents)', () => {
    expect(summaryLine({ trend: { points: 4, early_average: 1, since: '' }, attendance: { percent: 96, days: 50 } })).toBe('Up 4% this term · 96% attendance');
    expect(summaryLine({ trend: null, attendance: { percent: 96, days: 50 } })).toBe('96% attendance');
    expect(summaryLine({ trend: { points: -2, early_average: 1, since: '' }, attendance: null })).toBe('Down 2% this term');
    expect(summaryLine({ trend: null, attendance: null })).toBeNull();
  });

  it('caption counts subjects', () => {
    expect(averageCaption(6)).toBe('Term average · 6 subjects');
    expect(averageCaption(1)).toBe('Term average · 1 subject');
  });

  it('legend comes from the school\'s own cut-offs', () => {
    expect(legendItems({ good: 75, watch: 55 }).map((l) => l.text)).toEqual(['Good · 75%+', 'Watch · 55–74%', 'Support · under 55%']);
    expect(legendItems({ good: 80, watch: 60 }).map((l) => l.text)).toEqual(['Good · 80%+', 'Watch · 60–79%', 'Support · under 60%']);
  });

  it('topics: weakest first, each with its band and word; weak = Watch and Support', () => {
    const topics = [{ topic: 'Decimals', average: 66, count: 1 }, { topic: null, average: 90, count: 2 }, { topic: 'Number patterns', average: 40, count: 1 }];
    const all = flagTopics(topics, DEFAULT_CUTOFFS);
    expect(all.map((t) => [topicName(t.topic), t.band, t.word])).toEqual([
      ['Number patterns', 'support', 'Support'], ['Decimals', 'watch', 'Watch'], ['Other work', 'good', 'Good']]);
    expect(weakTopics(topics, DEFAULT_CUTOFFS).map((t) => t.topic)).toEqual(['Number patterns', 'Decimals']);
    // A school that moves Good to 92 makes 90 a Watch topic.
    expect(weakTopics(topics, { ...DEFAULT_CUTOFFS, grade: { good: 92, watch: 55 } }).length).toBe(3);
  });

  it('the ring\'s colour is the band of the number shown (74 Watch, 75 Good, 54 Support)', () => {
    expect(gradeColour(75)!.band).toBe('good');
    expect(gradeColour(74)!.band).toBe('watch');
    expect(gradeColour(54)!.band).toBe('support');
  });

  it('ring dash: the gap is the part not reached, clamped to 0 to 100', () => {
    const r = 100;
    const c = 2 * Math.PI * r;
    expect(ringDash(82, r).offset).toBeCloseTo(c * 0.18);
    expect(ringDash(120, r).offset).toBe(0);
    expect(ringDash(-5, r).offset).toBeCloseTo(c);
    expect(ringDash(Number.NaN, r).offset).toBeCloseTo(c);
  });

  it('initials and scores', () => {
    expect(initials('Devon Sampleton')).toBe('DS');
    expect(initials(null)).toBe('');
    expect(scoreText(17, 20)).toBe('17/20');
    expect(scoreText(17.5, 50)).toBe('17.5/50');
  });
});
