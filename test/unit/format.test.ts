import {
  formatDuration,
  escapeTelegramMarkdown,
  displayUrl,
  truncate,
  formatUptime,
  statusBadge,
} from '../../src/utils/format';

describe('format utilities', () => {

  describe('formatDuration()', () => {
    it('should format 0ms', ()      => expect(formatDuration(0)).toBe('0s'));
    it('should format 500ms', ()    => expect(formatDuration(500)).toBe('500ms'));
    it('should format 30s', ()      => expect(formatDuration(30_000)).toBe('30.0s'));
    it('should format 1m', ()       => expect(formatDuration(60_000)).toBe('1m'));
    it('should format 1m 30s', ()   => expect(formatDuration(90_000)).toBe('1m 30s'));
    it('should format 2h 5m', ()    => expect(formatDuration(7_500_000)).toBe('2h 5m'));
    it('should handle negative ms', () => expect(formatDuration(-1)).toBe('0s'));
  });

  describe('escapeTelegramMarkdown()', () => {
    it('should escape dots', () =>
      expect(escapeTelegramMarkdown('hello.world')).toBe('hello\\.world'));

    it('should escape dashes', () =>
      expect(escapeTelegramMarkdown('my-site')).toBe('my\\-site'));

    it('should escape parentheses', () =>
      expect(escapeTelegramMarkdown('func()')).toBe('func\\(\\)'));

    it('should escape underscores', () =>
      expect(escapeTelegramMarkdown('_italic_')).toBe('\\_italic\\_'));

    it('should return empty string for empty input', () =>
      expect(escapeTelegramMarkdown('')).toBe(''));
  });

  describe('displayUrl()', () => {
    it('should strip https://', () =>
      expect(displayUrl('https://myapp.com/path')).toBe('myapp.com/path'));

    it('should strip http://', () =>
      expect(displayUrl('http://api.example.com')).toBe('api.example.com'));

    it('should not modify URL without scheme', () =>
      expect(displayUrl('myapp.com')).toBe('myapp.com'));
  });

  describe('truncate()', () => {
    it('should not truncate short strings', () =>
      expect(truncate('hello', 10)).toBe('hello'));

    it('should truncate long strings with ellipsis', () =>
      expect(truncate('hello world long text', 10)).toBe('hello w...'));

    it('should handle exact length', () =>
      expect(truncate('exact', 5)).toBe('exact'));
  });

  describe('statusBadge()', () => {
    it('should return UP badge', () =>
      expect(statusBadge('up')).toBe('🟢 UP'));

    it('should return DOWN badge', () =>
      expect(statusBadge('down')).toBe('🔴 DOWN'));

    it('should return UNKNOWN badge', () =>
      expect(statusBadge('unknown')).toBe('⚪ UNKNOWN'));

    it('should handle uppercase input', () =>
      expect(statusBadge('UP')).toBe('🟢 UP'));
  });

  describe('formatUptime()', () => {
    it('should show trophy for 100%', () =>
      expect(formatUptime(100)).toContain('🏆'));

    it('should show green for >= 99.9%', () =>
      expect(formatUptime(99.9)).toContain('🏆'));

    it('should show green check for 99.5%', () =>
      expect(formatUptime(99.5)).toContain('✅'));

    it('should show warning for 97%', () =>
      expect(formatUptime(97)).toContain('⚠️'));

    it('should show red for 90%', () =>
      expect(formatUptime(90)).toContain('🔴'));
  });
});
