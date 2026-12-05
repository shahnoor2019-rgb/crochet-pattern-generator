package com.noor.backend.library;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.ColumnTransformer;

// What saved designs and saved shapes have in common. The item itself is JSON in a jsonb column;
// the things you search, filter and sort by are ordinary columns next to it.
@MappedSuperclass
public abstract class LibraryItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 64)
    private String ownerId;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(nullable = false, length = 120)
    private String titleKey; // lowercased title, for sorting by name

    @Column(nullable = false, columnDefinition = "jsonb")
    @ColumnTransformer(write = "?::jsonb")
    private String data;

    @Column(columnDefinition = "text")
    private String thumbnail; // a small PNG/JPEG/WebP data URL

    @Column(nullable = false)
    private int schemaVersion;

    @Column(nullable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;

    @PrePersist
    void created() {
        createdAt = updatedAt = Instant.now();
        titleKey = title.toLowerCase();
    }

    @PreUpdate
    void updated() {
        updatedAt = Instant.now();
        titleKey = title.toLowerCase();
    }

    public UUID getId() { return id; }
    public String getOwnerId() { return ownerId; }
    public void setOwnerId(String ownerId) { this.ownerId = ownerId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; this.titleKey = title.toLowerCase(); }
    public String getData() { return data; }
    public void setData(String data) { this.data = data; }
    public String getThumbnail() { return thumbnail; }
    public void setThumbnail(String thumbnail) { this.thumbnail = thumbnail; }
    public int getSchemaVersion() { return schemaVersion; }
    public void setSchemaVersion(int schemaVersion) { this.schemaVersion = schemaVersion; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
