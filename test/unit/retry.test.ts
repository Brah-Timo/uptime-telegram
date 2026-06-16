import { withRetry, sleep, attempt } from '../../src/utils/retry';

describe('withRetry()', () => {
  it('should return result on first success', async () => {
    const fn = jest.fn().mockResolvedValue('success');
    const result = await withRetry(fn, { retries: 3 });
    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('should retry on failure and succeed on 3rd attempt', async () => {
    let callCount = 0;
    const fn = jest.fn().mockImplementation(() => {
      callCount++;
      if (callCount < 3) throw new Error('fail');
      return Promise.resolve('ok');
    });

    const result = await withRetry(fn, { retries: 3, minTimeout: 10, maxTimeout: 50 });
    expect(result).toBe('ok');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('should throw after exhausting retries', async () => {
    const fn = jest.fn().mockRejectedValue(new Error('always fails'));
    await expect(withRetry(fn, { retries: 2, minTimeout: 10, maxTimeout: 50 }))
      .rejects.toThrow('always fails');
    expect(fn).toHaveBeenCalledTimes(3); // initial + 2 retries
  });

  it('should abort immediately when shouldRetry returns false', async () => {
    const fn = jest.fn().mockRejectedValue(new Error('no retry'));
    await expect(
      withRetry(fn, {
        retries: 5,
        shouldRetry: () => false,
      }),
    ).rejects.toThrow('no retry');
    expect(fn).toHaveBeenCalledTimes(1); // no retries
  });

  it('should call onRetry callback with error and attempt number', async () => {
    const onRetry = jest.fn();
    const fn = jest.fn()
      .mockRejectedValueOnce(new Error('fail1'))
      .mockResolvedValue('ok');

    await withRetry(fn, { retries: 2, minTimeout: 10, onRetry });
    expect(onRetry).toHaveBeenCalledWith(expect.any(Error), 1);
  });
});

describe('sleep()', () => {
  it('should resolve after approximately the specified time', async () => {
    jest.useFakeTimers();
    const promise = sleep(1000);
    jest.advanceTimersByTime(1000);
    await expect(promise).resolves.toBeUndefined();
    jest.useRealTimers();
  });
});

describe('attempt()', () => {
  it('should return result on success', async () => {
    const result = await attempt(() => Promise.resolve(42));
    expect(result).toBe(42);
  });

  it('should return null on failure without throwing', async () => {
    const result = await attempt(() => Promise.reject(new Error('fail')));
    expect(result).toBeNull();
  });
});
