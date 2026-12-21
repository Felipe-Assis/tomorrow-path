const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { promisify } = require("node:util");
const { origin, isLocalFolder } = require("./rooms");

const MAX_CHUNK = 1024 * 1024;
const statOptions = { bigint: true, throwIfNoEntry: false };
const contentOrigin = origin("content");

class SaveError extends Error {}
function requireThat(condition, code) {
  if (!condition) throw new SaveError(code);
}

function contentURL(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" && parsed.origin === contentOrigin &&
      !parsed.username && !parsed.password;
  } catch { return false; }
}

function sameFile(a, b) {
  return a && b && a.ino !== 0n && a.ino === b.ino &&
    a.dev === b.dev && a.birthtimeNs === b.birthtimeNs;
}

function validBytes(bytes) {
  return Number.isSafeInteger(bytes) && bytes > 0;
}

function validName(name) {
  return typeof name === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}\.webm$/.test(name) &&
    !/^(con|prn|aux|nul|com[0-9]|lpt[0-9])\./i.test(name);
}

function webmHeader(header) {
  // Confere o DocType no cabeçalho EBML. O navegador produz os quadros e o áudio.
  if (header.length < 5 || header.readUInt32BE(0) !== 0x1a45dfa3) return false;
  let offset = 4;
  function vint() {
    const first = header[offset++];
    if (!first) return -1;
    const more = Math.clz32(first) - 24;
    if (more > 3 || offset + more > header.length) return -1;
    let value = first & (0x7f >> more);
    for (let i = 0; i < more; i++) value = value * 256 + header[offset++];
    return value;
  }
  const size = vint();
  const end = offset + size;
  if (size < 0 || end > header.length) return false;
  while (offset < end) {
    const docType = header[offset] === 0x42 && header[offset + 1] === 0x82;
    const id = vint();
    const length = vint();
    if (id < 0 || length < 0 || offset + length > end) return false;
    if (docType) return length === 4 && header.toString("latin1", offset, offset + length) === "webm";
    offset += length;
  }
  return false;
}

function createContentSave({ contentWindow, chooseDirectory, showMessageBox, isLocal = isLocalFolder, io = fs }) {
  const write = promisify(io.writeFile);
  const sync = promisify(io.fsync);
  let visit;
  let active;
  let stopping = false;

  function removePartial(job) {
    if (!job.partial) return;
    const entry = io.lstatSync(job.partial, statOptions);
    if (entry) {
      requireThat(sameFile(entry, job.identity), "folder-changed");
      io.unlinkSync(job.partial);
    }
    job.partial = undefined;
  }

  function release(job) {
    if (active === job) active = undefined;
    if (job.fd === undefined) return;
    // No Windows, conserve o descritor aberto até remover o nosso nome temporário.
    try {
      job.identity ??= io.fstatSync(job.fd, statOptions);
      removePartial(job);
    } catch { /* Tente remover de novo após fechar o descritor. */ }
    try { io.closeSync(job.fd); }
    catch { job.cleanupFailed = true; }
    job.fd = undefined;
    try { removePartial(job); }
    catch {
      job.cleanupFailed = true;
      // Um antivírus ou outro leitor pode bloquear por um instante só o nome parcial.
      if (job.identity) setTimeout(() => {
        try { removePartial(job); } catch { /* Preserve qualquer entrada de outra identidade. */ }
      }, 250).unref();
    }
  }

  async function cancel(job) {
    job.abort.abort();
    if (job.pending) await job.pending.catch(() => {});
    if (active === job) release(job);
    requireThat(!job.cleanupFailed, "write-failed");
  }

  async function revoke() {
    const previous = visit;
    visit = undefined;
    previous?.receiptAbort.abort();
    const job = active;
    if (!job) return;
    const cancelled = cancel(job).catch(() => {});
    // Um seletor de pasta ainda aberto não impede a saída do aplicativo.
    if (job.fd !== undefined) await cancelled;
  }

  function attach(window) {
    const contents = window.webContents;
    let loadingDocument = false;
    let closing = false;
    const invalidate = () => { if (contentWindow() === window) void revoke(); };
    const activate = (url) => {
      if (closing || contentWindow() !== window) return;
      void revoke();
      if (!stopping && contentURL(url)) visit = { window, url, receiptAbort: new AbortController() };
    };
    const documentLoaded = (url) => {
      loadingDocument = false;
      activate(url);
    };
    const resumeAbortedVisit = (isMainFrame) => {
      if (isMainFrame && loadingDocument && !closing && contentWindow() === window &&
          !contents.isDestroyed()) documentLoaded(contents.getURL());
    };
    contents.on("did-start-navigation", ({ isMainFrame, isSameDocument }) => {
      if (!isMainFrame) return;
      if (!isSameDocument) loadingDocument = true;
      invalidate();
    });
    contents.on("did-navigate", (_event, url) => documentLoaded(url));
    contents.on("did-navigate-in-page", (_event, url, isMainFrame) => {
      if (isMainFrame && !loadingDocument) activate(url);
    });
    contents.on("did-stop-loading", () => {
      if (loadingDocument && !contents.isLoadingMainFrame()) resumeAbortedVisit(true);
    });
    contents.on("render-process-gone", () => { loadingDocument = false; invalidate(); });
    const close = () => { closing = true; loadingDocument = false; invalidate(); };
    window.on("close", close);
    window.on("closed", close);
    return resumeAbortedVisit;
  }

  function context(event) {
    const current = visit;
    const frame = event.senderFrame;
    const allowed = () => current && visit === current && current.window === contentWindow() &&
      !current.window.isDestroyed() && current.window.webContents === event.sender &&
      frame && !frame.detached && frame === event.sender.mainFrame &&
      frame.origin === contentOrigin && frame.url === current.url && event.sender.getURL() === current.url;
    function assert(job) {
      requireThat(allowed(), "forbidden");
      if (job) requireThat(!job.abort.signal.aborted, "cancelled");
    }
    assert();
    return { current, assert };
  }

  function queueReceipt(context, detail) {
    const { window, receiptAbort } = context.current;
    const { signal } = receiptAbort;
    if (signal.aborted) return;
    const pending = setImmediate(() => {
      signal.removeEventListener("abort", discard);
      try {
        context.assert();
        void Promise.resolve(showMessageBox(window, {
          type: "info", title: "Content Room", message: "Vídeo salvo", detail,
          buttons: ["Fechar"], defaultId: 0, cancelId: 0, noLink: true, signal,
        })).catch(() => {});
      } catch { /* O comprovante nunca altera o resultado da publicação. */ }
    }).unref();
    function discard() { clearImmediate(pending); }
    signal.addEventListener("abort", discard, { once: true });
  }

  function newJob(current) {
    requireThat(!active, "busy");
    active = { visit: current, abort: new AbortController() };
    return active;
  }

  function run(job, action, done = true) {
    job.pending = execute();
    return job.pending;
    async function execute() {
      let keep = false;
      try {
        const result = await action();
        keep = !done;
        return result;
      } finally {
        job.pending = undefined;
        if (!keep) release(job);
      }
    }
  }

  function folderFor(current, token) {
    requireThat(current.folder && current.folder.token === token, "invalid-folder");
    return current.folder;
  }

  function checkFolder(folder) {
    let stat;
    try { stat = io.lstatSync(folder.path, statOptions); }
    catch (error) { if (error.code !== "ENOTDIR" && error.code !== "ELOOP") throw error; }
    requireThat(stat?.isDirectory() && sameFile(stat, folder.identity), "folder-changed");
  }

  function checkSpace(folder, bytes) {
    checkFolder(folder);
    const { bavail, bsize } = io.statfsSync(folder.path, { bigint: true });
    requireThat(bavail * bsize >= BigInt(bytes), "no-space");
    checkFolder(folder);
  }

  function saveFor(current, id) {
    requireThat(active?.visit === current && active.id && active.id === id, "invalid-request");
    return active;
  }

  const methods = {
    chooseFolder(context, bytes) {
      requireThat(validBytes(bytes), "invalid-request");
      const job = newJob(context.current);
      return run(job, async () => {
        const result = await chooseDirectory(context.current.window, {
          title: "Escolher pasta para salvar o vídeo", properties: ["openDirectory"],
        });
        context.assert(job);
        requireThat(!result.canceled, "cancelled");
        const folderPath = result.filePaths[0];
        requireThat(folderPath, "invalid-folder");
        const local = await isLocal(folderPath);
        context.assert(job);
        requireThat(local, "invalid-folder");
        const identity = io.lstatSync(folderPath, statOptions);
        requireThat(identity?.isDirectory() && identity.ino !== 0n, "invalid-folder");
        const folder = { path: folderPath, identity, token: randomUUID() };
        checkSpace(folder, bytes);
        context.current.folder = folder;
        return { folderToken: folder.token };
      });
    },
    checkSpace({ current }, token, bytes) {
      requireThat(validBytes(bytes), "invalid-request");
      requireThat(!active, "busy");
      checkSpace(folderFor(current, token), bytes);
    },
    beginSave(context, token, filename, bytes) {
      requireThat(validName(filename) && validBytes(bytes), "invalid-request");
      requireThat(!active, "busy");
      const folder = folderFor(context.current, token);
      checkSpace(folder, bytes);
      const final = path.join(folder.path, filename);
      requireThat(!io.lstatSync(final, statOptions), "file-exists");
      const job = newJob(context.current);
      return run(job, async () => {
        const result = await showMessageBox(context.current.window, {
          type: "question", title: "Content Room", message: "Salvar o vídeo nesta pasta?",
          detail: filename + "\n" + folder.path, buttons: ["Cancelar", "Salvar"],
          cancelId: 0, defaultId: 0, signal: job.abort.signal,
          checkboxLabel: "Mostrar nome e pasta após salvar", checkboxChecked: false,
        });
        context.assert(job);
        requireThat(result.response === 1, "cancelled");
        const local = await isLocal(folder.path);
        context.assert(job);
        requireThat(local, "folder-changed");
        checkSpace(folder, bytes);
        const id = randomUUID();
        const partial = path.join(folder.path, ".content-" + id + ".part");
        job.fd = io.openSync(partial, "wx+", 0o600);
        job.partial = partial;
        job.identity = io.fstatSync(job.fd, statOptions);
        checkFolder(folder);
        Object.assign(job, { id, folder, final, bytes, written: 0, receipt: result.checkboxChecked === true });
        return { saveId: id };
      }, false);
    },
    writeChunk(context, id, chunk) {
      const job = saveFor(context.current, id);
      requireThat(!job.pending, "busy");
      return run(job, async () => {
        requireThat(chunk instanceof ArrayBuffer && chunk.byteLength > 0 &&
          chunk.byteLength <= MAX_CHUNK && chunk.byteLength <= job.bytes - job.written, "invalid-request");
        checkFolder(job.folder);
        await write(job.fd, Buffer.from(chunk));
        context.assert(job);
        checkFolder(job.folder);
        job.written += chunk.byteLength;
      }, false);
    },
    finishSave(context, id) {
      const job = saveFor(context.current, id);
      requireThat(!job.pending, "busy");
      return run(job, async () => {
        requireThat(job.written === job.bytes, "invalid-request");
        const header = Buffer.alloc(Math.min(job.bytes, 4096));
        const length = io.readSync(job.fd, header, 0, header.length, 0);
        requireThat(webmHeader(header.subarray(0, length)), "invalid-request");
        await sync(job.fd);
        context.assert(job);
        checkFolder(job.folder);
        requireThat(sameFile(job.identity, io.lstatSync(job.partial, statOptions)), "folder-changed");
        // O link publica o arquivo completo de forma exclusiva. rename pode substituir o destino.
        io.linkSync(job.partial, job.final);
        if (job.receipt) queueReceipt(context, path.basename(job.final) + "\n" + job.folder.path);
      });
    },
    async cancelSave(context, id) {
      const job = saveFor(context.current, id);
      await cancel(job);
      context.assert();
    },
  };

  const handlers = Object.fromEntries(Object.entries(methods).map(([name, method]) => [
    "content:" + name,
    async (event, ...args) => {
      try {
        const result = await method(context(event), ...args);
        return { ok: true, ...result };
      } catch (error) {
        if (error instanceof SaveError) return { ok: false, error: error.message };
        const code = error?.code;
        return { ok: false, error: code === "ENOSPC" || code === "EDQUOT" ? "no-space" :
          code === "EEXIST" ? "file-exists" : "write-failed" };
      }
    },
  ]));
  return { attach, handlers, stop() { stopping = true; return revoke(); } };
}

module.exports = { createContentSave };
