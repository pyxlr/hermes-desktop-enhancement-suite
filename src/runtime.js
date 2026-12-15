export function startFeatures(ctx, features) {
  const cleanups = [];
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    const errors = [];
    for (const cleanup of cleanups.reverse()) {
      try {
        cleanup();
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length) throw new AggregateError(errors, 'HDES cleanup failed');
  };

  ctx.onDispose(dispose);
  try {
    for (const feature of features) {
      const cleanup = feature.register(ctx);
      if (typeof cleanup === 'function') cleanups.push(cleanup);
    }
  } catch (error) {
    try {
      dispose();
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], 'HDES initialization failed');
    }
    throw error;
  }
  return dispose;
}
