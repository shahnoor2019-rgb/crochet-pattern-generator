package com.noor.backend.library;

import com.noor.backend.library.LibraryDtos.*;
import java.util.Locale;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

@Service
@Transactional
public class ShapeService {

    private final ShapeRepository shapes;
    private final LibraryProperties limits;
    private final JsonMapper json;

    public ShapeService(ShapeRepository shapes, LibraryProperties limits, JsonMapper json) {
        this.shapes = shapes;
        this.limits = limits;
        this.json = json;
    }

    public Shape create(String owner, ShapeRequest request) {
        if (shapes.countByOwnerId(owner) >= limits.maxItemsPerOwner()) throw LibraryException.tooMany("shapes", limits.maxItemsPerOwner());
        SavedShape s = new SavedShape();
        s.setOwnerId(owner);
        apply(s, request);
        return toShape(shapes.save(s));
    }

    @Transactional(readOnly = true)
    public Shape get(String owner, UUID id) {
        return toShape(find(owner, id));
    }

    public Shape update(String owner, UUID id, ShapeRequest request) {
        SavedShape s = find(owner, id);
        apply(s, request);
        return toShape(shapes.saveAndFlush(s));
    }

    public Shape rename(String owner, UUID id, String title) {
        SavedShape s = find(owner, id);
        s.setTitle(LibraryValidator.title(title));
        return toShape(shapes.saveAndFlush(s));
    }

    public Shape duplicate(String owner, UUID id) {
        if (shapes.countByOwnerId(owner) >= limits.maxItemsPerOwner()) throw LibraryException.tooMany("shapes", limits.maxItemsPerOwner());
        SavedShape original = find(owner, id);
        SavedShape copy = new SavedShape();
        copy.setOwnerId(owner);
        String title = original.getTitle() + " copy";
        copy.setTitle(title.length() > LibraryValidator.MAX_TITLE ? title.substring(0, LibraryValidator.MAX_TITLE) : title);
        copy.setData(original.getData());
        copy.setThumbnail(original.getThumbnail());
        copy.setSchemaVersion(original.getSchemaVersion());
        return toShape(shapes.save(copy));
    }

    public void delete(String owner, UUID id) {
        shapes.delete(find(owner, id));
    }

    @Transactional(readOnly = true)
    public Page<Shape> search(String owner, String q, String sort, int page, int size) {
        Specification<SavedShape> spec = (root, cq, cb) -> {
            var mine = cb.equal(root.get("ownerId"), owner);
            if (q == null || q.isBlank()) return mine;
            return cb.and(mine, cb.like(root.get("titleKey"), "%" + DesignService.escape(q.strip().toLowerCase(Locale.ROOT)) + "%", '\\'));
        };
        var result = shapes.findAll(spec, PageRequest.of(Math.max(0, page), Math.clamp(size, 1, 200), DesignService.sort(sort)));
        return new Page<>(result.map(this::toShape).toList(), result.getTotalElements(), result.getNumber(), result.getSize());
    }

    private SavedShape find(String owner, UUID id) {
        return shapes.findByIdAndOwnerId(id, owner).orElseThrow(() -> LibraryException.notFound("Shape"));
    }

    private void apply(SavedShape s, ShapeRequest r) {
        String data = r.data() == null ? "" : json.writeValueAsString(r.data());
        int version = LibraryValidator.shape(r.data(), data, limits.maxDataChars());
        s.setTitle(LibraryValidator.title(r.title()));
        s.setThumbnail(LibraryValidator.thumbnail(r.thumbnail(), limits.maxThumbnailChars()));
        s.setData(data);
        s.setSchemaVersion(version);
    }

    private Shape toShape(SavedShape s) {
        return new Shape(s.getId(), s.getTitle(), s.getThumbnail(), s.getSchemaVersion(), s.getCreatedAt(), s.getUpdatedAt(),
                json.readTree(s.getData()));
    }
}
