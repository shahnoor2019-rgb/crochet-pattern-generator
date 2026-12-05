package com.noor.backend.library;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import tools.jackson.databind.JsonNode;

// What the library endpoints take and give back
public final class LibraryDtos {

    private LibraryDtos() {}

    public record DesignRequest(String title, String description, List<String> tags, JsonNode data,
                                String thumbnail, Double finishedHeight) {}

    public record ShapeRequest(String title, JsonNode data, String thumbnail) {}

    public record RenameRequest(String title) {}

    // In lists: everything but the data
    public record DesignSummary(UUID id, String title, String description, List<String> tags, String thumbnail,
                                int partCount, double finishedHeight, String yarnWeight, int schemaVersion,
                                Instant createdAt, Instant updatedAt) {}

    public record Design(UUID id, String title, String description, List<String> tags, String thumbnail,
                         int partCount, double finishedHeight, String yarnWeight, int schemaVersion,
                         Instant createdAt, Instant updatedAt, JsonNode data) {}

    // Shapes are small, so lists include their data (the parts library draws them from it)
    public record Shape(UUID id, String title, String thumbnail, int schemaVersion,
                        Instant createdAt, Instant updatedAt, JsonNode data) {}

    public record Page<T>(List<T> items, long total, int page, int size) {}
}
