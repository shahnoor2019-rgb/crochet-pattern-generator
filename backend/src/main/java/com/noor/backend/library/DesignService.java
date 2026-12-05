package com.noor.backend.library;

import com.noor.backend.library.LibraryDtos.*;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Service
@Transactional
public class DesignService {

    private final DesignRepository designs;
    private final LibraryProperties limits;
    private final JsonMapper json;

    public DesignService(DesignRepository designs, LibraryProperties limits, JsonMapper json) {
        this.designs = designs;
        this.limits = limits;
        this.json = json;
    }

    // Search: words match the title, description or tags (all words must match somewhere)
    public record Query(String q, String tag, Integer minParts, Integer maxParts, Double minHeight, Double maxHeight,
                        String yarnWeight, String sort, int page, int size) {}

    public Design create(String owner, DesignRequest request) {
        if (designs.countByOwnerId(owner) >= limits.maxItemsPerOwner()) throw LibraryException.tooMany("patterns", limits.maxItemsPerOwner());
        SavedDesign d = new SavedDesign();
        d.setOwnerId(owner);
        apply(d, request);
        return toDesign(designs.save(d));
    }

    @Transactional(readOnly = true)
    public Design get(String owner, UUID id) {
        return toDesign(find(owner, id));
    }

    public Design update(String owner, UUID id, DesignRequest request) {
        SavedDesign d = find(owner, id);
        apply(d, request);
        return toDesign(designs.saveAndFlush(d));
    }

    public DesignSummary rename(String owner, UUID id, String title) {
        SavedDesign d = find(owner, id);
        d.setTitle(LibraryValidator.title(title));
        return toSummary(designs.saveAndFlush(d));
    }

    public Design duplicate(String owner, UUID id) {
        if (designs.countByOwnerId(owner) >= limits.maxItemsPerOwner()) throw LibraryException.tooMany("patterns", limits.maxItemsPerOwner());
        SavedDesign original = find(owner, id);
        SavedDesign copy = new SavedDesign();
        copy.setOwnerId(owner);
        String title = original.getTitle() + " copy";
        copy.setTitle(title.length() > LibraryValidator.MAX_TITLE ? title.substring(0, LibraryValidator.MAX_TITLE) : title);
        copy.setDescription(original.getDescription());
        copy.setTags(original.getTags());
        copy.setData(original.getData());
        copy.setThumbnail(original.getThumbnail());
        copy.setSchemaVersion(original.getSchemaVersion());
        copy.setPartCount(original.getPartCount());
        copy.setFinishedHeight(original.getFinishedHeight());
        copy.setYarnWeight(original.getYarnWeight());
        return toDesign(designs.save(copy));
    }

    public void delete(String owner, UUID id) {
        designs.delete(find(owner, id));
    }

    @Transactional(readOnly = true)
    public Page<DesignSummary> search(String owner, Query query) {
        Specification<SavedDesign> spec = (root, cq, cb) -> {
            List<Predicate> where = new ArrayList<>();
            where.add(cb.equal(root.get("ownerId"), owner));
            if (query.q() != null) {
                for (String word : query.q().toLowerCase(Locale.ROOT).trim().split("\\s+")) {
                    if (word.isEmpty()) continue;
                    String like = "%" + escape(word) + "%";
                    where.add(cb.or(
                            cb.like(root.get("titleKey"), like, '\\'),
                            cb.like(cb.lower(root.get("description")), like, '\\'),
                            cb.like(root.get("tags"), like, '\\')));
                }
            }
            if (query.tag() != null && !query.tag().isBlank()) {
                where.add(cb.like(root.get("tags"), "%," + escape(query.tag().strip().toLowerCase(Locale.ROOT)) + ",%", '\\'));
            }
            if (query.minParts() != null) where.add(cb.ge(root.get("partCount"), query.minParts()));
            if (query.maxParts() != null) where.add(cb.le(root.get("partCount"), query.maxParts()));
            if (query.minHeight() != null) where.add(cb.ge(root.get("finishedHeight"), query.minHeight()));
            if (query.maxHeight() != null) where.add(cb.le(root.get("finishedHeight"), query.maxHeight()));
            if (query.yarnWeight() != null && !query.yarnWeight().isBlank()) where.add(cb.equal(root.get("yarnWeight"), query.yarnWeight()));
            return cb.and(where.toArray(Predicate[]::new));
        };
        var page = designs.findAll(spec, PageRequest.of(Math.max(0, query.page()), Math.clamp(query.size(), 1, 100), sort(query.sort())));
        return new Page<>(page.map(this::toSummary).toList(), page.getTotalElements(), page.getNumber(), page.getSize());
    }

    // "updated" (recently edited first, the default), "name" (A to Z) or "created" (newest first)
    static Sort sort(String sort) {
        return switch (sort == null ? "updated" : sort) {
            case "name" -> Sort.by("titleKey").ascending().and(Sort.by("updatedAt").descending());
            case "created" -> Sort.by("createdAt").descending();
            case "updated" -> Sort.by("updatedAt").descending();
            default -> throw new IllegalArgumentException("Sort by updated, name or created.");
        };
    }

    static String escape(String s) {
        return s.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private SavedDesign find(String owner, UUID id) {
        return designs.findByIdAndOwnerId(id, owner).orElseThrow(() -> LibraryException.notFound("Pattern"));
    }

    private void apply(SavedDesign d, DesignRequest r) {
        String data = r.data() == null ? "" : json.writeValueAsString(r.data());
        LibraryValidator.DesignFacts facts = LibraryValidator.design(r.data(), data, limits.maxDataChars());
        d.setTitle(LibraryValidator.title(r.title()));
        d.setDescription(LibraryValidator.description(r.description()));
        d.setTags(LibraryValidator.tagIndex(LibraryValidator.tags(r.tags())));
        d.setThumbnail(LibraryValidator.thumbnail(r.thumbnail(), limits.maxThumbnailChars()));
        d.setFinishedHeight(LibraryValidator.finishedHeight(r.finishedHeight()));
        d.setData(data);
        d.setSchemaVersion(facts.schemaVersion());
        d.setPartCount(facts.partCount());
        d.setYarnWeight(facts.yarnWeight());
    }

    private DesignSummary toSummary(SavedDesign d) {
        return new DesignSummary(d.getId(), d.getTitle(), d.getDescription(), LibraryValidator.tagList(d.getTags()),
                d.getThumbnail(), d.getPartCount(), d.getFinishedHeight(), d.getYarnWeight(), d.getSchemaVersion(),
                d.getCreatedAt(), d.getUpdatedAt());
    }

    private Design toDesign(SavedDesign d) {
        JsonNode data = json.readTree(d.getData());
        return new Design(d.getId(), d.getTitle(), d.getDescription(), LibraryValidator.tagList(d.getTags()),
                d.getThumbnail(), d.getPartCount(), d.getFinishedHeight(), d.getYarnWeight(), d.getSchemaVersion(),
                d.getCreatedAt(), d.getUpdatedAt(), data);
    }
}
