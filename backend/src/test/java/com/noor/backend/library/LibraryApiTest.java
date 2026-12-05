package com.noor.backend.library;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import tools.jackson.databind.json.JsonMapper;

import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

// The library endpoints against a real PostgreSQL (a throwaway one in Docker)
@SpringBootTest(properties = {"library.max-items-per-owner=4", "library.max-request-bytes=200000"})
@AutoConfigureMockMvc
@Testcontainers
class LibraryApiTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    @Autowired
    MockMvc mvc;

    private static final JsonMapper JSON = JsonMapper.builder().build();

    // each test gets its own owners, so tests don't see each other's items
    private final String alice = "alice-" + UUID.randomUUID();
    private final String bob = "bob-" + UUID.randomUUID();

    private static String design(String title, String tags, int parts, String weight, double height) {
        StringBuilder list = new StringBuilder();
        for (int i = 0; i < parts; i++) {
            if (i > 0) list.append(',');
            list.append("{\"kind\": \"sphere\", \"type\": \"sphere\", \"width\": 2, \"height\": 2, \"color\": \"#e8b59a\"}");
        }
        return "{\"title\": \"" + title + "\", \"description\": \"A soft " + title.toLowerCase() + "\", \"tags\": [" + tags + "],"
                + " \"thumbnail\": \"data:image/png;base64,iVBORw0KGgo=\", \"finishedHeight\": " + height + ","
                + " \"data\": {\"schemaVersion\": 1, \"project\": {\"yarn\": {\"weight\": \"" + weight + "\", \"ownGauge\": false},"
                + " \"parts\": [" + list + "], \"progress\": {\"0-Head\": 3}}}}";
    }

    private ResultActions as(String owner, org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder request) throws Exception {
        return mvc.perform(request.header("X-Owner-Id", owner).contentType(MediaType.APPLICATION_JSON));
    }

    private String create(String owner, String body) throws Exception {
        String response = as(owner, post("/api/library/designs").content(body))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return JSON.readTree(response).get("id").asString();
    }

    // The browser asks first before sending X-Owner-Id from the frontend's origin
    @Test
    void allowsTheOwnerHeaderFromTheFrontend() throws Exception {
        mvc.perform(options("/api/library/designs/" + UUID.randomUUID())
                        .header("Origin", "http://localhost:5173")
                        .header("Access-Control-Request-Method", "PUT")
                        .header("Access-Control-Request-Headers", "content-type, x-owner-id"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"))
                .andExpect(header().string("Access-Control-Allow-Headers", containsStringIgnoringCase("x-owner-id")));
    }

    @Test
    void savesAndReturnsTheWholeDesign() throws Exception {
        String id = create(alice, design("Bear", "\"Gift\", \"bear\"", 3, "medium", 7));
        as(alice, get("/api/library/designs/" + id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Bear"))
                .andExpect(jsonPath("$.tags", contains("gift", "bear")))
                .andExpect(jsonPath("$.partCount").value(3))
                .andExpect(jsonPath("$.yarnWeight").value("medium"))
                .andExpect(jsonPath("$.schemaVersion").value(1))
                .andExpect(jsonPath("$.data.project.progress['0-Head']").value(3))
                .andExpect(jsonPath("$.createdAt", notNullValue()));
    }

    @Test
    void updatesRenamesDuplicatesAndDeletes() throws Exception {
        String id = create(alice, design("Bear", "", 2, "medium", 6));
        as(alice, put("/api/library/designs/" + id).content(design("Bear", "\"done\"", 5, "bulky", 9)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.partCount").value(5))
                .andExpect(jsonPath("$.yarnWeight").value("bulky"));
        as(alice, patch("/api/library/designs/" + id + "/title").content("{\"title\": \"  Big bear \"}"))
                .andExpect(jsonPath("$.title").value("Big bear"));
        as(alice, post("/api/library/designs/" + id + "/duplicate"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Big bear copy"))
                .andExpect(jsonPath("$.id", not(id)))
                .andExpect(jsonPath("$.data.project.parts", hasSize(5)));
        as(alice, delete("/api/library/designs/" + id)).andExpect(status().isNoContent());
        as(alice, get("/api/library/designs/" + id)).andExpect(status().isNotFound());
        as(alice, get("/api/library/designs")).andExpect(jsonPath("$.total").value(1));
    }

    @Test
    void searchesTitlesDescriptionsAndTagsWithFiltersAndSorting() throws Exception {
        create(alice, design("Duck", "\"bath\"", 2, "medium", 5));
        create(alice, design("Bear", "\"gift\"", 8, "bulky", 12));
        create(alice, design("Cat", "\"gift\", \"sleepy\"", 4, "medium", 6));

        as(alice, get("/api/library/designs").param("q", "gift")).andExpect(jsonPath("$.items[*].title", containsInAnyOrder("Bear", "Cat")));
        as(alice, get("/api/library/designs").param("q", "soft duck")).andExpect(jsonPath("$.items[*].title", contains("Duck")));
        as(alice, get("/api/library/designs").param("tag", "sleepy")).andExpect(jsonPath("$.items[*].title", contains("Cat")));
        as(alice, get("/api/library/designs").param("minParts", "3").param("maxParts", "5")).andExpect(jsonPath("$.items[*].title", contains("Cat")));
        as(alice, get("/api/library/designs").param("minHeight", "10")).andExpect(jsonPath("$.items[*].title", contains("Bear")));
        as(alice, get("/api/library/designs").param("yarnWeight", "medium")).andExpect(jsonPath("$.items", hasSize(2)));
        as(alice, get("/api/library/designs").param("sort", "name")).andExpect(jsonPath("$.items[*].title", contains("Bear", "Cat", "Duck")));
        as(alice, get("/api/library/designs").param("sort", "created")).andExpect(jsonPath("$.items[*].title", contains("Cat", "Bear", "Duck")));
        // lists leave the (possibly large) design data out
        as(alice, get("/api/library/designs")).andExpect(jsonPath("$.items[0].data").doesNotExist());
        // a % in the search is a plain character, not a wildcard
        as(alice, get("/api/library/designs").param("q", "%")).andExpect(jsonPath("$.items", empty()));
        as(alice, get("/api/library/designs").param("sort", "color")).andExpect(status().isBadRequest());
    }

    @Test
    void oneOwnerCantSeeChangeOrDeleteAnothersItems() throws Exception {
        String id = create(alice, design("Secret bear", "", 2, "medium", 6));

        as(bob, get("/api/library/designs")).andExpect(jsonPath("$.items", empty()));
        as(bob, get("/api/library/designs/" + id)).andExpect(status().isNotFound());
        as(bob, put("/api/library/designs/" + id).content(design("Mine now", "", 1, "medium", 1))).andExpect(status().isNotFound());
        as(bob, patch("/api/library/designs/" + id + "/title").content("{\"title\": \"Mine\"}")).andExpect(status().isNotFound());
        as(bob, post("/api/library/designs/" + id + "/duplicate")).andExpect(status().isNotFound());
        as(bob, delete("/api/library/designs/" + id)).andExpect(status().isNotFound());

        // still there, unchanged, for its owner
        as(alice, get("/api/library/designs/" + id)).andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Secret bear"));
    }

    @Test
    void requestsNeedAnOwner() throws Exception {
        mvc.perform(get("/api/library/designs")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error", containsString("X-Owner-Id")));
        as("short", get("/api/library/designs")).andExpect(status().isUnauthorized());
    }

    @Test
    void refusesBrokenOrOversizedInput() throws Exception {
        as(alice, post("/api/library/designs").content(design("", "", 1, "medium", 1))).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Give it a name."));
        as(alice, post("/api/library/designs").content("{\"title\": \"X\", \"data\": {\"project\": {}}}")).andExpect(status().isBadRequest());
        as(alice, post("/api/library/designs").content(design("X", "", 1, "medium", 1).replace("iVBORw0KGgo=", "not an image!")))
                .andExpect(status().isBadRequest());
        String huge = design("Huge", "", 1, "medium", 1).replace("\"description\": \"A soft huge\"", "\"description\": \"" + "x".repeat(250_000) + "\"");
        as(alice, post("/api/library/designs").content(huge)).andExpect(status().isPayloadTooLarge());
    }

    @Test
    void limitsHowManyItemsOneOwnerKeeps() throws Exception {
        for (int i = 0; i < 4; i++) create(alice, design("Toy " + i, "", 1, "medium", 1));
        as(alice, post("/api/library/designs").content(design("One too many", "", 1, "medium", 1)))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.error", containsString("up to 4")));
        // someone else still has room
        create(bob, design("Bob's toy", "", 1, "medium", 1));
    }

    // ---------- Shapes ----------

    private static String shape(String title) {
        return "{\"title\": \"" + title + "\", \"thumbnail\": \"data:image/png;base64,iVBORw0KGgo=\", \"data\": "
                + "{\"schemaVersion\": 1, \"name\": \"" + title + "\", \"width\": 2, \"height\": 2.5, \"color\": \"#b7a3d9\","
                + " \"profile\": {\"points\": [{\"x\": 0, \"y\": 0}, {\"x\": 0.9, \"y\": 0.5}, {\"x\": 0, \"y\": 1}],"
                + " \"openTop\": false, \"openBottom\": true}}}";
    }

    @Test
    void shapesCanBeSavedListedRenamedDuplicatedAndDeleted() throws Exception {
        String response = as(alice, post("/api/library/shapes").content(shape("Bell")))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        String id = JSON.readTree(response).get("id").asString();
        as(alice, get("/api/library/shapes")).andExpect(jsonPath("$.items[0].data.profile.points", hasSize(3)));
        as(alice, patch("/api/library/shapes/" + id + "/title").content("{\"title\": \"Tulip\"}")).andExpect(jsonPath("$.title").value("Tulip"));
        as(alice, get("/api/library/shapes").param("q", "tul")).andExpect(jsonPath("$.items", hasSize(1)));
        as(alice, post("/api/library/shapes/" + id + "/duplicate")).andExpect(jsonPath("$.title").value("Tulip copy"));
        as(alice, put("/api/library/shapes/" + id).content(shape("Bell"))).andExpect(jsonPath("$.title").value("Bell"));
        as(alice, delete("/api/library/shapes/" + id)).andExpect(status().isNoContent());
        as(alice, get("/api/library/shapes")).andExpect(jsonPath("$.total").value(1));
    }

    @Test
    void shapesBelongToTheirOwner() throws Exception {
        String response = as(alice, post("/api/library/shapes").content(shape("Bell"))).andReturn().getResponse().getContentAsString();
        String id = JSON.readTree(response).get("id").asString();
        as(bob, get("/api/library/shapes")).andExpect(jsonPath("$.items", empty()));
        as(bob, get("/api/library/shapes/" + id)).andExpect(status().isNotFound());
        as(bob, delete("/api/library/shapes/" + id)).andExpect(status().isNotFound());
        as(alice, get("/api/library/shapes/" + id)).andExpect(status().isOk());
    }

    @Test
    void brokenShapesAreRefused() throws Exception {
        as(alice, post("/api/library/shapes").content("{\"title\": \"Blob\", \"data\": {\"schemaVersion\": 1, \"width\": 1, \"height\": 1}}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.error", containsString("outline")));
    }
}
