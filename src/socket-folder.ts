// A socket's path holds at most 103 bytes on macOS (104 with its NUL); a home under ~/Library/Application Support is
// longer with a long user name. /tmp and not os.tmpdir(): macOS's dirhelper empties that folder of what is older than
// three days, and a launchd job and a terminal may have different TMPDIRs. Anyone may make a folder in /tmp first and
// listen in it, so a program uses one only when it is this user's own and closed to everyone else.
import { createHash } from "node:crypto";
import { lstatSync, mkdirSync } from "node:fs";
import path from "node:path";

/** Whose sockets a folder holds, and the start of its name: the supervisor's (and its engine machine's), the assistant engine's. */
export const SOCKET_FOLDERS = { supervisor: "ycs", "assistant engine": "yca" } as const;
export type SocketOwner = keyof typeof SOCKET_FOLDERS;

/** The socket folder of `owner`'s home `home`: `/tmp/`, its start, `-` and 16 hex of the SHA-256 of the home's absolute path. */
export const socketFolder = (owner: SocketOwner, home: string): string =>
  path.join("/tmp", `${SOCKET_FOLDERS[owner]}-${createHash("sha256").update(path.resolve(home)).digest("hex").slice(0, 16)}`);

/** The supervisor's command line socket for its home `home`. */
export const supervisorSocket = (home: string): string => path.join(socketFolder("supervisor", home), "supervisor.sock");

/** The assistant engine's command line socket for its home `home`. */
export const assistantSocket = (home: string): string => path.join(socketFolder("assistant engine", home), "engine.sock");

/**
 * What `folder` is: `missing`; `own`, a folder of this user's own that nobody else may enter; or `not own`: anything
 * else (another user's, open to others, a link, a file, or one that cannot be looked at).
 */
export function socketFolderIs(folder: string): "missing" | "own" | "not own" {
  let found;
  try {
    found = lstatSync(folder);
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "ENOENT" ? "missing" : "not own";
  }
  return found.isDirectory() && found.uid === process.getuid!() && (found.mode & 0o077) === 0 ? "own" : "not own";
}

/** Whether the socket `socket` may be connected to: its folder is this user's own and closed to others. */
export const mayConnect = (socket: string): boolean => socketFolderIs(path.dirname(socket)) === "own";

/**
 * Makes `folder` (0700) when it is missing; whether it then is this user's own, closed to everyone else. A program
 * listens in it only when it is, and refuses to start in its own words when it is not.
 */
export function makeSocketFolder(folder: string): boolean {
  try {
    mkdirSync(folder, { mode: 0o700 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
  return socketFolderIs(folder) === "own";
}
