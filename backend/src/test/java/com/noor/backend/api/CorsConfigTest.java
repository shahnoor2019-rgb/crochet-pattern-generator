package com.noor.backend.api;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.containsStringIgnoringCase;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

// The allowed origins come from app.cors.allowed-origins (CORS_ALLOWED_ORIGINS on the server).
// The messy value checks that spaces and a trailing slash are forgiven.
@WebMvcTest(controllers = LimitsController.class,
        properties = "app.cors.allowed-origins= https://crochet.example.com/ , https://*.vercel.app")
class CorsConfigTest {

    @Autowired
    MockMvc mvc;

    @Test
    void preflightFromAnAllowedOriginMaySendTheOwnerHeader() throws Exception {
        mvc.perform(options("/api/limits")
                        .header(HttpHeaders.ORIGIN, "https://crochet.example.com")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "PUT")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "content-type, x-owner-id"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "https://crochet.example.com"))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_HEADERS, containsStringIgnoringCase("x-owner-id")));
    }

    @Test
    void wildcardPatternsMatchPreviewDeployments() throws Exception {
        mvc.perform(get("/api/limits").param("stitchesPerInch", "5").param("rowsPerInch", "5")
                        .header(HttpHeaders.ORIGIN, "https://crochet-git-deploy.vercel.app"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "https://crochet-git-deploy.vercel.app"));
    }

    @Test
    void otherOriginsAreRefused() throws Exception {
        mvc.perform(options("/api/limits")
                        .header(HttpHeaders.ORIGIN, "https://evil.example.com")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
                .andExpect(status().isForbidden());
    }
}
