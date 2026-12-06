const scratchName = /^ytms-sabr-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

export async function scratchFiles(clean = false) {
  const root = await navigator.storage.getDirectory();
  const result = { bytes: 0, count: 0, failed: 0 };
  for await (const directory of root.values()) {
    if (directory.kind !== "directory" || !scratchName.test(directory.name)) continue;
    await navigator.locks.request(directory.name, { ifAvailable: true }, async (lock) => {
      if (!lock) return;
      try {
        const current = await root.getDirectoryHandle(directory.name);
        let bytes = 0;
        for await (const entry of current.values()) {
          if (entry.kind === "file") bytes += (await entry.getFile()).size;
        }
        if (clean) await root.removeEntry(directory.name, { recursive: true });
        result.bytes += bytes;
        result.count++;
      } catch (error) {
        if (error.name !== "NotFoundError") result.failed++;
      }
    });
  }
  return result;
}
