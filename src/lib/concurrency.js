/** Runs `worker` over `items` with at most `limit` calls in flight. */
export const mapLimit = async (items, limit, worker) => {
  const results = new Array(items.length);
  let next = 0;

  const run = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await worker(items[index], index);
    }
  };

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
};
