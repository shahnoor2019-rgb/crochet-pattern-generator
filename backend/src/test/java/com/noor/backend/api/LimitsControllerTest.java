package com.noor.backend.api;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = {LimitsController.class, GenerateController.class})
class LimitsControllerTest {

    @Autowired
    MockMvc mvc;

    private static final String CHUNKY = "{\"stitchesPerInch\": 1.75, \"rowsPerInch\": 1.75}";
    private static final String WORSTED = "{\"stitchesPerInch\": 5.25, \"rowsPerInch\": 5.75}";

    private static String request(String gauge, String... parts) {
        return "{\"gauge\": " + gauge + ", \"parts\": [" + String.join(",", parts) + "]}";
    }

    private static String part(String name, String kind, String type, double w, double h) {
        return "{\"name\": \"" + name + "\", \"kind\": \"" + kind + "\", \"type\": \"" + type
                + "\", \"diameter\": " + w + ", \"height\": " + h + "}";
    }

    @Test
    void limitsGivesEveryPartsSmallestSizeAndStepsAtTheGauge() throws Exception {
        mvc.perform(get("/api/limits").param("stitchesPerInch", "4").param("rowsPerInch", "4"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.gauge.stitchesPerInch").value(4.0))
                .andExpect(jsonPath("$.parts.sphere.minWidth").value(closeTo(1.432, 0.001)))
                .andExpect(jsonPath("$.parts.sphere.widthStep").value(closeTo(0.477, 0.001)))
                .andExpect(jsonPath("$.parts.cone.minHeight").value(0.75))
                .andExpect(jsonPath("$.parts.nose.eitherSide").value(true))
                .andExpect(jsonPath("$.notCrocheted", hasItem("safetyEye")));
    }

    @Test
    void limitsNeedsAPositiveGauge() throws Exception {
        mvc.perform(get("/api/limits").param("stitchesPerInch", "0").param("rowsPerInch", "4"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/limits").param("stitchesPerInch", "4"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void checkFlagsATinyNoseInChunkyYarnButNotInWorsted() throws Exception {
        String nose = part("Nose", "nose", "oval", 0.5, 0.35);
        mvc.perform(post("/api/limits/check").contentType(MediaType.APPLICATION_JSON).content(request(CHUNKY, nose)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].tooSmall").value(true))
                .andExpect(jsonPath("$[0].minHeight").value(closeTo(1.143, 0.001)))
                .andExpect(jsonPath("$[0].warnings[0]", containsString("smallest nose is 1.1 in")));
        mvc.perform(post("/api/limits/check").contentType(MediaType.APPLICATION_JSON).content(request(WORSTED, nose)))
                .andExpect(jsonPath("$[0].tooSmall").value(false))
                .andExpect(jsonPath("$[0].warnings", empty()));
    }

    @Test
    void checkGivesTheFinishedSizeAndRounds() throws Exception {
        mvc.perform(post("/api/limits/check").contentType(MediaType.APPLICATION_JSON)
                        .content(request("{\"stitchesPerInch\": 4, \"rowsPerInch\": 4}", part("Head", "roundHead", "sphere", 2.7, 2.7))))
                .andExpect(jsonPath("$[0].finishedWidth").value(closeTo(2.865, 0.001)))
                .andExpect(jsonPath("$[0].rounds").value(greaterThan(5)))
                .andExpect(jsonPath("$[0].yards").value(greaterThan(0.0)));
    }

    @Test
    void aPartInItsOwnThinnerYarnIsCheckedAtItsOwnGauge() throws Exception {
        String nose = "{\"name\": \"Nose\", \"kind\": \"nose\", \"type\": \"oval\", \"diameter\": 0.5, \"height\": 0.35, "
                + "\"gauge\": " + WORSTED + "}";
        mvc.perform(post("/api/limits/check").contentType(MediaType.APPLICATION_JSON).content(request(CHUNKY, nose)))
                .andExpect(jsonPath("$[0].tooSmall").value(false));
    }

    @Test
    void generateWritesATooSmallPartAtItsMinimumAndSaysSo() throws Exception {
        mvc.perform(post("/api/generate").contentType(MediaType.APPLICATION_JSON)
                        .content(request(CHUNKY, part("Head", "roundHead", "sphere", 1, 1))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.parts[0].warnings[0]", startsWith("Too small to crochet at this gauge")))
                // the smallest sphere: up to 18 stitches
                .andExpect(jsonPath("$.parts[0].rounds", hasItem(containsString("[18]"))));
    }

    @Test
    void generateWarnsAboutVeryBigParts() throws Exception {
        mvc.perform(post("/api/generate").contentType(MediaType.APPLICATION_JSON)
                        .content(request(WORSTED, part("Body", "eggBody", "oval", 14, 20))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.parts[0].warnings[0]", matchesPattern("This part needs about \\d+ rounds and \\d+ yd of yarn.*")));
    }

    @Test
    void generateRefusesSizesNobodyCouldCrochet() throws Exception {
        mvc.perform(post("/api/generate").contentType(MediaType.APPLICATION_JSON)
                        .content(request(WORSTED, part("Body", "eggBody", "oval", 400, 400))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error", containsString("Body is too big to crochet")));
    }

    @Test
    void embroideredNosesAreNotCrocheted() throws Exception {
        mvc.perform(post("/api/generate").contentType(MediaType.APPLICATION_JSON)
                        .content(request(CHUNKY, part("Nose", "stitchedNose", "oval", 0.5, 0.35))))
                .andExpect(jsonPath("$.parts[0].totalRounds").value(0))
                .andExpect(jsonPath("$.parts[0].rounds[0]", startsWith("Embroidered, not crocheted")))
                .andExpect(jsonPath("$.parts[0].warnings", empty()));
    }
}
