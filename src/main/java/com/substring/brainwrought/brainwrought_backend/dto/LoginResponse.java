package com.substring.brainwrought.brainwrought_backend.dto;

public record LoginResponse(
   String accessToken,
   UserDto user

) {
}
