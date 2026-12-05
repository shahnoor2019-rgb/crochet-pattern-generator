package com.noor.backend;

import com.noor.backend.library.AnonymousOwnerResolver;
import java.util.Arrays;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

// Which websites may call the API. The frontend is served from another origin (Vite locally,
// Vercel in production), so the browser needs these CORS headers.
@Configuration
public class CorsConfig implements WebMvcConfigurer {

    private final String[] allowedOrigins;

    public CorsConfig(@Value("${app.cors.allowed-origins}") String allowedOrigins) {
        // Forgiving about spaces and a trailing slash, which are easy to paste by mistake
        this.allowedOrigins = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .map(origin -> origin.replaceAll("/+$", ""))
                .filter(origin -> !origin.isEmpty())
                .toArray(String[]::new);
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                // Patterns allow both exact origins and wildcards such as https://*.vercel.app
                .allowedOriginPatterns(allowedOrigins)
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                // The library finds the caller's items through the anonymous owner header
                .allowedHeaders("Content-Type", AnonymousOwnerResolver.HEADER)
                .maxAge(3600);
    }
}
