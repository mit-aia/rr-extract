import * as fs from "fs";
import * as path from "path";

/**
 * RscItem represents a single extracted resource from a .RSC/.CRS file.
 * It can be a leaf node (file) or a container node with children.
 */
export interface RscItem {
  id: string; // e.g. "CSRE_0", "BMAP_12"
  type: string; // The 4-char signature or type derived from entry
  index: number; // The index from the entry header
  offset: number; // Offset relative to the parent container
  size: number; // Size in bytes
  data: Buffer; // The raw data
  children?: RscItem[]; // If it's a container, extraction results of its content
}

/**
 * RscExtractor
 *
 * Extracts resources from road rash .CRS or .RSC files (Papyrus Resource format).
 * Translates the logic from rsrc_extractor.js into a structured class.
 */
export class RscExtractor {
  private buffer: Buffer;
  // Known container signatures from rsrc_extractor.js
  private static CONTAINER_SIGS = [
    "CSRE",
    "CRSR",
    "CMAF",
    "PSRC",
    "SGSR",
    "DONR",
    "TSFO",
    "OFST",
  ];

  constructor(buffer: Buffer) {
    if (!Buffer.isBuffer(buffer)) {
      throw new Error("RscExtractor requires a Buffer as input.");
    }
    this.buffer = buffer;
  }

  /**
   * Extracts the resource structure from the buffer.
   * Returns a root RscItem which may contain children.
   */
  public extract(): RscItem {
    // Treat the top-level buffer as a "ROOT" item that we unpack
    return this.parseItem(this.buffer, "ROOT", 0, "ROOT");
  }

  /**
   * Recursive function to parse a buffer.
   *
   * @param buffer The buffer to parse
   * @param type The type string (e.g. from parent entry)
   * @param index The index (e.g. from parent entry)
   * @param id An identifier for debugging/naming
   * @param depth Recursion depth safety
   */
  private parseItem(
    buffer: Buffer,
    type: string,
    index: number,
    id: string,
    depth: number = 0,
  ): RscItem {
    const item: RscItem = {
      id,
      type,
      index,
      offset: 0, // In this context (recursive call), offset is 0 relative to 'buffer'
      size: buffer.length,
      data: buffer,
    };

    if (depth > 10) {
      // console.warn(`Max depth reached for ${id}`);
      return item;
    }

    if (buffer.length < 24) {
      // Too small to be a container header
      return item;
    }

    const signature = buffer.slice(0, 4).toString("ascii").trim();

    // If it's not a known container signature, treat as leaf
    if (!RscExtractor.CONTAINER_SIGS.includes(signature)) {
      return item;
    }

    // It is a container, try to parse children
    // Using logic from rsrc_extractor.js:
    // fileListOffset at 16 (0x10)
    // dataOffset at 20 (0x14)
    const fileListOffset = buffer.readUInt32LE(16);
    const dataOffset = buffer.readUInt32LE(20);

    // Derived count of files
    // In strict C structs this might be defined elsewhere, but we follow the JS logic:
    // "noOfFiles = Math.floor(dataOffset / 32)"
    // NOTE: This logic assumes 'dataOffset' represents the total size of the file list area?
    // OR that the file list ends where data starts?
    // rsrc_extractor.js uses: "noOfFiles = Math.floor(dataOffset / 32)"
    const noOfFiles = Math.floor(dataOffset / 32);

    if (noOfFiles === 0 || noOfFiles > 1000) {
      // Sanity check failure, return as leaf with data
      return item;
    }

    item.children = [];
    let currentOffset = fileListOffset + 16;

    for (let i = 0; i < noOfFiles; i++) {
      if (currentOffset + 32 > buffer.length) break;

      // Entry Structure (32 bytes):
      // 0-4: Type (4 chars, reversed?)
      // 4-8: Index/ID
      // 8-12: Offset (relative to start of container buffer)
      // 12-16: Size
      // ... remaining 16 bytes?

      // rsrc_extractor.js:
      // const typeRaw = buffer.slice(currentOffset, currentOffset + 4);
      // const fileType = Array.from(typeRaw).reverse()...
      const typeRaw = buffer.slice(currentOffset, currentOffset + 4);
      const fileType =
        Array.from(typeRaw)
          .reverse()
          .map((b: any) => String.fromCharCode(b))
          .join("")
          .replace(/[^a-zA-Z0-9]/g, "")
          .trim() || "UNKN";

      const fileIndex = buffer.readUInt32LE(currentOffset + 4);
      const fileOffset = buffer.readUInt32LE(currentOffset + 8);
      const fileSize = buffer.readUInt32LE(currentOffset + 12);

      if (fileSize === 0 || fileOffset === 0) {
        currentOffset += 32;
        continue;
      }

      if (fileOffset + fileSize > buffer.length) {
        // console.warn(`Child ${fileType}_${fileIndex} out of bounds`);
        currentOffset += 32;
        continue;
      }

      const childData = buffer.slice(fileOffset, fileOffset + fileSize);
      const childId = `${fileType}_${fileIndex}`;

      // Recurse
      const childItem = this.parseItem(
        childData,
        fileType,
        fileIndex,
        childId,
        depth + 1,
      );
      
      // Ensure index is set on the child item
      childItem.index = fileIndex;

      // Patch the offset to be relative to parent for reference
      childItem.offset = fileOffset;

      if (item.children) {
        item.children.push(childItem);
      }

      currentOffset += 32;
    }

    return item;
  }

  /**
   * Extracts the content to disk using the RSC tree structure as folder hierarchy.
   * Each container becomes a folder with a metadata.json file.
   * Leaf nodes are saved as raw files.
   * @param outputDir The directory to extract to
   * @param rootFileName The name of the file being extracted
   */
  public extractToDisk(outputDir: string, rootFileName: string): void {
    const rootItem = this.extract();
    this.extractItemToDisk(rootItem, outputDir, rootFileName, 0);
  }

  private extractItemToDisk(
    item: RscItem,
    currentDir: string,
    name: string,
    depth: number,
  ): void {
    if (depth > 10) return;

    const isContainer = item.children && item.children.length > 0;

    if (isContainer) {
      // Container: create folder with metadata.json and process children
      const folderName = name.replace(/\.[^/.]+$/, "");
      const folderPath = path.join(currentDir, folderName);
      
      if (!fs.existsSync(folderPath)) {
        fs.mkdirSync(folderPath, { recursive: true });
      }

      // Create metadata.json with container info
      const metadata = {
        id: item.id,
        type: item.type,
        offset: item.offset,
        size: item.size,
        signature: item.data.slice(0, 4).toString("ascii").trim(),
        childCount: item.children!.length,
        children: item.children!.map((child) => ({
          id: child.id,
          type: child.type,
          offset: child.offset,
          size: child.size,
          isContainer: child.children && child.children.length > 0,
        })),
      };

      const metadataPath = path.join(folderPath, "metadata.json");
      fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));

      // Process children
      for (const child of item.children!) {
        const childName = `${child.type}_${child.index}`;
        this.extractItemToDisk(child, folderPath, childName, depth + 1);
      }
    } else {
      // Leaf node: save as raw file
      const fileName = name.endsWith(".raw") ? name : `${name}.raw`;
      const filePath = path.join(currentDir, fileName);
      
      if (!fs.existsSync(currentDir)) {
        fs.mkdirSync(currentDir, { recursive: true });
      }
      
      fs.writeFileSync(filePath, item.data);
    }
  }
}
