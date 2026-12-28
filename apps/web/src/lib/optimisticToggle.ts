export class OptimisticToggleGuard {
  private inFlight = new Set<string>();

  async run<T>(params: {
    key: string;
    optimisticNext: T;
    previous?: T;
    apply: (value: T) => void;
    request: () => Promise<unknown>;
    onError?: (err: unknown) => void;
  }): Promise<boolean> {
    if (this.inFlight.has(params.key)) return false;
    this.inFlight.add(params.key);
    const rollbackVal =
      params.previous !== undefined
        ? params.previous
        : (typeof params.optimisticNext === 'boolean' ? (!params.optimisticNext as unknown as T) : params.optimisticNext);

    params.apply(params.optimisticNext);
    try {
      await params.request();
      return true;
    } catch (err) {
      params.apply(rollbackVal);
      params.onError?.(err);
      return false;
    } finally {
      this.inFlight.delete(params.key);
    }
  }
}
