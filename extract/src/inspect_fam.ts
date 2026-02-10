import * as fs from "fs";
import * as path from "path";
import { RscExtractor, RscItem } from "./extractor/rsc-extractor";

const inputPath = path.resolve("../game/DATA/FAMILIES.RSC");
if (!fs.existsSync(inputPath)) {
  console.error("FAMILIES.RSC not found");
  process.exit(1);
}

const buffer = fs.readFileSync(inputPath);
// We know from the dump that FAM_2 is a large entry.
// However, RscExtractor extracts everything.
// We'll use it to find the node, then inspect its data.

const extractor = new RscExtractor(buffer);
const root = extractor.extract();

function findBigFam(item: RscItem): RscItem | null {
  if (item.type === "FAM" && item.size > 1000) {
    return item;
  }
  if (item.children) {
    for (const child of item.children) {
      const found = findBigFam(child);
      if (found) return found;
    }
  }
  return null;
}

const famNode = findBigFam(root);

if (famNode) {
  console.log(`Inspecting ${famNode.id} (${famNode.size} bytes)`);
  // Print first 64 bytes
  const head = famNode.data.slice(0, 64);
  console.log(
    "HEX:",
    head
      .toString("hex")
      .match(/.{1,2}/g)
      ?.join(" "),
  );
  console.log("ASCII:", head.toString("ascii").replace(/[^\x20-\x7E]/g, "."));

  // Check for potential sub-signatures
  // Commonly 4 uppercase letters
  const sigMatch = head.toString("ascii").match(/[A-Z0-9]{4}/);
  if (sigMatch) {
    console.log(`Possible Signature: ${sigMatch[0]}`);
  }
} else {
  console.log("No big FAM node found.");
}
