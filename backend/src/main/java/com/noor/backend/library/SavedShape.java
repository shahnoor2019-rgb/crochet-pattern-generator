package com.noor.backend.library;

import jakarta.persistence.*;

// A custom shape from the profile editor (its outline, size and color in data), reusable in any project
@Entity
@Table(name = "saved_shapes", indexes = {
        @Index(name = "idx_shapes_owner_updated", columnList = "owner_id, updated_at"),
        @Index(name = "idx_shapes_owner_title", columnList = "owner_id, title_key")})
public class SavedShape extends LibraryItem {}
