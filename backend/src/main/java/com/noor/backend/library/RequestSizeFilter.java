package com.noor.backend.library;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

// Refuses oversized library uploads before reading them
@Component
public class RequestSizeFilter extends OncePerRequestFilter {

    private final LibraryProperties limits;

    public RequestSizeFilter(LibraryProperties limits) {
        this.limits = limits;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith("/api/library");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (request.getContentLengthLong() > limits.maxRequestBytes()) {
            response.setStatus(HttpServletResponse.SC_REQUEST_ENTITY_TOO_LARGE);
            response.setContentType("application/json");
            response.getWriter().write("{\"error\": \"That's too big to save (the limit is "
                    + limits.maxRequestBytes() / 1_000_000 + " MB).\"}");
            return;
        }
        chain.doFilter(request, response);
    }
}
