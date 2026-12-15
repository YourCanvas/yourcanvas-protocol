// The gallery's tool, exported as `@yourcanvas/protocol/bundle/tool`. The private key is read, never printed or copied.
//   node <tool> make --packages <dir> --key <file> --serial <n> --withdrawn <file> --restored <file> --out <dir>
//   node <tool> sign-index --index <file> --key <file>
//   node <tool> public-key --key <file>
//   node <tool> share --package <dir> --out <file>
import { createPrivateKey } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { BUNDLE_FILE, INDEX_SIGNATURE_FILE, makeBundle, makeShared, publicKeyOf, SIGNATURE_FILE, signBundle, type Withdrawn } from "./bundle.ts";
import { packageFiles } from "./format/load.ts";

function fail(message: string): never {
  process.stderr.write(`${message}\n`);
  process.exit(2);
}

const folders = (dir: string) => readdirSync(dir, { withFileTypes: true })
  .filter((e) => e.isDirectory() && !e.name.startsWith("."))
  .map((e) => e.name)
  .sort()
  .map((name) => ({ name, files: packageFiles(path.join(dir, name)) }));

function main(argv: string[]): void {
  const [command, ...rest] = argv;
  const { values } = parseArgs({
    args: rest,
    options: { packages: { type: "string" }, key: { type: "string" }, serial: { type: "string" }, out: { type: "string" }, withdrawn: { type: "string" }, restored: { type: "string" }, index: { type: "string" }, package: { type: "string" } },
  });

  const privateKey = () => {
    const file = values.key ?? fail("Give the gallery's private key with --key <file>.");
    try {
      const key = createPrivateKey(readFileSync(file));
      if (key.asymmetricKeyType !== "ed25519") fail("The key must be an Ed25519 private key.");
      return key;
    } catch {
      return fail("The key file could not be read as a private key.");
    }
  };

  if (command === "sign-index") {
    const file = values.index ?? fail("Give the list of widgets with --index <file>.");
    let bytes: Buffer;
    let serial: unknown;
    try {
      bytes = readFileSync(file);
      serial = JSON.parse(bytes.toString("utf8")).serial;
    } catch {
      fail(`The list of widgets ${file} could not be read as JSON.`);
    }
    if (!Number.isSafeInteger(serial) || (serial as number) < 1) fail("The list of widgets says no serial, a whole number from 1.");
    const key = privateKey();
    writeFileSync(path.join(path.dirname(file), INDEX_SIGNATURE_FILE), signBundle(bytes, key));
    process.stdout.write(`Wrote ${INDEX_SIGNATURE_FILE} for the list of widgets (serial ${serial}).\n`);
  } else if (command === "public-key") {
    process.stdout.write(`${publicKeyOf(privateKey())}\n`);
  } else if (command === "make") {
    const dir = values.packages ?? fail("Give the folder of packages with --packages <dir>.");
    if (!existsSync(dir)) fail(`There is no folder ${dir}.`);
    const serial = Number(values.serial ?? fail("Give the serial with --serial <n>."));
    if (!Number.isSafeInteger(serial) || serial < 1) fail("The serial must be a whole number from 1.");
    const out = values.out ?? fail("Give the folder to write to with --out <dir>.");
    const read = (file: string, what: string): Withdrawn[] => {
      try {
        return JSON.parse(readFileSync(file, "utf8"));
      } catch {
        return fail(`The file of ${what} sources ${file} could not be read as JSON.`);
      }
    };
    const withdrawn = read(values.withdrawn ?? fail("Give the file of withdrawn sources with --withdrawn <file>."), "withdrawn");
    const restored = read(values.restored ?? fail("Give the file of restored sources with --restored <file>."), "restored");
    const key = privateKey();
    let bytes: Buffer;
    try {
      bytes = makeBundle({ serial, madeAt: new Date().toISOString(), packages: folders(dir), withdrawn, restored });
    } catch (error) {
      fail(`No bundle was made: ${(error as Error).message}`);
    }
    mkdirSync(out, { recursive: true });
    writeFileSync(path.join(out, BUNDLE_FILE), bytes);
    writeFileSync(path.join(out, SIGNATURE_FILE), signBundle(bytes, key));
    process.stdout.write(`Wrote ${BUNDLE_FILE} (serial ${serial}, ${bytes.length} bytes) and ${SIGNATURE_FILE} to ${out}.\n`);
  } else if (command === "share") {
    const dir = values.package ?? fail("Give the package's folder with --package <dir>.");
    if (!existsSync(dir)) fail(`There is no folder ${dir}.`);
    const out = values.out ?? fail("Give the file to write with --out <file>.");
    let bytes: Buffer;
    try {
      bytes = makeShared(packageFiles(dir));
    } catch (error) {
      fail(`No file was made: ${(error as Error).message}`);
    }
    writeFileSync(out, bytes);
    process.stdout.write(`Wrote ${out} (${bytes.length} bytes), a source to share.\n`);
  } else {
    fail("Commands: make, sign-index, public-key, share. See the top of the tool.");
  }
}

if (import.meta.main) main(process.argv.slice(2));
