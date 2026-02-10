import * as fs from "fs";
import * as path from "path";
import { RscExtractor, RscItem } from "./extractor/rsc-extractor";

const args = process.argv.slice(2);
if (args.length < 1) {
  console.log("Usage: pnpm ts-node src/test-rsc.ts <file.rsc>");
  process.exit(1);
}

const inputPath = path.resolve(args[0]);
const buffer = fs.readFileSync(inputPath);
const extractor = new RscExtractor(buffer);
const root = extractor.extract();

const outputFileName = path.basename(inputPath) + ".txt";
const outputPath = path.resolve(__dirname, "../dump", outputFileName);

// Ensure dump directory exists
if (!fs.existsSync(path.dirname(outputPath))) {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
}

const lines: string[] = [];

function buildTree(item: RscItem, depth = 0) {
  const indent = "  ".repeat(depth);
  lines.push(
    `${indent}- [${item.id}] Type: ${item.type}, Size: ${item.size} bytes, Offset: ${item.offset}`,
  );

  if (item.children) {
    item.children.forEach((child) => buildTree(child, depth + 1));
  }
}

buildTree(root);
fs.writeFileSync(outputPath, lines.join("\n"));
console.log(`Dumped structure to ${outputPath}`);
