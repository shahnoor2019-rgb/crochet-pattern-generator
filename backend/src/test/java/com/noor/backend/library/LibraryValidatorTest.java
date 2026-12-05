package com.noor.backend.library;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class LibraryValidatorTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private static JsonNode node(String json) {
        return JSON.readTree(json);
    }

    private static final String DESIGN = """
            {"schemaVersion": 1, "project": {"yarn": {"weight": "medium", "ownGauge": false},
             "parts": [{"kind": "roundHead", "width": 3, "height": 3}, {"kind": "eggBody", "width": 3, "height": 3.5}]}}""";

    @Test
    void titlesAreTrimmedAndRequired() {
        assertEquals("Sleepy cat", LibraryValidator.title("  Sleepy   cat "));
        assertThrows(IllegalArgumentException.class, () -> LibraryValidator.title("   "));
        assertThrows(IllegalArgumentException.class, () -> LibraryValidator.title("x".repeat(121)));
    }

    @Test
    void tagsAreLowercasedTrimmedAndDeduplicated() {
        assertEquals(List.of("bear", "baby gift"), LibraryValidator.tags(Arrays.asList(" Bear", "bear", "Baby  Gift", "", null)));
        assertThrows(IllegalArgumentException.class, () -> LibraryValidator.tags(List.of("a,b")));
        assertThrows(IllegalArgumentException.class, () -> LibraryValidator.tags(List.of("x".repeat(31))));
        assertThrows(IllegalArgumentException.class,
                () -> LibraryValidator.tags(java.util.stream.IntStream.range(0, 16).mapToObj(i -> "t" + i).toList()));
    }

    @Test
    void tagsRoundTripThroughTheSearchColumn() {
        String index = LibraryValidator.tagIndex(List.of("bear", "gift"));
        assertEquals(",bear,gift,", index);
        assertEquals(List.of("bear", "gift"), LibraryValidator.tagList(index));
        assertEquals(List.of(), LibraryValidator.tagList(""));
    }

    @Test
    void thumbnailsMustBeSmallImageDataUrls() {
        assertNull(LibraryValidator.thumbnail(null, 1000));
        assertEquals("data:image/png;base64,iVBORw0KGgo=", LibraryValidator.thumbnail("data:image/png;base64,iVBORw0KGgo=", 1000));
        assertThrows(IllegalArgumentException.class, () -> LibraryValidator.thumbnail("https://example.com/cat.png", 1000));
        assertThrows(IllegalArgumentException.class, () -> LibraryValidator.thumbnail("data:text/html;base64,PHA+", 1000));
        assertThrows(IllegalArgumentException.class, () -> LibraryValidator.thumbnail("data:image/png;base64," + "A".repeat(2000), 1000));
    }

    @Test
    void aDesignGivesTheSearchColumnsTheirValues() {
        var facts = LibraryValidator.design(node(DESIGN), DESIGN, 100_000);
        assertEquals(1, facts.schemaVersion());
        assertEquals(2, facts.partCount());
        assertEquals("medium", facts.yarnWeight());
    }

    @Test
    void designsWithYourOwnGaugeHaveNoYarnWeight() {
        String own = DESIGN.replace("\"ownGauge\": false", "\"ownGauge\": true");
        assertNull(LibraryValidator.design(node(own), own, 100_000).yarnWeight());
    }

    @Test
    void brokenDesignsAreRefusedWithAReason() {
        var e = assertThrows(IllegalArgumentException.class,
                () -> LibraryValidator.design(node("{\"project\": {\"parts\": []}}"), "{}", 100_000));
        assertTrue(e.getMessage().contains("schemaVersion"));
        assertThrows(IllegalArgumentException.class, () -> LibraryValidator.design(node("[]"), "[]", 100_000));
        assertThrows(IllegalArgumentException.class, () -> LibraryValidator.design(node("{\"schemaVersion\": 1}"), "{}", 100_000));
        String badPart = "{\"schemaVersion\": 1, \"project\": {\"parts\": [{\"kind\": \"arm\", \"width\": -1, \"height\": 2}]}}";
        assertThrows(IllegalArgumentException.class, () -> LibraryValidator.design(node(badPart), badPart, 100_000));
        String future = DESIGN.replace("\"schemaVersion\": 1", "\"schemaVersion\": 99");
        assertTrue(assertThrows(IllegalArgumentException.class, () -> LibraryValidator.design(node(future), future, 100_000))
                .getMessage().contains("newer version"));
    }

    @Test
    void designsHaveASizeLimit() {
        var e = assertThrows(LibraryException.class, () -> LibraryValidator.design(node(DESIGN), DESIGN, 50));
        assertEquals(413, e.status().value());
    }

    @Test
    void shapesNeedAnOutlineAndASize() {
        String shape = """
                {"schemaVersion": 1, "width": 2, "height": 2.5, "color": "#b7a3d9",
                 "profile": {"points": [{"x": 0, "y": 0}, {"x": 0.8, "y": 0.5}, {"x": 0, "y": 1}], "openTop": false, "openBottom": false}}""";
        assertEquals(1, LibraryValidator.shape(node(shape), shape, 10_000));
        String noPoints = shape.replaceAll("\"points\": \\[.*?]", "\"points\": []");
        assertThrows(IllegalArgumentException.class, () -> LibraryValidator.shape(node(noPoints), noPoints, 10_000));
    }
}
