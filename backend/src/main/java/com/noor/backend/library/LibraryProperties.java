package com.noor.backend.library;

import org.springframework.boot.context.properties.ConfigurationProperties;

// Size limits for the library; override them in application.properties (library.*)
@ConfigurationProperties("library")
public record LibraryProperties(
        Integer maxItemsPerOwner,   // designs, and separately shapes, one owner can keep
        Integer maxDataChars,       // a design's or shape's JSON
        Integer maxThumbnailChars,  // the thumbnail data URL
        Integer maxRequestBytes) {  // anything bigger is refused before it's read

    public LibraryProperties {
        if (maxItemsPerOwner == null) maxItemsPerOwner = 500;
        if (maxDataChars == null) maxDataChars = 1_000_000;
        if (maxThumbnailChars == null) maxThumbnailChars = 300_000;
        if (maxRequestBytes == null) maxRequestBytes = 2_000_000;
    }
}
