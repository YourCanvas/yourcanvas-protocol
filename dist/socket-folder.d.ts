/** Whose sockets a folder holds, and the start of its name: the supervisor's (and its engine machine's), the assistant engine's. */
export declare const SOCKET_FOLDERS: {
    readonly supervisor: "ycs";
    readonly "assistant engine": "yca";
};
export type SocketOwner = keyof typeof SOCKET_FOLDERS;
/** The socket folder of `owner`'s home `home`: `/tmp/`, its start, `-` and 16 hex of the SHA-256 of the home's absolute path. */
export declare const socketFolder: (owner: SocketOwner, home: string) => string;
/** The supervisor's command line socket for its home `home`. */
export declare const supervisorSocket: (home: string) => string;
/** The assistant engine's command line socket for its home `home`. */
export declare const assistantSocket: (home: string) => string;
/**
 * What `folder` is: `missing`; `own`, a folder of this user's own that nobody else may enter; or `not own`: anything
 * else (another user's, open to others, a link, a file, or one that cannot be looked at).
 */
export declare function socketFolderIs(folder: string): "missing" | "own" | "not own";
/** Whether the socket `socket` may be connected to: its folder is this user's own and closed to others. */
export declare const mayConnect: (socket: string) => boolean;
/**
 * Makes `folder` (0700) when it is missing; whether it then is this user's own, closed to everyone else. A program
 * listens in it only when it is, and refuses to start in its own words when it is not.
 */
export declare function makeSocketFolder(folder: string): boolean;
