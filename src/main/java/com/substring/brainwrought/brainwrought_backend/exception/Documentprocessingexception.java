package com.substring.brainwrought.brainwrought_backend.exception;

public class Documentprocessingexception extends RuntimeException {
    public Documentprocessingexception(String message) {
        super(message);
    }
    public Documentprocessingexception (){
        super("Error in processing Document");
    }
    public Documentprocessingexception(String message, Throwable cause) {
        super(message, cause);
    }

}
