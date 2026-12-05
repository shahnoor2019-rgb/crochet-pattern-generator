package com.noor.backend.library;

import org.springframework.http.HttpStatus;

// A library request that can't be done, with the status and a message the user can read
public class LibraryException extends RuntimeException {

    private final HttpStatus status;

    public LibraryException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public HttpStatus status() {
        return status;
    }

    static LibraryException noOwner() {
        return new LibraryException(HttpStatus.UNAUTHORIZED, "Missing or invalid " + AnonymousOwnerResolver.HEADER + " header");
    }

    // Also used for other owners' items, so nobody can find out which ids exist
    static LibraryException notFound(String what) {
        return new LibraryException(HttpStatus.NOT_FOUND, what + " not found");
    }

    static LibraryException tooMany(String what, int max) {
        return new LibraryException(HttpStatus.CONFLICT, "You can keep up to " + max + " saved " + what
                + ". Delete some to make room.");
    }

    static LibraryException tooBig(String message) {
        return new LibraryException(HttpStatus.PAYLOAD_TOO_LARGE, message);
    }
}
