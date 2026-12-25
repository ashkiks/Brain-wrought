package com.substring.brainwrought.brainwrought_backend.exception;

public class ResourceNotFounfException extends  RuntimeException {
    public ResourceNotFounfException(String message) {
        super(message);
    }

    public ResourceNotFounfException() {
        super("Resources you're looking for are not found !");
    }
    public ResourceNotFounfException(String message, Throwable cause) {
        super(message, cause);
    }
}
