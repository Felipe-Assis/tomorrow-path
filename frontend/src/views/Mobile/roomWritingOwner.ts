// A sessão identifica a confirmação da conta pelo PC. A revisão muda a cada aceite ou descarte local,
// para que uma leitura antiga não apague a marca atual.
const KEY = "tp.mobile.room-writing-owner";
const DENIED = `${KEY}.denied`;
const IDENTITY = /^(?:empty:)?([0-9a-f]{64}):([0-9a-f-]{36})(?::[0-9a-f-]{36})?$/;
export const CLOSED = "closed";
export const UNREADABLE = "unreadable";
export type Mark = string | null;
let lastReadable: Mark = null;

const identity = (mark: Mark) => mark?.match(IDENTITY);
const session = (mark: Mark) => identity(mark)?.[2];
export const recordedOwner = (mark: Mark) => identity(mark)?.[1] ?? null;

export function sameSession(first: Mark, second: Mark): boolean {
  return first === second || (!!session(first) && session(first) === session(second) && recordedOwner(first) === recordedOwner(second));
}

function revokedKey(mark: string): string {
  const match = identity(mark);
  return `${KEY}.revoked.${match ? `${match[1]}:${match[2]}` : mark}`;
}

export function readMark(): Mark {
  try {
    const mark = localStorage.getItem(KEY);
    lastReadable = mark && (ownerOf(mark) || isEmptyMark(mark)) && localStorage.getItem(revokedKey(mark)) ? CLOSED : mark;
    return lastReadable;
  } catch { return UNREADABLE; }
}

/** A última marca lida só serve para registrar uma recusa. Ela não autoriza ler textos. */
export function markForDenial(): Mark {
  const mark = readMark();
  return mark === UNREADABLE ? lastReadable : mark;
}

export function ownerOf(mark: Mark): string | null {
  return isEmptyMark(mark) ? null : recordedOwner(mark);
}

export function isEmptyMark(mark: Mark): boolean {
  return mark?.startsWith("empty:") ?? false;
}

/** Lança quando o navegador não guarda: sem isto o texto não seria reencontrado sem conexão. */
export function writeOwner(owner: string, confirmed: string = crypto.randomUUID()): void {
  const mark = `${owner}:${confirmed}:${crypto.randomUUID()}`;
  localStorage.setItem(KEY, mark);
  lastReadable = mark;
}

/** Depois de lembrar um destino. Se a conta foi recusada ou trocada enquanto isso, a marca dela não é desfeita. */
export function claimOwner(owner: string, seen?: Mark): void {
  const mark = readMark();
  const recorded = recordedOwner(mark);
  if ((seen !== undefined && !sameSession(seen, mark))
    || (recorded ? recorded !== owner : mark !== null && !isEmptyMark(mark))) throw new Error("A conta mudou.");
  writeOwner(owner, session(mark));
}

/** Só apaga a marca que a pessoa viu; se outra aba gravou uma nova, ela fica. */
export function forgetOwner(seen: Mark): void {
  // Uma remoção sem este aviso também pode ser o recurso de emergência de uma recusa.
  try {
    if (seen === null || seen === UNREADABLE || readMark() !== seen) return;
    const match = identity(seen);
    const prefix = match ? `empty:${match[1]}:${match[2]}` : "empty";
    localStorage.setItem(KEY, `${prefix}:${crypto.randomUUID()}`);
  } catch { /* sem armazenamento */ }
}

/** Fecha apenas a sessão recusada. Sem aceite prévio, grava só o aviso genérico. */
export function closeOwner(seen: Mark): boolean {
  const current = readMark();
  if (!sameSession(current === UNREADABLE ? lastReadable : current, seen)) return false;
  if (seen !== null && !ownerOf(seen) && !isEmptyMark(seen)) return true;
  if (current === UNREADABLE) {
    // Se a leitura voltar, só a sessão recusada estará fechada, mesmo se o mesmo dono já tiver voltado.
    if (seen !== null) {
      try { localStorage.setItem(revokedKey(seen), "1"); } catch { /* sem armazenamento */ }
    }
  } else {
    try { localStorage.setItem(KEY, CLOSED); }
    catch { try { if (sameSession(readMark(), seen)) localStorage.removeItem(KEY); } catch { /* sem armazenamento */ } }
  }
  return true;
}

export function denySession(seen: Mark): boolean {
  if (!closeOwner(seen)) return false;
  window.dispatchEvent(new Event(DENIED));
  return true;
}

export function onDenial(deny: () => void): () => void {
  window.addEventListener(DENIED, deny);
  return () => window.removeEventListener(DENIED, deny);
}

/** Outra aba guardou, fechou ou apagou o dono. O valor é o do aviso; a marca atual já pode ser outra. */
export function onOwnerChange(change: (mark: Mark) => void): () => void {
  const listen = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) change(event.newValue ?? CLOSED);
    else if (event.key.startsWith(`${KEY}.revoked.`)) change(readMark());
  };
  window.addEventListener("storage", listen);
  return () => window.removeEventListener("storage", listen);
}
