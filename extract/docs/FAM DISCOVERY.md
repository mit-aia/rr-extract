Summary: FAMILIES.RSC Decompression
I've found the decompression system used by Road Rash for the FAMILIES.RSC archives. Here are the key findings:
Compression Algorithm
PKWARE Data Compression Library v1.11 (IMPLODE/EXPLODE algorithm) - the same used in classic ZIP files.
Key Functions
- 0x004555e0 - Main PKWARE decompression engine
- 0x0040e530 - Decompression wrapper (handles error "Error in compressed data!")
- 0x004157b0 - File extraction from archive
- 0x0044a860 - FAM archive loader (uses magic 0x46414d20 = "FAM ")
File Entry Structure (32 bytes per entry)
struct FAM_ENTRY {
    uint32_t file_id;        // 0x00 - File identifier/magic
    uint32_t secondary_id;   // 0x04 - Secondary identifier
    int32_t  entry_count;    // 0x08 - For binary search
    uint32_t uncompressed_size; // 0x0C
    uint32_t offset;         // 0x10 - Offset in archive
    uint32_t* data_ptr;      // 0x14 - NULL if compressed, else direct pointer
    // ... more fields
};
Compression Detection
- If entry.data_ptr == NULL: Data is compressed with PKWARE IMPLODE
- If entry.data_ptr != NULL: Data is uncompressed, copy directly
Decompression Call Signature
int decompress(
    void* compressed_data,      // Pointer to compressed data (after 16-byte header)
    uint32_t compressed_size,     // Size of compressed data
    uint32_t checksum,            // Integrity check value
    void* output_buffer,          // Destination buffer
    uint32_t uncompressed_size    // Expected uncompressed size
);
The PKWARE IMPLODE algorithm uses sliding window compression with Huffman coding. To extract files, you'd need to implement the PKWARE EXPLODE decompression algorithm or use an existing library that supports it.