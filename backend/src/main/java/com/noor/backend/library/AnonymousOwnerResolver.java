package com.noor.backend.library;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Optional;
import java.util.regex.Pattern;
import org.springframework.stereotype.Component;

// The browser creates a random id once, keeps it in localStorage and sends it as X-Owner-Id.
// Anyone who knows an id can act as that owner, so this is privacy by obscurity, not security
// (see the README).
@Component
public class AnonymousOwnerResolver implements OwnerResolver {

    public static final String HEADER = "X-Owner-Id";
    private static final Pattern VALID = Pattern.compile("[A-Za-z0-9-]{16,64}");

    @Override
    public Optional<String> resolve(HttpServletRequest request) {
        String id = request.getHeader(HEADER);
        return id != null && VALID.matcher(id).matches() ? Optional.of(id) : Optional.empty();
    }
}
