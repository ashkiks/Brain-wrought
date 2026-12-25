package com.substring.brainwrought.brainwrought_backend.dto;

import com.substring.brainwrought.brainwrought_backend.entity.Role;

public record RegisterUserRequest(

        String username,
        String email,
        String password

) {
}
