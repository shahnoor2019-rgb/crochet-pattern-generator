package com.noor.backend.library;

import com.noor.backend.library.LibraryDtos.*;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

// Saved designs and custom shapes. Every endpoint works only on the caller's own items (@Owner).
@RestController
@RequestMapping("/api/library")
@CrossOrigin(origins = "http://localhost:5173")
public class LibraryController {

    private final DesignService designs;
    private final ShapeService shapes;

    public LibraryController(DesignService designs, ShapeService shapes) {
        this.designs = designs;
        this.shapes = shapes;
    }

    // ---------- Designs ----------

    @GetMapping("/designs")
    public Page<DesignSummary> listDesigns(@Owner String owner,
                                           @RequestParam(required = false) String q,
                                           @RequestParam(required = false) String tag,
                                           @RequestParam(required = false) Integer minParts,
                                           @RequestParam(required = false) Integer maxParts,
                                           @RequestParam(required = false) Double minHeight,
                                           @RequestParam(required = false) Double maxHeight,
                                           @RequestParam(required = false) String yarnWeight,
                                           @RequestParam(defaultValue = "updated") String sort,
                                           @RequestParam(defaultValue = "0") int page,
                                           @RequestParam(defaultValue = "50") int size) {
        return designs.search(owner, new DesignService.Query(q, tag, minParts, maxParts, minHeight, maxHeight,
                yarnWeight, sort, page, size));
    }

    @PostMapping("/designs")
    @ResponseStatus(HttpStatus.CREATED)
    public Design createDesign(@Owner String owner, @RequestBody DesignRequest request) {
        return designs.create(owner, request);
    }

    @GetMapping("/designs/{id}")
    public Design getDesign(@Owner String owner, @PathVariable UUID id) {
        return designs.get(owner, id);
    }

    @PutMapping("/designs/{id}")
    public Design updateDesign(@Owner String owner, @PathVariable UUID id, @RequestBody DesignRequest request) {
        return designs.update(owner, id, request);
    }

    @PatchMapping("/designs/{id}/title")
    public DesignSummary renameDesign(@Owner String owner, @PathVariable UUID id, @RequestBody RenameRequest request) {
        return designs.rename(owner, id, request.title());
    }

    @PostMapping("/designs/{id}/duplicate")
    @ResponseStatus(HttpStatus.CREATED)
    public Design duplicateDesign(@Owner String owner, @PathVariable UUID id) {
        return designs.duplicate(owner, id);
    }

    @DeleteMapping("/designs/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDesign(@Owner String owner, @PathVariable UUID id) {
        designs.delete(owner, id);
    }

    // ---------- Shapes ----------

    @GetMapping("/shapes")
    public Page<Shape> listShapes(@Owner String owner,
                                  @RequestParam(required = false) String q,
                                  @RequestParam(defaultValue = "updated") String sort,
                                  @RequestParam(defaultValue = "0") int page,
                                  @RequestParam(defaultValue = "100") int size) {
        return shapes.search(owner, q, sort, page, size);
    }

    @PostMapping("/shapes")
    @ResponseStatus(HttpStatus.CREATED)
    public Shape createShape(@Owner String owner, @RequestBody ShapeRequest request) {
        return shapes.create(owner, request);
    }

    @GetMapping("/shapes/{id}")
    public Shape getShape(@Owner String owner, @PathVariable UUID id) {
        return shapes.get(owner, id);
    }

    @PutMapping("/shapes/{id}")
    public Shape updateShape(@Owner String owner, @PathVariable UUID id, @RequestBody ShapeRequest request) {
        return shapes.update(owner, id, request);
    }

    @PatchMapping("/shapes/{id}/title")
    public Shape renameShape(@Owner String owner, @PathVariable UUID id, @RequestBody RenameRequest request) {
        return shapes.rename(owner, id, request.title());
    }

    @PostMapping("/shapes/{id}/duplicate")
    @ResponseStatus(HttpStatus.CREATED)
    public Shape duplicateShape(@Owner String owner, @PathVariable UUID id) {
        return shapes.duplicate(owner, id);
    }

    @DeleteMapping("/shapes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteShape(@Owner String owner, @PathVariable UUID id) {
        shapes.delete(owner, id);
    }
}
