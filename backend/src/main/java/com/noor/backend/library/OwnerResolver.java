package com.noor.backend.library;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Optional;

// Who is making a request. Every saved item belongs to one owner, and the library only ever
// returns or changes the caller's own items.
//
// For now this is an anonymous id the browser makes up once (AnonymousOwnerResolver). When real
// accounts arrive, replace that bean with one that reads the signed-in user; nothing else changes.
public interface OwnerResolver {
    Optional<String> resolve(HttpServletRequest request);
}
