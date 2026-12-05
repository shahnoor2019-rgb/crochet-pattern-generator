package com.noor.backend.library;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;
import tools.jackson.databind.JsonNode;

// Checks what people try to save, and tidies titles and tags. Messages are meant for the user.
public final class LibraryValidator {

    // The newest design and shape formats this server understands; older ones are upgraded by the app
    public static final int DESIGN_SCHEMA = 1;
    public static final int SHAPE_SCHEMA = 1;

    static final int MAX_TITLE = 120;
    static final int MAX_DESCRIPTION = 2000;
    static final int MAX_TAGS = 15;
    static final int MAX_TAG = 30;
    static final int MAX_PARTS = 500;
    static final int MAX_POINTS = 200;

    private static final Pattern THUMBNAIL = Pattern.compile("data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*");
    private static final Pattern TAG = Pattern.compile("[\\p{L}\\p{N} '&-]+");

    // What the search columns need from a design's JSON
    public record DesignFacts(int schemaVersion, int partCount, String yarnWeight) {}

    private LibraryValidator() {}

    private static IllegalArgumentException bad(String message) {
        return new IllegalArgumentException(message);
    }

    public static String title(String title) {
        String t = title == null ? "" : title.strip().replaceAll("\\s+", " ");
        if (t.isEmpty()) throw bad("Give it a name.");
        if (t.length() > MAX_TITLE) throw bad("Names can be up to " + MAX_TITLE + " characters.");
        return t;
    }

    public static String description(String description) {
        String d = description == null ? "" : description.strip();
        if (d.length() > MAX_DESCRIPTION) throw bad("Descriptions can be up to " + MAX_DESCRIPTION + " characters.");
        return d;
    }

    // Lowercase, trimmed, no duplicates
    public static List<String> tags(List<String> tags) {
        if (tags == null) return List.of();
        Set<String> clean = new LinkedHashSet<>();
        for (String tag : tags) {
            if (tag == null) continue;
            String t = tag.strip().toLowerCase().replaceAll("\\s+", " ");
            if (t.isEmpty()) continue;
            if (t.length() > MAX_TAG) throw bad("Tags can be up to " + MAX_TAG + " characters: \"" + t + "\"");
            if (!TAG.matcher(t).matches()) throw bad("Tags can only use letters, numbers, spaces and - ' &: \"" + t + "\"");
            clean.add(t);
        }
        if (clean.size() > MAX_TAGS) throw bad("Use up to " + MAX_TAGS + " tags.");
        return new ArrayList<>(clean);
    }

    public static String tagIndex(List<String> tags) {
        return tags.isEmpty() ? "" : "," + String.join(",", tags) + ",";
    }

    public static List<String> tagList(String index) {
        return index == null || index.isEmpty() ? List.of() : List.of(index.substring(1, index.length() - 1).split(","));
    }

    public static String thumbnail(String thumbnail, int maxChars) {
        if (thumbnail == null || thumbnail.isEmpty()) return null;
        if (thumbnail.length() > maxChars) throw bad("The thumbnail is too big (up to " + maxChars / 1000 + " KB).");
        if (!THUMBNAIL.matcher(thumbnail).matches()) throw bad("The thumbnail must be a PNG, JPEG or WebP data URL.");
        return thumbnail;
    }

    private static int schemaVersion(JsonNode data, int newest, String what) {
        JsonNode v = data.get("schemaVersion");
        if (v == null || !v.isIntegralNumber() || v.asInt() < 1) throw bad("This " + what + " is missing its schemaVersion.");
        if (v.asInt() > newest) throw bad("This " + what + " was made with a newer version of the app.");
        return v.asInt();
    }

    private static void size(String json, int maxChars, String what) {
        if (json.length() > maxChars) throw LibraryException.tooBig("This " + what + " is too big to save (up to "
                + maxChars / 1000 + " KB).");
    }

    // A design: { schemaVersion, project: { parts: [...], yarn: {...}, ... } }
    public static DesignFacts design(JsonNode data, String json, int maxChars) {
        if (data == null || !data.isObject()) throw bad("A design must be a JSON object.");
        size(json, maxChars, "design");
        int version = schemaVersion(data, DESIGN_SCHEMA, "design");
        JsonNode project = data.get("project");
        if (project == null || !project.isObject()) throw bad("This design has no project in it.");
        JsonNode parts = project.get("parts");
        if (parts == null || !parts.isArray()) throw bad("This design has no parts list.");
        if (parts.size() > MAX_PARTS) throw bad("A design can have up to " + MAX_PARTS + " parts.");
        for (JsonNode part : parts) {
            if (!part.isObject() || !positive(part.get("width")) || !positive(part.get("height"))
                    || !part.path("kind").isString()) {
                throw bad("Some parts in this design are broken (each needs a kind, width and height).");
            }
        }
        JsonNode yarn = project.path("yarn");
        String weight = yarn.path("ownGauge").asBoolean(false) || !yarn.path("weight").isString() ? null : yarn.get("weight").asString();
        if (weight != null && weight.length() > 20) throw bad("Unknown yarn weight.");
        return new DesignFacts(version, parts.size(), weight);
    }

    // A shape: { schemaVersion, name, width, height, color, profile: { points: [{x, y}...], openTop, openBottom } }
    public static int shape(JsonNode data, String json, int maxChars) {
        if (data == null || !data.isObject()) throw bad("A shape must be a JSON object.");
        size(json, maxChars, "shape");
        int version = schemaVersion(data, SHAPE_SCHEMA, "shape");
        if (!positive(data.get("width")) || !positive(data.get("height"))) throw bad("A shape needs a width and height.");
        JsonNode points = data.path("profile").path("points");
        if (!points.isArray() || points.size() < 2 || points.size() > MAX_POINTS) {
            throw bad("A shape's outline needs between 2 and " + MAX_POINTS + " points.");
        }
        for (JsonNode p : points) {
            if (!p.path("x").isNumber() || !p.path("y").isNumber()) throw bad("Some points in this shape's outline are broken.");
        }
        return version;
    }

    private static boolean positive(JsonNode n) {
        return n != null && n.isNumber() && n.asDouble() > 0 && n.asDouble() < 1000;
    }

    public static double finishedHeight(Double h) {
        if (h == null) return 0;
        if (h < 0 || h > 1000) throw bad("Finished size must be between 0 and 1000 inches.");
        return h;
    }
}
