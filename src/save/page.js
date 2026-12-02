// These functions run inside the game tab (chrome.scripting.executeScript serializes them),
// so they must not use anything outside their own body: everything they need comes in as arguments.

export const SAVES_PATH = ['mw', 'dosdevices', 'c:', 'users', 'player', 'Documents', 'NFS Most Wanted'];

export async function readProfilesInPage(savesPath) {
  try {
    let dir = await navigator.storage.getDirectory();
    for (const part of savesPath) {
      dir = await dir.getDirectoryHandle(part);
    }
    const profiles = [];
    for await (const [name, handle] of dir.entries()) {
      if (handle.kind !== 'directory') {
        continue;
      }
      try {
        const file = await (await handle.getFileHandle(name)).getFile();
        profiles.push({ name, bytes: Array.from(new Uint8Array(await file.arrayBuffer())) });
      } catch {
        // A folder without a save file named after it is not a profile.
      }
    }
    return profiles;
  } catch (error) {
    return error.name === 'NotFoundError' ? [] : { error: `${error.name}: ${error.message}` };
  }
}

export async function writeProfileInPage(savesPath, name, bytes) {
  try {
    let dir = await navigator.storage.getDirectory();
    for (const part of [...savesPath, name]) {
      dir = await dir.getDirectoryHandle(part);
    }
    const writable = await (await dir.getFileHandle(name)).createWritable();
    await writable.write(new Uint8Array(bytes));
    await writable.close();
    return { ok: true };
  } catch (error) {
    return { error: error.name === 'NoModificationAllowedError' ? 'locked' : `${error.name}: ${error.message}` };
  }
}

// Copy a profile folder (its other files too, such as Presets) under a new name, with the new save file in it.
export async function copyProfileInPage(savesPath, source, target, bytes) {
  try {
    let dir = await navigator.storage.getDirectory();
    for (const part of savesPath) {
      dir = await dir.getDirectoryHandle(part);
    }
    try {
      await dir.getDirectoryHandle(target);
      return { error: 'exists' };
    } catch {
      // Free name.
    }
    const write = async (folder, name, data) => {
      const writable = await (await folder.getFileHandle(name, { create: true })).createWritable();
      await writable.write(data);
      await writable.close();
    };
    const copy = async (from, to) => {
      for await (const [name, handle] of from.entries()) {
        if (handle.kind === 'directory') {
          await copy(handle, await to.getDirectoryHandle(name, { create: true }));
        } else if (!name.startsWith(source)) {
          await write(to, name, await handle.getFile());
        }
      }
    };
    const folder = await dir.getDirectoryHandle(target, { create: true });
    await copy(await dir.getDirectoryHandle(source), folder);
    await write(folder, target, new Uint8Array(bytes));
    return { ok: true };
  } catch (error) {
    return { error: `${error.name}: ${error.message}` };
  }
}
