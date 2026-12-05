package com.noor.backend.library;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

interface DesignRepository extends JpaRepository<SavedDesign, UUID>, JpaSpecificationExecutor<SavedDesign> {
    Optional<SavedDesign> findByIdAndOwnerId(UUID id, String ownerId);
    long countByOwnerId(String ownerId);
}

interface ShapeRepository extends JpaRepository<SavedShape, UUID>, JpaSpecificationExecutor<SavedShape> {
    Optional<SavedShape> findByIdAndOwnerId(UUID id, String ownerId);
    long countByOwnerId(String ownerId);
}
