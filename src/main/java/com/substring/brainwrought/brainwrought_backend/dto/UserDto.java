package com.substring.brainwrought.brainwrought_backend.dto;

import com.substring.brainwrought.brainwrought_backend.entity.Role;

public record UserDto(
            Long id,
            String username,
            String email,
            Role role

) {
}
